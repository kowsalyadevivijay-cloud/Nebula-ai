import { StateGraph, START, END } from "@langchain/langgraph";
import { AgentState } from "./state.js";
import { routerNode } from "./router.js";
import { chatAgentNode, phasePreviewNode } from "../agents/chat.agent.js";
import { searchAgentNode } from "../agents/search.agent.js";
import { codingAgentNode } from "../agents/coding.agent.js";
import { pdfAgentNode } from "../agents/pdf.agent.js";
import { pptAgentNode } from "../agents/ppt.agent.js";
import { visionAgentNode } from "../agents/vision.agent.js";
import { ragAgentNode } from "../agents/rag.agent.js";

function routeAfterRouter(state) {
  if (state.agent === "chat") return "chat";
  if (state.agent === "search") return "search";
  if (state.agent === "coding") return "coding";
  if (state.agent === "pdf") return "pdf";
  if (state.agent === "ppt") return "ppt";
  if (state.agent === "vision") return "vision";
  if (state.agent === "rag") return "rag";
  return "stub";
}

function routeAfterSearch(state) {
  if (state.isStub) return END;
  return "chat";
}

const workflow = new StateGraph(AgentState)
  .addNode("router", routerNode)
  .addNode("chat", chatAgentNode)
  .addNode("search", searchAgentNode)
  .addNode("coding", codingAgentNode)
  .addNode("pdf", pdfAgentNode)
  .addNode("ppt", pptAgentNode)
  .addNode("vision", visionAgentNode)
  .addNode("rag", ragAgentNode)
  .addNode("stub", phasePreviewNode)
  .addEdge(START, "router")
  .addConditionalEdges("router", routeAfterRouter, {
    chat: "chat",
    search: "search",
    coding: "coding",
    pdf: "pdf",
    ppt: "ppt",
    vision: "vision",
    rag: "rag",
    stub: "stub",
  })
  .addConditionalEdges("search", routeAfterSearch, {
    chat: "chat",
    [END]: END,
  })
  .addEdge("coding", END)
  .addEdge("pdf", END)
  .addEdge("ppt", END)
  .addEdge("vision", END)
  .addEdge("rag", END)
  .addEdge("chat", END)
  .addEdge("stub", END);

export const nebulaGraph = workflow.compile();
