import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  items: [],
  activeId: null,
  loading: false,
};

const conversationSlice = createSlice({
  name: "conversations",
  initialState,
  reducers: {
    setConversations(state, action) {
      state.items = action.payload;
      state.loading = false;
    },
    addConversation(state, action) {
      const exists = state.items.some((item) => item._id === action.payload._id);
      if (!exists) {
        state.items.unshift(action.payload);
      }
      state.activeId = action.payload._id;
    },
    setActiveConversation(state, action) {
      state.activeId = action.payload;
    },
    updateConversationTitle(state, action) {
      const { conversationId, title } = action.payload;
      const target = state.items.find((item) => item._id === conversationId);
      if (target) {
        target.title = title;
        target.updatedAt = new Date().toISOString();
      }
    },
    touchConversation(state, action) {
      const idx = state.items.findIndex((item) => item._id === action.payload);
      if (idx > -1) {
        const [item] = state.items.splice(idx, 1);
        item.updatedAt = new Date().toISOString();
        state.items.unshift(item);
      }
    },
    togglePinLocal(state, action) {
      const { conversationId, pinned } = action.payload;
      const target = state.items.find((item) => item._id === conversationId);
      if (target) {
        target.pinned = Boolean(pinned);
      }
    },
    removeConversation(state, action) {
      state.items = state.items.filter((item) => item._id !== action.payload);
      if (state.activeId === action.payload) {
        state.activeId = null;
      }
    },
    setConversationsLoading(state, action) {
      state.loading = action.payload;
    },
    resetConversations() {
      return initialState;
    },
  },
});

export const {
  setConversations,
  addConversation,
  setActiveConversation,
  updateConversationTitle,
  touchConversation,
  togglePinLocal,
  removeConversation,
  setConversationsLoading,
  resetConversations,
} = conversationSlice.actions;

export default conversationSlice.reducer;
