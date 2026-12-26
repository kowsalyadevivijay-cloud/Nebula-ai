import crypto from "node:crypto";
import Razorpay from "razorpay";
import Payment from "./payment.model.js";
import WebhookEvent from "./webhookEvent.model.js";
import User from "../auth/user.model.js";
import { getRedisClient } from "../../config/redis.js";

export const PLAN_CATALOG = [
  {
    id: "free",
    label: "Free",
    rank: 0,
    priceInr: 0,
    pricePaise: 0,
    credits: 100,
    features: ["Chat, Search & Docs Nexus", "20-message Redis memory", "Live Sandbox preview"],
  },
  {
    id: "starter",
    label: "Starter",
    rank: 1,
    priceInr: 199,
    pricePaise: 19900,
    credits: 500,
    features: ["All Free features", "PDF, PPT & Flux Vision", "Priority Search & Coding"],
  },
  {
    id: "pro",
    label: "Pro",
    rank: 2,
    priceInr: 499,
    pricePaise: 49900,
    credits: 1500,
    badge: "Popular",
    features: ["All Starter features", "Heavy War Room & Flows", "High-volume creative decks"],
  },
  {
    id: "ultra",
    label: "Ultra",
    rank: 3,
    priceInr: 999,
    pricePaise: 99900,
    credits: 4000,
    badge: "Best Value",
    features: ["All Pro features", "4,000 pooled credits", "Full studio capacity"],
  },
];

export const TOPUP_CATALOG = [
  {
    id: "topup_250",
    label: "Boost Pack",
    priceInr: 99,
    pricePaise: 9900,
    credits: 250,
    description: "One-time +250 credits usable on any plan tier.",
  },
];

const PLAN_MAP = Object.fromEntries(PLAN_CATALOG.map((p) => [p.id, p]));
const TOPUP_MAP = Object.fromEntries(TOPUP_CATALOG.map((t) => [t.id, t]));

function getMissingRazorpayVars() {
  const missing = [];
  if (!process.env.RAZORPAY_KEY_ID?.trim()) missing.push("RAZORPAY_KEY_ID");
  if (!process.env.RAZORPAY_KEY_SECRET?.trim()) missing.push("RAZORPAY_KEY_SECRET");
  return missing;
}

function getRazorpayClient() {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID.trim(),
    key_secret: process.env.RAZORPAY_KEY_SECRET.trim(),
  });
}

function getCurrentTier(user) {
  const raw = String(user?.planTier || user?.plan || "free").toLowerCase();
  return PLAN_MAP[raw] ? raw : "free";
}

function buildPublicUser(user) {
  const tier = getCurrentTier(user);
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || "",
    plan: tier,
    planTier: tier,
    planUpdatedAt: user.planUpdatedAt || null,
    credits: user.credits,
  };
}

async function refreshRedisSession(sessionId, user) {
  const redis = getRedisClient();
  if (!redis || !sessionId || !user) return;
  const tier = getCurrentTier(user);
  await redis
    .set(
      `session:${sessionId}`,
      JSON.stringify({
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar || "",
        plan: tier,
        planTier: tier,
        credits: user.credits,
      }),
      "EX",
      604800
    )
    .catch(() => {});
}

async function fulfillPaidOrder(orderId, razorpayPaymentId, webhookEventId = null) {
  const paidOrder = await Payment.findOneAndUpdate(
    {
      razorpayOrderId: orderId,
      status: { $in: ["created", "pending"] },
    },
    {
      $set: {
        razorpayPaymentId,
        status: "paid",
        ...(webhookEventId ? { webhookEventId } : {}),
      },
    },
    { new: true }
  );

  if (!paidOrder) {
    const existing = await Payment.findOne({ razorpayOrderId: orderId }).lean();
    return { alreadyPaid: existing?.status === "paid", payment: existing, user: null };
  }

  const creditsToAdd = paidOrder.creditsToGrant || paidOrder.creditsAdded || 0;
  const update = { $inc: { credits: creditsToAdd } };
  if (paidOrder.kind === "upgrade" && PLAN_MAP[paidOrder.targetPlanId]) {
    update.$set = {
      plan: paidOrder.targetPlanId,
      planTier: paidOrder.targetPlanId,
      planUpdatedAt: new Date(),
    };
  }

  const updatedUser = await User.findByIdAndUpdate(paidOrder.userId, update, {
    new: true,
  })
    .select("name email avatar plan planTier planUpdatedAt credits")
    .lean();

  return { alreadyPaid: false, payment: paidOrder, user: updatedUser };
}

export async function getPlans(req, res) {
  return res.status(200).json({
    success: true,
    plans: PLAN_CATALOG,
    topups: TOPUP_CATALOG,
  });
}

export async function createOrder(req, res, next) {
  try {
    const missing = getMissingRazorpayVars();
    if (missing.length > 0) {
      return res.status(503).json({
        success: false,
        message: `Missing ${missing.join(", ")} in server .env configuration.`,
      });
    }

    const kind = String(req.body?.kind || "upgrade").toLowerCase();
    const targetPlanId = String(req.body?.targetPlanId || req.body?.plan || "").toLowerCase();

    const currentUser = await User.findById(req.user._id)
      .select("plan planTier credits")
      .lean();
    if (!currentUser) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    let amountPaise = 0;
    let creditsToGrant = 0;
    let resolvedId = targetPlanId;

    if (kind === "topup") {
      const pack = TOPUP_MAP[targetPlanId];
      if (!pack) {
        return res.status(400).json({
          success: false,
          message: "Invalid top-up pack selected.",
        });
      }
      amountPaise = pack.pricePaise;
      creditsToGrant = pack.credits;
      resolvedId = pack.id;
    } else {
      const targetPlan = PLAN_MAP[targetPlanId];
      if (!targetPlan || targetPlan.id === "free") {
        return res.status(400).json({
          success: false,
          message: "Invalid upgrade plan selected.",
        });
      }
      const activeTierId = getCurrentTier(currentUser);
      const currentPlan = PLAN_MAP[activeTierId] || PLAN_MAP.free;

      if (targetPlan.rank <= currentPlan.rank) {
        return res.status(400).json({
          success: false,
          message: `Cannot downgrade or re-buy your current ${currentPlan.label} tier. Choose a higher plan or buy a Credit Top-Up.`,
        });
      }

      amountPaise = Math.max(100, targetPlan.pricePaise - currentPlan.pricePaise);
      creditsToGrant = Math.max(0, targetPlan.credits - currentPlan.credits);
      resolvedId = targetPlan.id;
    }

    const receiptNumber = `NEB-${req.user.id.slice(-4).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: receiptNumber.slice(0, 40),
      notes: {
        userId: req.user.id,
        targetPlanId: resolvedId,
        kind,
      },
    });

    await Payment.create({
      userId: req.user._id,
      razorpayOrderId: order.id,
      targetPlanId: resolvedId,
      kind: kind === "topup" ? "topup" : "upgrade",
      plan: resolvedId,
      amountPaise,
      amountInr: Math.round(amountPaise / 100),
      creditsToGrant,
      creditsAdded: creditsToGrant,
      receiptNumber,
      status: "created",
    });

    return res.status(201).json({
      success: true,
      orderId: order.id,
      amount: amountPaise,
      amountInr: Math.round(amountPaise / 100),
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID.trim(),
      targetPlanId: resolvedId,
      kind: kind === "topup" ? "topup" : "upgrade",
      creditsToGrant,
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const missing = getMissingRazorpayVars();
    if (missing.length > 0) {
      return res.status(503).json({
        success: false,
        message: `Missing ${missing.join(", ")} in server .env configuration.`,
      });
    }

    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body || {};
    const lookupOrderId = String(orderId || razorpay_order_id || "").trim();

    if (!lookupOrderId || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Incomplete payment verification payload.",
      });
    }

    const storedOrder = await Payment.findOne({
      razorpayOrderId: lookupOrderId,
      userId: req.user._id,
    }).lean();

    if (!storedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found for this account.",
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET.trim();
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${storedOrder.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const expBuf = Buffer.from(expected, "utf8");

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      await Payment.updateOne(
        { _id: storedOrder._id, status: { $ne: "paid" } },
        { $set: { status: "failed" } }
      );
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed.",
      });
    }

    const result = await fulfillPaidOrder(
      storedOrder.razorpayOrderId,
      String(razorpay_payment_id)
    );

    const userDoc =
      result.user ||
      (await User.findById(req.user._id)
        .select("name email avatar plan planTier planUpdatedAt credits")
        .lean());

    await refreshRedisSession(req.sessionId, userDoc);

    const publicUser = buildPublicUser(userDoc);
    return res.status(200).json({
      success: true,
      user: publicUser,
      credits: publicUser.credits,
      planTier: publicUser.planTier,
      plan: publicUser.plan,
      payment: result.payment,
    });
  } catch (err) {
    return next(err);
  }
}

export async function handleWebhook(req, res) {
  try {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body || {}), "utf8");

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (webhookSecret) {
      const signature = String(req.headers["x-razorpay-signature"] || "");
      const expected = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");
      const sigBuf = Buffer.from(signature, "utf8");
      const expBuf = Buffer.from(expected, "utf8");
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return res.status(400).json({ received: false, error: "Invalid signature" });
      }
    }

    const payload = JSON.parse(rawBody.toString("utf8") || "{}");
    const eventId = String(req.headers["x-razorpay-event-id"] || "").trim();
    const eventType = String(payload?.event || "");

    if (eventId) {
      try {
        await WebhookEvent.create({ eventId, eventType });
      } catch (dupErr) {
        if (dupErr?.code === 11000) {
          return res.status(200).json({ received: true, duplicate: true });
        }
      }
    }

    if (eventType === "payment.captured") {
      const entity = payload?.payload?.payment?.entity;
      const orderId = entity?.order_id;
      const paymentId = entity?.id;
      if (orderId && paymentId) {
        await fulfillPaidOrder(orderId, paymentId, eventId || null);
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error("[billing] Webhook error:", err?.message || err);
    return res.status(200).json({ received: false });
  }
}

export async function getBillingHistory(req, res, next) {
  try {
    const payments = await Payment.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .select(
        "razorpayOrderId razorpayPaymentId targetPlanId kind plan amountPaise amountInr creditsToGrant creditsAdded receiptNumber status createdAt"
      )
      .lean();

    return res.status(200).json({
      success: true,
      payments,
    });
  } catch (err) {
    return next(err);
  }
}
