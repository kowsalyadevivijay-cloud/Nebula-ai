import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    avatar: {
      type: String,
      default: "",
    },
    plan: {
      type: String,
      enum: ["free", "starter", "pro", "ultra"],
      default: "free",
    },
    planTier: {
      type: String,
      enum: ["free", "starter", "pro", "ultra"],
      default: "free",
    },
    planUpdatedAt: {
      type: Date,
      default: null,
    },
    credits: {
      type: Number,
      default: 100,
      min: 0,
    },
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
