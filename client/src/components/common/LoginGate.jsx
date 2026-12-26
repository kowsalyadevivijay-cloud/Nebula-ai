import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";
import {
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Sun,
  Moon,
  Eye,
  EyeOff,
  ArrowLeft,
} from "lucide-react";
import { auth, googleProvider, isFirebaseClientConfigured } from "../../config/firebase";
import { api, authApi } from "../../services/api";
import { setUser } from "../../store/slices/userSlice";
import { toggleTheme } from "../../store/slices/uiSlice";
import NebulaCanvas from "./NebulaCanvas";
import NebulaLogo from "../NebulaLogo";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AUTH_ERROR_MAP = {
  "auth/email-already-in-use":
    "This email is already registered. Switch to Sign In instead.",
  "auth/invalid-credential":
    "Incorrect email or password. Please check and try again.",
  "auth/wrong-password":
    "Incorrect email or password. Please check and try again.",
  "auth/user-not-found":
    "Incorrect email or password. Please check and try again.",
  "auth/weak-password": "Password must be at least 6 characters long.",
  "auth/invalid-email": "Please enter a valid email address.",
  "auth/operation-not-allowed":
    "Email sign-in is not enabled in Firebase Console yet.",
  "auth/too-many-requests":
    "Too many attempts. Please wait a minute and try again.",
  "auth/popup-closed-by-user":
    "Google popup was closed or blocked. Try Chrome/Firefox or create an account with Email above.",
  "auth/popup-blocked":
    "Google popup was closed or blocked. Try Chrome/Firefox or create an account with Email above.",
};

function mapAuthError(err, fallback) {
  if (err?.code === "ECONNABORTED" || /timeout/i.test(err?.message || "")) {
    return "Request timed out. Verify the backend server, MongoDB, and Redis are reachable and try again.";
  }
  if (err?.response?.data?.message) {
    return err.response.data.message;
  }
  if (err?.request && !err?.response) {
    return "Network error — could not reach the Nebula AI backend server.";
  }
  if (err?.code && AUTH_ERROR_MAP[err.code]) {
    return AUTH_ERROR_MAP[err.code];
  }
  return fallback;
}

function GoogleIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.12A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27a7.2 7.2 0 0 1 0-4.54V6.61H1.29a12 12 0 0 0 0 10.78l3.99-3.12Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.12C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
}

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-200 bg-white/80 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-slate-900/70 dark:text-slate-100 dark:placeholder:text-slate-500";

export default function LoginGate() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const authError = useSelector((state) => state.user.error);

  const [mode, setMode] = useState("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeAction, setActiveAction] = useState("");
  const [localError, setLocalError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    api.get("/api/health", { timeout: 15000 }).catch(() => {});
  }, []);

  const displayError = localError || authError;
  const confirmMismatch =
    mode === "signup" &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;

  function switchMode(nextMode) {
    setMode(nextMode);
    setLocalError("");
    setSuccessMsg("");
    setShowPassword(false);
    setShowConfirmPassword(false);
  }

  function ensureFirebaseReady() {
    if (!isFirebaseClientConfigured || !auth) {
      setLocalError(
        "Firebase client keys are missing. Add VITE_FIREBASE_* values in client/.env and restart Vite."
      );
      return false;
    }
    return true;
  }

  async function handleEmailSubmit(e) {
    e.preventDefault();
    setLocalError("");
    setSuccessMsg("");

    if (!ensureFirebaseReady()) return;

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === "reset") {
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        setLocalError("Please enter a valid email address.");
        return;
      }
      setSubmitting(true);
      setActiveAction("reset");
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setSuccessMsg(
          "Password reset link sent. Check your inbox (and spam folder) to continue."
        );
      } catch (err) {
        setLocalError(
          mapAuthError(err, "Could not send password reset email. Please try again.")
        );
      } finally {
        setSubmitting(false);
        setActiveAction("");
      }
      return;
    }

    if (mode === "signup") {
      if (!trimmedName) {
        setLocalError("Please enter your full name.");
        return;
      }
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        setLocalError("Please enter a valid email address.");
        return;
      }
      if (password.length < 6) {
        setLocalError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setLocalError("Passwords do not match.");
        return;
      }

      setSubmitting(true);
      setActiveAction("signup");
      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await updateProfile(credential.user, { displayName: trimmedName });
        const idToken = await credential.user.getIdToken(true);
        const { data } = await authApi.login(idToken, trimmedName);
        dispatch(setUser(data.user));
      } catch (err) {
        setLocalError(
          mapAuthError(err, "Could not create your account. Please try again.")
        );
      } finally {
        setSubmitting(false);
        setActiveAction("");
      }
      return;
    }

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setLocalError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setLocalError("Please enter your password.");
      return;
    }

    setSubmitting(true);
    setActiveAction("signin");
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        trimmedEmail,
        password
      );
      const idToken = await credential.user.getIdToken();
      const { data } = await authApi.login(idToken);
      dispatch(setUser(data.user));
    } catch (err) {
      setLocalError(mapAuthError(err, "Sign-in failed. Please try again."));
    } finally {
      setSubmitting(false);
      setActiveAction("");
    }
  }

  async function handleGoogleLogin() {
    setLocalError("");
    setSuccessMsg("");

    if (!ensureFirebaseReady() || !googleProvider) return;

    setSubmitting(true);
    setActiveAction("google");
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      const { data } = await authApi.login(idToken);
      dispatch(setUser(data.user));
    } catch (err) {
      setLocalError(mapAuthError(err, "Google sign-in failed. Please try again."));
    } finally {
      setSubmitting(false);
      setActiveAction("");
    }
  }

  const submitLabel =
    mode === "signup"
      ? activeAction === "signup"
        ? "Creating account..."
        : "Create Account"
      : mode === "reset"
        ? activeAction === "reset"
          ? "Sending reset link..."
          : "Send Reset Link"
        : activeAction === "signin"
          ? "Signing in..."
          : "Sign In";

  return (
    <div className="nebula-bg relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4">
      <NebulaCanvas />
      <button
        type="button"
        onClick={() => dispatch(toggleTheme())}
        aria-label="Toggle theme"
        className="glass-panel fixed top-5 right-5 z-20 flex h-10 w-10 items-center justify-center rounded-xl border text-slate-600 transition hover:border-sky-500/40 hover:text-sky-500 dark:text-slate-300"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />

      <div className="glass-strong relative z-10 w-full max-w-md rounded-3xl border p-7 shadow-2xl shadow-blue-950/20 sm:p-8">
        <div className="mb-3 flex justify-center">
          <NebulaLogo
            size={200}
            showText={true}
            className="h-40 w-40 shrink-0 rounded-[32px] shadow-2xl shadow-violet-950/40 sm:h-52 sm:w-52 sm:rounded-[40px]"
          />
        </div>

        <div className="text-center">
          <h1 className="sr-only">Welcome to Nebula AI</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {mode === "reset"
              ? "Enter your email and we will send you a password reset link."
              : "Your multi-agent workspace for research, coding, documents, images, and grounded Q&A."}
          </p>
        </div>

        {mode !== "reset" ? (
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 dark:border-white/10 dark:bg-slate-900/70">
            <button
              type="button"
              disabled={submitting}
              onClick={() => switchMode("signin")}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                mode === "signin"
                  ? "bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => switchMode("signup")}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                mode === "signup"
                  ? "bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => switchMode("signin")}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 transition hover:text-sky-500 disabled:opacity-60 dark:text-sky-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Sign In</span>
          </button>
        )}

        {mode === "signup" && (
          <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-xs font-medium text-sky-700 dark:text-sky-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Get 100 free AI credits when you join.</span>
          </div>
        )}

        {displayError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#f43f5e]/30 bg-[#f43f5e]/10 px-3.5 py-2.5 text-xs text-[#e11d48] dark:text-[#fda4af]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{displayError}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-700 dark:text-sky-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleEmailSubmit} noValidate className="mt-5 space-y-3.5">
          {mode === "signup" && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                disabled={submitting}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className={INPUT_CLASS}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={INPUT_CLASS}
            />
          </div>

          {mode !== "reset" && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => switchMode("reset")}
                    className="text-xs font-medium text-sky-600 transition hover:text-sky-500 disabled:opacity-60 dark:text-sky-400"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  disabled={submitting}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "Create a password" : "Enter your password"}
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-sky-500 disabled:opacity-60"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {mode === "signup" && (
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  At least 6 characters
                </p>
              )}
            </div>
          )}

          {mode === "signup" && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  disabled={submitting}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className={`${INPUT_CLASS} pr-10 ${
                    confirmMismatch
                      ? "border-[#f43f5e]/60 focus:border-[#f43f5e] focus:ring-[#f43f5e]/20"
                      : ""
                  }`}
                />
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-sky-500 disabled:opacity-60"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {confirmMismatch && (
                <p className="mt-1 text-[11px] text-[#f43f5e]">
                  Passwords do not match
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && activeAction !== "google" && (
              <Loader2 className="h-4 w-4 animate-spin" />
            )}
            <span>{submitLabel}</span>
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
            or continue with
          </span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-white/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={submitting}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-sky-400 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-slate-900/90 dark:text-slate-100 dark:hover:border-sky-500/50"
        >
          {activeAction === "google" ? (
            <Loader2 className="h-5 w-5 animate-spin text-sky-500" />
          ) : (
            <GoogleIcon className="h-5 w-5" />
          )}
          <span>
            {activeAction === "google" ? "Signing in..." : "Continue with Google"}
          </span>
        </button>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-sky-500" />
          <span>Secured with Firebase Auth &amp; HTTP-only sessions</span>
        </div>
      </div>
    </div>
  );
}
