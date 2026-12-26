import crypto from "node:crypto";
import { getFirebaseAuth } from "../../config/firebaseAdmin.js";
import { getRedisClient } from "../../config/redis.js";
import { isMongoConnected } from "../../config/db.js";
import User from "./user.model.js";

const SESSION_PREFIX = "session:";
const SESSION_TTL_SECONDS = 604800;
const SESSION_MAX_AGE_MS = SESSION_TTL_SECONDS * 1000;

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: SESSION_MAX_AGE_MS,
    path: "/",
  };
}

export async function login(req, res, next) {
  try {
    const firebaseAuth = getFirebaseAuth();
    if (!firebaseAuth) {
      return res.status(503).json({
        success: false,
        message:
          "Missing FIREBASE_SERVICE_ACCOUNT_JSON in server .env (or local server/serviceAccountKey.json).",
      });
    }

    const redis = getRedisClient();
    if (!redis) {
      return res.status(503).json({
        success: false,
        message: "Missing REDIS_URL in server .env configuration.",
      });
    }

    if (!isMongoConnected()) {
      return res.status(503).json({
        success: false,
        message: "Missing or unreachable MONGODB_URI in server .env configuration.",
      });
    }

    const idToken = req.body?.idToken || req.body?.token;
    if (!idToken || typeof idToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Firebase ID token is required.",
      });
    }

    const verifyStart = Date.now();
    let decoded;
    try {
      decoded = await firebaseAuth.verifyIdToken(idToken);
    } catch {
      console.warn(`[auth] verifyIdToken failed in ${Date.now() - verifyStart}ms`);
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Firebase ID token.",
      });
    }
    console.log(`[auth] verifyIdToken ok in ${Date.now() - verifyStart}ms`);

    const firebaseUid = decoded.uid;
    const email = decoded.email || "";
    const providedName =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const name =
      decoded.name ||
      providedName ||
      (email ? email.split("@")[0] : "") ||
      "Nebula User";
    const avatar = decoded.picture || "";

    const dbStart = Date.now();
    const updateDoc = {
      $setOnInsert: {
        firebaseUid,
        email,
        plan: "free",
        credits: 100,
      },
      $set: {
        name,
        ...(decoded.picture ? { avatar: decoded.picture } : {}),
      },
    };
    const user = await User.findOneAndUpdate({ firebaseUid }, updateDoc, {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    })
      .select("name email avatar plan credits")
      .lean();
    console.log(`[auth] mongo user upsert ok in ${Date.now() - dbStart}ms`);

    const sessionId = crypto.randomUUID();
    const tier = user.planTier || user.plan || "free";
    const sessionPayload = {
      userId: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      plan: tier,
      planTier: tier,
      credits: user.credits,
    };

    const redisStart = Date.now();
    try {
      await redis.set(
        `${SESSION_PREFIX}${sessionId}`,
        JSON.stringify(sessionPayload),
        "EX",
        SESSION_TTL_SECONDS
      );
      console.log(`[auth] redis session set ok in ${Date.now() - redisStart}ms`);
    } catch (err) {
      console.error(
        `[auth] redis session set failed in ${Date.now() - redisStart}ms:`,
        err.message
      );
      return res.status(503).json({
        success: false,
        message: "Could not save login session in Redis. Check REDIS_URL and try again.",
      });
    }

    res.cookie("session", sessionId, getCookieOptions());

    return res.status(200).json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        plan: tier,
        planTier: tier,
        credits: user.credits,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      avatar: req.user.avatar,
      plan: req.user.planTier || req.user.plan,
      planTier: req.user.planTier || req.user.plan,
      credits: req.user.credits,
    },
  });
}

export async function logout(req, res, next) {
  try {
    const sessionId = req.cookies?.session;
    if (sessionId) {
      const redis = getRedisClient();
      if (redis) {
        await redis.del(`${SESSION_PREFIX}${sessionId}`).catch(() => {});
      }
    }

    const isProd = process.env.NODE_ENV === "production";
    res.clearCookie("session", {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: "Signed out successfully.",
    });
  } catch (err) {
    return next(err);
  }
}
