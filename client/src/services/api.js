import axios from "axios";
import { toFriendlyError } from "../utils/friendlyErrors";

const baseURL = (import.meta.env.VITE_SERVER_URL || "http://localhost:8000").replace(
  /\/+$/,
  ""
);

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

let statusListener = null;

export function setApiStatusListener(fn) {
  statusListener = typeof fn === "function" ? fn : null;
}

api.interceptors.response.use(
  (response) => {
    statusListener?.("online");
    return response;
  },
  (error) => {
    if (!error.response) {
      const isTimeout =
        error.code === "ECONNABORTED" || /timeout/i.test(error.message || "");
      statusListener?.(isTimeout ? "degraded" : "offline");
    } else if (error.response.status >= 500) {
      statusListener?.("degraded");
    } else {
      statusListener?.("online");
    }
    return Promise.reject(error);
  }
);

export function formatApiError(err, fallback = "Something tripped for a second — tap Retry and I'll give it another go!") {
  return toFriendlyError(err, fallback);
}

export const authApi = {
  login: (idToken, name) =>
    api.post("/api/auth/login", name ? { idToken, name } : { idToken }),
  me: () => api.get("/api/me", { timeout: 8000 }),
  logout: () => api.get("/api/auth/logout"),
};

export const chatApi = {
  createConversation: (title) =>
    api.get("/api/chat/create-conversation", {
      params: title ? { title } : undefined,
    }),
  getConversations: () => api.get("/api/chat/get-conversations"),
  getMessages: (conversationId) =>
    api.get(`/api/chat/get-messages/${conversationId}`),
  saveMessage: (payload) => api.post("/api/chat/save-message", payload),
  updateConversation: (conversationId, title) =>
    api.post("/api/chat/update-conversation", { conversationId, title }),
  pinConversation: (conversationId, pinned) =>
    api.post("/api/chat/pin-conversation", { conversationId, pinned }),
  deleteConversation: (conversationId) =>
    api.delete(`/api/chat/conversation/${conversationId}`),
  forkConversation: (conversationId, messageId, label) =>
    api.post("/api/chat/fork-conversation", { conversationId, messageId, label }),
  getBranches: (conversationId) =>
    api.get(`/api/chat/branches/${conversationId}`),
};

export const agentApi = {
  chat: (payload) =>
    api.post("/api/agent/chat", payload, {
      timeout: payload?.selectedAgent === "pdf" ? 90000 : 60000,
    }),
  mindmap: (payload) => api.post("/api/agent/mindmap", payload, { timeout: 30000 }),
};

export const ragApi = {
  upload: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/api/rag/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60000,
    });
  },
  getDocuments: () => api.get("/api/rag/documents"),
  deleteDocument: (fileName) =>
    api.delete(`/api/rag/documents/${encodeURIComponent(fileName)}`),
};

export const billingApi = {
  getPlans: () => api.get("/api/billing/plans"),
  createOrder: (payload) =>
    api.post(
      "/api/billing/create-order",
      typeof payload === "string"
        ? { targetPlanId: payload, kind: "upgrade" }
        : payload
    ),
  verifyPayment: (payload) => api.post("/api/billing/verify", payload),
  getHistory: () => api.get("/api/billing/history"),
};

export const healthApi = {
  check: () => api.get("/api/health", { timeout: 8000 }),
};
