import Redis from "ioredis";

let redisClient = null;
let initialized = false;

export function isRedisConfigured() {
  return Boolean(process.env.REDIS_URL && process.env.REDIS_URL.trim());
}

export function getRedisClient() {
  if (initialized) {
    return redisClient;
  }

  initialized = true;
  const redisUrl = process.env.REDIS_URL?.trim();

  if (!redisUrl) {
    console.warn("[redis] REDIS_URL is not set. Skipping Redis connection.");
    return null;
  }

  const useTls = redisUrl.startsWith("rediss://");

  redisClient = new Redis(redisUrl, {
    tls: useTls ? { rejectUnauthorized: false } : undefined,
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy(times) {
      if (times > 5) {
        return null;
      }
      return Math.min(times * 500, 3000);
    },
  });

  redisClient.on("connect", () => {
    console.log("[redis] Connected to Redis");
  });

  redisClient.on("error", (err) => {
    console.error("[redis] Connection error:", err.message);
  });

  return redisClient;
}

export function isRedisReady() {
  return Boolean(redisClient && redisClient.status === "ready");
}
