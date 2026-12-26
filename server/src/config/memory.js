import { getRedisClient } from "./redis.js";
import Message from "../modules/chat/message.model.js";

const MEMORY_PREFIX = "messages:";
const MEMORY_TTL_SECONDS = 86400;
const MAX_MEMORY_MESSAGES = 20;

export async function getMemory(conversationId) {
  const key = `${MEMORY_PREFIX}${conversationId}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const cached = await redis.get(key);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(-MAX_MEMORY_MESSAGES);
        }
      }
    } catch (err) {
      console.warn("[memory] Redis read failed, falling back to MongoDB:", err.message);
    }
  }

  const rows = await Message.find({ conversationId })
    .sort({ createdAt: 1 })
    .select("role content")
    .lean();

  const history = rows
    .filter((row) => (row.role === "user" || row.role === "assistant") && row.content)
    .slice(-MAX_MEMORY_MESSAGES)
    .map((row) => ({ role: row.role, content: row.content }));

  if (redis && history.length > 0) {
    await redis
      .set(key, JSON.stringify(history), "EX", MEMORY_TTL_SECONDS)
      .catch(() => {});
  }

  return history;
}

export async function addMessage(conversationId, role, content) {
  const redis = getRedisClient();
  if (!redis || !content) return;

  const key = `${MEMORY_PREFIX}${conversationId}`;
  try {
    const raw = await redis.get(key);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list : [];
    next.push({ role, content });

    while (next.length > MAX_MEMORY_MESSAGES) {
      next.shift();
    }

    await redis.set(key, JSON.stringify(next), "EX", MEMORY_TTL_SECONDS);
  } catch (err) {
    console.warn("[memory] Redis write failed:", err.message);
  }
}
