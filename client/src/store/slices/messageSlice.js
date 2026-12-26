import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  items: [],
  loading: false,
  sending: false,
  error: null,
};

const messageSlice = createSlice({
  name: "messages",
  initialState,
  reducers: {
    setMessages(state, action) {
      state.items = action.payload;
      state.loading = false;
      state.error = null;
    },
    addMessage(state, action) {
      state.items.push(action.payload);
    },
    replaceMessage(state, action) {
      const { tempId, message } = action.payload;
      const idx = state.items.findIndex((item) => item._id === tempId);
      if (idx > -1) {
        state.items[idx] = message;
      }
    },
    patchMessage(state, action) {
      const { id, patch } = action.payload;
      const target = state.items.find((item) => item._id === id);
      if (target) {
        Object.assign(target, patch);
      }
    },
    setMessagesLoading(state, action) {
      state.loading = action.payload;
    },
    setSending(state, action) {
      state.sending = action.payload;
    },
    setMessagesError(state, action) {
      state.error = action.payload;
      state.loading = false;
      state.sending = false;
    },
    clearMessages(state) {
      state.items = [];
      state.loading = false;
      state.error = null;
    },
  },
});

export const {
  setMessages,
  addMessage,
  replaceMessage,
  patchMessage,
  setMessagesLoading,
  setSending,
  setMessagesError,
  clearMessages,
} = messageSlice.actions;

export default messageSlice.reducer;
