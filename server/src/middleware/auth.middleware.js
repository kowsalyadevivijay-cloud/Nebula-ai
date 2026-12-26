import { getRedisClient } from "../config/redis.js";
import { isMongoConnected } from "../config/db.js";
import User from "../modules/auth/user.model.js";

const SESSION_PREFIX = "session:";
const SESSION_TTL_SECONDS = 604800;

export async function requireAuth(req, res, next) {
  try {
    const sessionId = req.cookies?.session;
    if (!sessionId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const redis = getRedisClient();
    if (!redis) {
      return res.status(503).json({
        success: false,
        message: "Missing REDIS_URL in server .env configuration.",
      });
    }

    let rawSession = null;
    try {
      rawSession = await redis.get(`${SESSION_PREFIX}${sessionId}`);
    } catch (err) {
      console.error("[auth] Redis session read failed:", err.message);
      return res.status(503).json({
        success: false,
        message: "Session store (Redis) is unreachable. Check REDIS_URL and try again.",
      });
    }

    if (!rawSession) {
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid. Please sign in again.",
      });
    }

    const sessionData = JSON.parse(rawSession);

    if (!isMongoConnected()) {
      return res.status(503).json({
        success: false,
        message: "Database unavailable. Check MONGODB_URI in server .env.",
      });
    }

    const user = await User.findById(sessionData.userId).lean();
    if (!user) {
      await redis.del(`${SESSION_PREFIX}${sessionId}`).catch(() => {});
      return res.status(401).json({
        success: false,
        message: "Account not found. Please sign in again.",
      });
    }

    const syncedSession = {
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar || "",
      plan: user.plan,
      credits: user.credits,
    };

    if (
      sessionData.plan !== syncedSession.plan ||
      sessionData.credits !== syncedSession.credits
    ) {
      await redis
        .set(
          `${SESSION_PREFIX}${sessionId}`,
          JSON.stringify(syncedSession),
          "EX",
          SESSION_TTL_SECONDS
        )
        .catch(() => {});
    }

    const tier = user.planTier || user.plan || "free";
    req.sessionId = sessionId;
    req.user = {
      id: user._id.toString(),
      _id: user._id,
      firebaseUid: user.firebaseUid,
      name: user.name,
      email: user.email,
      avatar: user.avatar || "",
      plan: tier,
      planTier: tier,
      credits: user.credits,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}
