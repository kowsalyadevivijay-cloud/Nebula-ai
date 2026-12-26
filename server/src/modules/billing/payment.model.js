import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    targetPlanId: {
      type: String,
      default: "starter",
    },
    kind: {
      type: String,
      enum: ["upgrade", "topup"],
      default: "upgrade",
    },
    plan: {
      type: String,
      default: "starter",
    },
    amountPaise: {
      type: Number,
      default: 0,
    },
    amountInr: {
      type: Number,
      required: true,
    },
    creditsToGrant: {
      type: Number,
      default: 0,
    },
    creditsAdded: {
      type: Number,
      required: true,
    },
    receiptNumber: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["created", "pending", "paid", "failed"],
      default: "created",
    },
    webhookEventId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);

export default Payment;
