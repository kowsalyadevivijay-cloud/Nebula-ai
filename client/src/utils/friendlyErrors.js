export function toFriendlyError(err, fallback = "Something tripped for a second — tap Retry and I'll give it another go!") {
  const status = err?.response?.status;
  const raw = String(
    err?.response?.data?.message ||
      err?.response?.data?.error ||
      err?.message ||
      ""
  ).toLowerCase();

  if (status === 429 || raw.includes("rate limit") || raw.includes("429") || raw.includes("quota")) {
    return "I'm catching my breath for a few seconds — no credits were used. Tap Retry in a moment!";
  }

  if (status === 401 || raw.includes("session expired") || raw.includes("sign in")) {
    return "Your session quietly expired. Please sign in again and we'll pick right back up.";
  }

  if (status === 402 || raw.includes("insufficient credits")) {
    return "You're out of credits for this tool right now — open Upgrade Plan anytime to top up!";
  }

  if (
    err?.code === "ECONNABORTED" ||
    raw.includes("timeout") ||
    raw.includes("timed out")
  ) {
    return "Looks like that took a bit too long — no credits were used. Tap Retry and I'll give it another go!";
  }

  if (
    (err?.request && !err?.response) ||
    raw.includes("failed to fetch") ||
    raw.includes("network error") ||
    raw.includes("networkerror") ||
    raw.includes("connection refused")
  ) {
    return "I couldn't reach the workspace server just now. Make sure it's running and tap Retry — nothing was lost!";
  }

  if (raw.includes("structured json") || raw.includes("could not parse") || raw.includes("json_validate")) {
    return "Couldn't map that reply on this try — no credits were used. Tap Retry and I'll give it another go!";
  }

  if (raw.includes("cloudinary") || raw.includes("cloud_name") || status === 403) {
    return "Storage had a brief hiccup, so no credits were used. Tap Retry and I'll prepare it cleanly!";
  }

  if (status === 502 || status === 503 || status >= 500) {
    return "My backend helper hit a quick bump — no credits were used. Give it one more tap in a moment!";
  }

  const clean = err?.response?.data?.message || err?.response?.data?.error;
  if (clean && String(clean).length < 160 && !/\b(http \d+|econn|mongodb|redis|stack)\b/i.test(clean)) {
    return String(clean);
  }

  return fallback;
}
