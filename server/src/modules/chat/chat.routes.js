import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import {
  createConversation,
  getConversations,
  getMessages,
  saveMessage,
  updateConversation,
  togglePinConversation,
  deleteConversation,
  forkConversation,
  getBranches,
} from "./chat.controller.js";

const router = Router();

router.use(requireAuth);

router.get("/create-conversation", createConversation);
router.get("/get-conversations", getConversations);
router.get("/get-messages/:conversationId", getMessages);
router.post("/save-message", saveMessage);
router.post("/update-conversation", updateConversation);
router.post("/pin-conversation", togglePinConversation);
router.delete("/conversation/:conversationId", deleteConversation);
router.post("/fork-conversation", forkConversation);
router.get("/branches/:conversationId", getBranches);

export default router;
