import mongoose from "mongoose";

const documentChunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    pageHint: {
      type: Number,
      default: null,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      default: [],
    },
    wordCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

documentChunkSchema.index({ userId: 1, fileName: 1 });

const DocumentChunk =
  mongoose.models.DocumentChunk || mongoose.model("DocumentChunk", documentChunkSchema);

export default DocumentChunk;
