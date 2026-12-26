import { createSlice } from "@reduxjs/toolkit";

const PREVIEW_KEY = "nebula-user-preview";

function loadCachedUser() {
  try {
    const raw = localStorage.getItem(PREVIEW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.name) return null;
    return {
      name: String(parsed.name),
      avatar: String(parsed.avatar || ""),
      plan: String(parsed.plan || "free"),
      credits: typeof parsed.credits === "number" ? parsed.credits : 0,
    };
  } catch {
    return null;
  }
}

function saveCachedUser(user) {
  try {
    if (!user) {
      localStorage.removeItem(PREVIEW_KEY);
      return;
    }
    localStorage.setItem(
      PREVIEW_KEY,
      JSON.stringify({
        name: user.name || "",
        avatar: user.avatar || "",
        plan: user.plan || "free",
        credits: typeof user.credits === "number" ? user.credits : 0,
      })
    );
  } catch {
    // Ignore storage errors.
  }
}

const cachedUser = loadCachedUser();

const initialState = {
  user: cachedUser,
  isAuthenticated: Boolean(cachedUser),
  loading: !cachedUser,
  authChecked: Boolean(cachedUser),
  error: null,
  creditDelta: null,
};

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser(state, action) {
      state.user = action.payload;
      state.isAuthenticated = Boolean(action.payload);
      state.loading = false;
      state.authChecked = true;
      state.error = null;
      saveCachedUser(action.payload);
    },
    clearUser(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.loading = false;
      state.authChecked = true;
      state.error = null;
      saveCachedUser(null);
    },
    setAuthLoading(state, action) {
      state.loading = action.payload;
    },
    setAuthChecked(state, action) {
      state.authChecked = Boolean(action.payload);
      if (state.authChecked) {
        state.loading = false;
      }
    },
    setAuthError(state, action) {
      state.error = action.payload;
      state.loading = false;
      state.authChecked = true;
    },
    updateCredits(state, action) {
      if (!state.user) return;
      if (typeof action.payload === "number") {
        state.user.credits = action.payload;
      } else if (action.payload && typeof action.payload.credits === "number") {
        state.user.credits = action.payload.credits;
        if (action.payload.delta) {
          state.creditDelta = {
            amount: action.payload.delta,
            nonce: Date.now(),
          };
        }
      }
    },
    clearCreditDelta(state) {
      state.creditDelta = null;
    },
    updatePlan(state, action) {
      if (state.user && action.payload) {
        state.user.plan = action.payload;
      }
    },
  },
});

export const {
  setUser,
  clearUser,
  setAuthLoading,
  setAuthChecked,
  setAuthError,
  updateCredits,
  clearCreditDelta,
  updatePlan,
} = userSlice.actions;

export default userSlice.reducer;
