import mongoose from "mongoose";

const artifactFileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    language: { type: String, default: "text" },
    content: { type: String, required: true },
  },
  { _id: false }
);

const artifactSchema = new mongoose.Schema(
  {
    id: { type: String },
    type: { type: String, default: "code" },
    title: { type: String, default: "Artifact" },
    files: { type: [artifactFileSchema], default: [] },
  },
  { _id: false }
);

const sourceSchema = new mongoose.Schema(
  {
    title: { type: String },
    url: { type: String },
  },
  { _id: false }
);

const fileDownloadSchema = new mongoose.Schema(
  {
    fileType: { type: String, enum: ["pdf", "ppt", "image", "raw"] },
    fileName: { type: String },
    url: { type: String },
    bytes: { type: Number },
    expiresAt: { type: Date },
    preview: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const messageMetaSchema = new mongoose.Schema(
  {
    model: { type: String },
    credits: { type: Number },
    durationMs: { type: Number },
    memoryCount: { type: Number },
    routedFrom: { type: String },
    tone: { type: String },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    agentUsed: {
      type: String,
      default: null,
    },
    images: {
      type: [String],
      default: [],
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    ragSources: {
      type: mongoose.Schema.Types.Mixed,
      default: [],
    },
    artifact: {
      type: artifactSchema,
      default: null,
    },
    fileDownload: {
      type: fileDownloadSchema,
      default: null,
    },
    followUps: {
      type: [String],
      default: [],
    },
    meta: {
      type: messageMetaSchema,
      default: null,
    },
    creativeMeta: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });

const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);

export default Message;
