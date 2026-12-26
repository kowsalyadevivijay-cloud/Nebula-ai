import { configureStore } from "@reduxjs/toolkit";
import userReducer from "./slices/userSlice";
import conversationReducer from "./slices/conversationSlice";
import messageReducer from "./slices/messageSlice";
import uiReducer from "./slices/uiSlice";

export const store = configureStore({
  reducer: {
    user: userReducer,
    conversations: conversationReducer,
    messages: messageReducer,
    ui: uiReducer,
  },
});
