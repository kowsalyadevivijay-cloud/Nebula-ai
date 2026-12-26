import mongoose from "mongoose";
import Conversation from "./conversation.model.js";
import Message from "./message.model.js";
import { getRedisClient } from "../../config/redis.js";

const CONVS_PREFIX = "convs:";
const CONVS_TTL_SECONDS = 120;

function isValidObjectId(id) {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id);
}

export async function invalidateConversationsCache(userId) {
  const redis = getRedisClient();
  if (!redis || !userId) return;
  await redis.del(`${CONVS_PREFIX}${userId}`).catch(() => {});
}

export async function createConversation(req, res, next) {
  try {
    const rawTitle = typeof req.query?.title === "string" ? req.query.title.trim() : "";
    const title = rawTitle ? rawTitle.slice(0, 40) : "New Chat";

    const conversation = await Conversation.create({
      userId: req.user._id,
      title,
    });

    await invalidateConversationsCache(req.user.id);

    return res.status(201).json({
      success: true,
      conversation,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getConversations(req, res, next) {
  try {
    const cacheKey = `${CONVS_PREFIX}${req.user.id}`;
    const redis = getRedisClient();

    if (redis) {
      try {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return res.status(200).json({
            success: true,
            conversations: JSON.parse(cached),
          });
        }
      } catch (cacheErr) {
        console.warn("[chat] Redis cache read skipped:", cacheErr.message);
      }
    }

    let conversations = [];
    try {
      conversations = await Conversation.find({ userId: req.user._id })
        .sort({ pinned: -1, updatedAt: -1 })
        .select(
          "_id title pinned parentConversationId forkedFromMessageId branchLabel updatedAt createdAt"
        )
        .lean();
    } catch (dbErr) {
      console.error("[chat] getConversations MongoDB error:", dbErr.message);
      return res.status(503).json({
        success: false,
        retryable: true,
        message: "Could not load conversations right now. Please retry.",
      });
    }

    if (redis) {
      await redis
        .set(cacheKey, JSON.stringify(conversations), "EX", CONVS_TTL_SECONDS)
        .catch(() => {});
    }

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const { conversationId } = req.params;

    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    }).lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const messages = await Message.find({ conversationId })
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (err) {
    return next(err);
  }
}

export async function saveMessage(req, res, next) {
  try {
    const { conversationId, role, content, agentUsed, images, artifact, fileDownload } =
      req.body || {};

    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (!["user", "assistant"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Message role must be 'user' or 'assistant'.",
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content is required.",
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const message = await Message.create({
      conversationId,
      role,
      content,
      agentUsed: agentUsed || null,
      images: Array.isArray(images) ? images : [],
      artifact: artifact || null,
      fileDownload: fileDownload || null,
    });

    conversation.updatedAt = new Date();
    await conversation.save();
    await invalidateConversationsCache(req.user.id);

    return res.status(201).json({
      success: true,
      message,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateConversation(req, res, next) {
  try {
    const { conversationId, title } = req.body || {};

    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Conversation title is required.",
      });
    }

    const normalizedTitle = title.trim().slice(0, 40);

    const conversation = await Conversation.findOneAndUpdate(
      { _id: conversationId, userId: req.user._id },
      { $set: { title: normalizedTitle } },
      { new: true }
    ).lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    await invalidateConversationsCache(req.user.id);

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (err) {
    return next(err);
  }
}

export async function togglePinConversation(req, res, next) {
  try {
    const { conversationId, pinned } = req.body || {};
    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await Conversation.findOneAndUpdate(
      { _id: conversationId, userId: req.user._id },
      { $set: { pinned: Boolean(pinned) } },
      { new: true }
    )
      .select("_id title pinned updatedAt createdAt")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    await invalidateConversationsCache(req.user.id);

    return res.status(200).json({
      success: true,
      conversation,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteConversation(req, res, next) {
  try {
    const { conversationId } = req.params;
    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await Conversation.findOneAndDelete({
      _id: conversationId,
      userId: req.user._id,
    }).lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    await Message.deleteMany({ conversationId });
    await invalidateConversationsCache(req.user.id);

    return res.status(200).json({
      success: true,
      conversationId,
    });
  } catch (err) {
    return next(err);
  }
}

export async function forkConversation(req, res, next) {
  try {
    const { conversationId, messageId, label = "" } = req.body || {};
    if (!isValidObjectId(conversationId) || !isValidObjectId(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Valid conversationId and messageId are required.",
      });
    }

    const sourceConv = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    }).lean();

    if (!sourceConv) {
      return res.status(404).json({
        success: false,
        message: "Source conversation not found.",
      });
    }

    const targetMessage = await Message.findOne({
      _id: messageId,
      conversationId,
    }).lean();

    if (!targetMessage) {
      return res.status(404).json({
        success: false,
        message: "Message not found in conversation.",
      });
    }

    const messagesToCopy = await Message.find({
      conversationId,
      createdAt: { $lte: targetMessage.createdAt },
    })
      .sort({ createdAt: 1 })
      .lean();

    const rootId = sourceConv.parentConversationId || sourceConv._id;
    const branchLabel = String(label || "Branch").trim().slice(0, 40) || "Branch";
    const forkTitle = `${sourceConv.title || "Chat"} (${branchLabel})`.slice(0, 40);

    const newConversation = await Conversation.create({
      userId: req.user._id,
      title: forkTitle,
      parentConversationId: rootId,
      forkedFromMessageId: targetMessage._id,
      branchLabel,
    });

    const copiedDocs = messagesToCopy.map((m) => ({
      conversationId: newConversation._id,
      role: m.role,
      content: m.content,
      agentUsed: m.agentUsed || null,
      images: Array.isArray(m.images) ? m.images : [],
      sources: Array.isArray(m.sources) ? m.sources : [],
      ragSources: Array.isArray(m.ragSources) ? m.ragSources : [],
      artifact: m.artifact || null,
      fileDownload: m.fileDownload || null,
      followUps: Array.isArray(m.followUps) ? m.followUps : [],
      meta: m.meta || null,
      creativeMeta: m.creativeMeta || null,
    }));

    const insertedMessages = copiedDocs.length
      ? await Message.insertMany(copiedDocs, { ordered: true })
      : [];

    const redis = getRedisClient();
    if (redis && insertedMessages.length > 0) {
      const memSlice = insertedMessages
        .filter((m) => (m.role === "user" || m.role === "assistant") && m.content)
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));
      await redis
        .set(`messages:${newConversation._id}`, JSON.stringify(memSlice), "EX", 86400)
        .catch(() => {});
    }

    await invalidateConversationsCache(req.user.id);

    return res.status(201).json({
      success: true,
      conversation: newConversation,
      messages: insertedMessages,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBranches(req, res, next) {
  try {
    const { conversationId } = req.params;
    if (!isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const current = await Conversation.findOne({
      _id: conversationId,
      userId: req.user._id,
    })
      .select("_id parentConversationId title branchLabel")
      .lean();

    if (!current) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const rootId = current.parentConversationId || current._id;
    const branches = await Conversation.find({
      userId: req.user._id,
      $or: [{ _id: rootId }, { parentConversationId: rootId }],
    })
      .sort({ createdAt: 1 })
      .select("_id title branchLabel parentConversationId forkedFromMessageId updatedAt")
      .lean();

    return res.status(200).json({
      success: true,
      rootId,
      branches,
    });
  } catch (err) {
    return next(err);
  }
}
