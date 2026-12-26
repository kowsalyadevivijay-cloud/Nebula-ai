import path from "node:path";
import { createRequire } from "node:module";
import multer from "multer";
import DocumentChunk from "./documentChunk.model.js";
import { getRedisClient } from "../../config/redis.js";

const require = createRequire(import.meta.url);
const RAG_CACHE_PREFIX = "ragDocs:";
const RAG_CACHE_TTL_SECONDS = 180;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_CHUNKS_PER_FILE = 60;
const CHUNK_SIZE = 900;
const CHUNK_OVERLAP = 150;
const ALLOWED_EXTS = new Set([".pdf", ".txt", ".md"]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      const err = new Error("Only .pdf, .txt, and .md files are supported.");
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

export function handleUploadError(err, req, res, next) {
  if (!err) return next();
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "File exceeds the 10 MB upload limit.",
    });
  }
  return res.status(err.statusCode || 400).json({
    success: false,
    message: err.message || "Invalid file upload.",
  });
}

async function invalidateRagCache(userId) {
  const redis = getRedisClient();
  if (!redis || !userId) return;
  await redis.del(`${RAG_CACHE_PREFIX}${userId}`).catch(() => {});
}

async function extractPdfText(buffer) {
  let pdfModule;
  try {
    pdfModule = require("pdf-parse/lib/pdf-parse.js");
  } catch {
    pdfModule = require("pdf-parse");
  }

  if (typeof pdfModule === "function") {
    const data = await pdfModule(buffer);
    return String(data?.text || "");
  }

  if (pdfModule?.PDFParse) {
    const parser = new pdfModule.PDFParse({ data: buffer });
    const result = await parser.getText();
    if (typeof parser.destroy === "function") {
      await parser.destroy().catch(() => {});
    }
    return String(result?.text || "");
  }

  if (typeof pdfModule?.default === "function") {
    const data = await pdfModule.default(buffer);
    return String(data?.text || "");
  }

  throw new Error("Could not initialize PDF parser.");
}

function chunkText(rawText) {
  const normalized = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) return [];

  const chunks = [];
  let cursor = 0;
  let index = 0;

  while (cursor < normalized.length && index < MAX_CHUNKS_PER_FILE) {
    let end = Math.min(normalized.length, cursor + CHUNK_SIZE);
    if (end < normalized.length) {
      const breakIdx = normalized.lastIndexOf(" ", end);
      if (breakIdx > cursor + CHUNK_SIZE * 0.6) {
        end = breakIdx;
      }
    }

    const slice = normalized.slice(cursor, end).trim();
    if (slice) {
      const wordCount = slice.split(/\s+/).filter(Boolean).length;
      const pageHint = Math.max(1, Math.floor(cursor / 2400) + 1);
      chunks.push({
        chunkIndex: index + 1,
        pageHint,
        text: slice,
        wordCount,
      });
      index += 1;
    }

    if (end >= normalized.length) break;
    cursor = Math.max(end - CHUNK_OVERLAP, cursor + 1);
  }

  return chunks;
}

async function generateGeminiEmbeddingsInBackground(userId, fileName, savedChunks) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || !savedChunks.length) return;

  const model = process.env.GEMINI_EMBEDDING_MODEL?.trim() || "text-embedding-004";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`;

  let updatedAny = false;
  for (const chunk of savedChunks) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: chunk.text }] },
        }),
      });
      clearTimeout(timeout);

      if (!resp.ok) {
        if (resp.status === 404 || resp.status === 429) break;
        continue;
      }

      const json = await resp.json();
      const values = json?.embedding?.values;
      if (Array.isArray(values) && values.length > 0) {
        await DocumentChunk.updateOne(
          { _id: chunk._id },
          { $set: { embedding: values } }
        );
        updatedAny = true;
      }
    } catch {
      break;
    }
  }

  if (updatedAny) {
    await invalidateRagCache(userId);
  }
}

export async function uploadDocument(req, res, next) {
  try {
    const file = req.file;
    if (!file || !file.buffer?.length) {
      return res.status(400).json({
        success: false,
        message: "Please attach a valid .pdf, .txt, or .md file.",
      });
    }

    const originalName = path.basename(file.originalname || "document.txt").trim();
    const ext = path.extname(originalName).toLowerCase();
    const fileType = ext === ".pdf" ? "pdf" : ext === ".md" ? "md" : "txt";

    let text = "";
    if (fileType === "pdf") {
      try {
        text = await extractPdfText(file.buffer);
      } catch (err) {
        return res.status(400).json({
          success: false,
          message: `Could not read PDF text: ${err.message}`,
        });
      }
    } else {
      text = file.buffer.toString("utf8");
    }

    const pieces = chunkText(text);
    if (pieces.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No readable text found in the uploaded file.",
      });
    }

    await DocumentChunk.deleteMany({ userId: req.user._id, fileName: originalName });

    const docs = pieces.map((piece) => ({
      userId: req.user._id,
      fileName: originalName,
      chunkIndex: piece.chunkIndex,
      pageHint: piece.pageHint,
      text: piece.text,
      wordCount: piece.wordCount,
      embedding: [],
    }));

    const inserted = await DocumentChunk.insertMany(docs, { ordered: false });
    const totalWords = pieces.reduce((sum, p) => sum + p.wordCount, 0);
    await invalidateRagCache(req.user.id);

    const pendingEmbeddings = Boolean(process.env.GEMINI_API_KEY?.trim());
    if (pendingEmbeddings) {
      generateGeminiEmbeddingsInBackground(req.user.id, originalName, inserted).catch(
        () => {}
      );
    }

    return res.status(201).json({
      success: true,
      fileName: originalName,
      chunkCount: inserted.length,
      wordCount: totalWords,
      embedded: false,
      pendingEmbeddings,
      fileType,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDocuments(req, res, next) {
  try {
    const cacheKey = `${RAG_CACHE_PREFIX}${req.user.id}`;
    const redis = getRedisClient();

    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return res.status(200).json({
            success: true,
            documents: JSON.parse(cached),
          });
        }
      } catch {
        // Fall back to MongoDB aggregation.
      }
    }

    const rows = await DocumentChunk.aggregate([
      { $match: { userId: req.user._id } },
      {
        $group: {
          _id: "$fileName",
          chunkCount: { $sum: 1 },
          wordCount: { $sum: "$wordCount" },
          embeddedCount: {
            $sum: {
              $cond: [{ $gt: [{ $size: "$embedding" }, 0] }, 1, 0],
            },
          },
          createdAt: { $min: "$createdAt" },
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $project: {
          _id: 0,
          fileName: "$_id",
          chunkCount: 1,
          wordCount: 1,
          embedded: { $gt: ["$embeddedCount", 0] },
          createdAt: 1,
        },
      },
    ]);

    if (redis) {
      await redis
        .set(cacheKey, JSON.stringify(rows), "EX", RAG_CACHE_TTL_SECONDS)
        .catch(() => {});
    }

    return res.status(200).json({
      success: true,
      documents: rows,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    const fileName = decodeURIComponent(req.params.fileName || "").trim();
    if (!fileName) {
      return res.status(400).json({
        success: false,
        message: "Document filename is required.",
      });
    }

    const result = await DocumentChunk.deleteMany({
      userId: req.user._id,
      fileName,
    });

    await invalidateRagCache(req.user.id);

    return res.status(200).json({
      success: true,
      deletedCount: result.deletedCount || 0,
      fileName,
    });
  } catch (err) {
    return next(err);
  }
}
