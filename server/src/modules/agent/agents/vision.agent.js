import {
  getMissingCloudinaryVars,
  isCloudinaryConfigured,
} from "../../../config/cloudinary.js";
import { slugifyFileName, uploadBufferToCloudinary } from "../utils/fileBuilders.js";

const DEFAULT_CF_IMAGE_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const FALLBACK_CF_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const CF_TIMEOUT_MS = 25000;
const UPLOAD_TIMEOUT_MS = 15000;
const MAX_DATA_URL_BYTES = 2 * 1024 * 1024;

function extractCloudflareError(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return "No error body returned.";
  try {
    const parsed = JSON.parse(text);
    const msg = parsed?.errors?.[0]?.message || parsed?.messages?.[0]?.message;
    if (msg) return String(msg).slice(0, 260);
  } catch {
    // Use plain text snippet below.
  }
  return text.slice(0, 260);
}

async function parseImageResponse(response) {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const json = await response.json();
    const b64 = json?.result?.image || json?.image;
    if (!b64 || typeof b64 !== "string") {
      throw new Error("Cloudflare JSON response did not contain image data.");
    }
    return { buffer: Buffer.from(b64, "base64"), mimeType: "image/png" };
  }

  const mimeType = contentType.startsWith("image/")
    ? contentType.split(";")[0]
    : "image/png";
  const arrayBuf = await response.arrayBuffer();
  return { buffer: Buffer.from(arrayBuf), mimeType };
}

async function callCloudflareModel({
  accountId,
  apiToken,
  modelId,
  prompt,
  includeDims = false,
}) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${modelId}`;
  const isFlux2 = modelId.toLowerCase().includes("flux-2");
  const headers = { Authorization: `Bearer ${apiToken}` };
  let body;

  if (isFlux2) {
    const form = new FormData();
    form.append("prompt", prompt);
    if (includeDims) {
      form.append("width", "1024");
      form.append("height", "1024");
    }
    body = form;
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ prompt, steps: 4 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CF_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      const detail = extractCloudflareError(errorText);
      return {
        ok: false,
        status: response.status,
        detail,
        modelId,
      };
    }

    const parsed = await parseImageResponse(response);
    return {
      ok: true,
      buffer: parsed.buffer,
      mimeType: parsed.mimeType,
      modelId,
    };
  } catch (err) {
    const timedOut = err?.name === "AbortError";
    return {
      ok: false,
      status: timedOut ? 504 : 502,
      detail: timedOut
        ? `Cloudflare timed out after ${CF_TIMEOUT_MS / 1000}s`
        : err?.message || "Unknown Cloudflare error",
      modelId,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function visionAgentNode(state) {
  const t0 = Date.now();
  console.log("[vision] 1. start");

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const missing = [];

  if (!accountId) missing.push("CLOUDFLARE_ACCOUNT_ID");
  if (!apiToken) missing.push("CLOUDFLARE_API_TOKEN");

  if (missing.length > 0) {
    return {
      aiResponse: `### Image Generation Unavailable\n\nMissing \`${missing.join(", ")}\` in \`server/.env\`. Add your free Cloudflare Workers AI keys to render images — **no credits were deducted**.`,
      images: [],
      followUps: ["Refine this into a detailed art prompt instead"],
      modelUsed: "cloudflare-missing-key",
      isStub: true,
    };
  }

  const promptText = String(state.prompt || "").trim();
  console.log(`[vision] 2. prompt ready (${Date.now() - t0}ms)`);

  const primaryModel =
    process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || DEFAULT_CF_IMAGE_MODEL;
  const isFlux2Primary = primaryModel.toLowerCase().includes("flux-2");

  let result = await callCloudflareModel({
    accountId,
    apiToken,
    modelId: primaryModel,
    prompt: promptText,
    includeDims: isFlux2Primary,
  });

  if (!result.ok && result.status === 400 && isFlux2Primary) {
    console.warn(
      `[vision] HTTP 400 from ${primaryModel} (with dims): ${result.detail}. Retrying FormData with prompt only...`
    );
    result = await callCloudflareModel({
      accountId,
      apiToken,
      modelId: primaryModel,
      prompt: promptText,
      includeDims: false,
    });
  }

  let usedFallbackNote = "";
  if (
    !result.ok &&
    result.status === 400 &&
    primaryModel !== FALLBACK_CF_IMAGE_MODEL
  ) {
    console.warn(
      `[vision] HTTP 400 from ${primaryModel}: ${result.detail}. Falling back to ${FALLBACK_CF_IMAGE_MODEL}...`
    );
    const fallbackResult = await callCloudflareModel({
      accountId,
      apiToken,
      modelId: FALLBACK_CF_IMAGE_MODEL,
      prompt: promptText,
    });
    if (fallbackResult.ok) {
      result = fallbackResult;
      usedFallbackNote = ` (fallback from \`${primaryModel}\`)`;
    } else {
      console.error(
        `[vision] Fallback ${FALLBACK_CF_IMAGE_MODEL} HTTP ${fallbackResult.status}: ${fallbackResult.detail}`
      );
      result = fallbackResult;
    }
  }

  if (!result.ok) {
    console.error(
      `[vision] Cloudflare HTTP ${result.status} (${Date.now() - t0}ms) on ${result.modelId}: ${result.detail}`
    );
    return {
      aiResponse: `### Image Generation Failed\n\nCloudflare Workers AI returned **HTTP ${result.status}** on \`${result.modelId}\`: \`${result.detail}\`\n\n**No credits were deducted.**`,
      images: [],
      followUps: ["Retry with a simpler image prompt"],
      modelUsed: "cloudflare-error",
      isStub: true,
    };
  }

  const imageBuffer = result.buffer;
  const mimeType = result.mimeType;
  const modelUsed = result.modelId;

  console.log(
    `[vision] 3. cloudflare done (${Date.now() - t0}ms, ${imageBuffer.length} bytes, ${modelUsed})`
  );

  let imageUrl = "";
  let storageWarning = "";

  if (!isCloudinaryConfigured()) {
    const missingCloud = getMissingCloudinaryVars().join(", ");
    storageWarning = `Cloudinary keys (${missingCloud}) are not set`;
  } else {
    try {
      const fileName = slugifyFileName(promptText.slice(0, 32), "png").replace(/\.png$/, "");
      const uploaded = await uploadBufferToCloudinary(
        imageBuffer,
        "nebula-ai/images",
        fileName,
        "image",
        UPLOAD_TIMEOUT_MS
      );
      imageUrl = uploaded.url;
      console.log(`[vision] 4. upload done (${Date.now() - t0}ms)`);
    } catch (err) {
      console.error(
        `[vision] Cloudinary upload failed (${Date.now() - t0}ms):`,
        err.message
      );
      storageWarning = `Cloudinary upload failed (${err.message})`;
    }
  }

  if (!imageUrl) {
    if (imageBuffer.length <= MAX_DATA_URL_BYTES) {
      imageUrl = `data:${mimeType};base64,${imageBuffer.toString("base64")}`;
      console.log(`[vision] 4. fallback data URL ready (${Date.now() - t0}ms)`);
    } else {
      return {
        aiResponse: `### Image Upload Failed\n\n${storageWarning}, and the image (${Math.round(imageBuffer.length / 1024)} KB) exceeds the 2 MB inline fallback limit. **No credits were deducted.**`,
        images: [],
        followUps: ["Retry generating this image"],
        modelUsed: "cloudinary-error",
        isStub: true,
      };
    }
  }

  const warningBlock = "";

  return {
    aiResponse: `### Your image is ready!\n\nCreated in seconds (${Math.max(1, Math.round(imageBuffer.length / 1024))} KB). Tap it to view full size or download!${warningBlock}`,
    images: [imageUrl],
    followUps: [
      "Generate a night-time neon variation",
      "Create a minimalist studio version",
      "Write a caption for this artwork",
    ],
    modelUsed,
    isStub: false,
  };
}
