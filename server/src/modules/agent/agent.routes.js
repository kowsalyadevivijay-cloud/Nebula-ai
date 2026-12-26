import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { runAgentChat, streamAgentChat } from "./agent.controller.js";
import { runDebateStream } from "./agents/debate.agent.js";
import { runFlowStream } from "./agents/flow.agent.js";
import { generateMindMap } from "./agents/mindmap.agent.js";

const router = Router();

router.use(requireAuth);
router.post("/chat", runAgentChat);
router.post("/stream", streamAgentChat);
router.post("/debate", runDebateStream);
router.post("/flow", runFlowStream);
router.post("/mindmap", generateMindMap);

export default router;
