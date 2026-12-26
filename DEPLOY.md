# Nebula AI — Free-Tier Deployment Guide (Render + Netlify)

This guide deploys **Nebula AI** using a 100% free, no-card stack: **Render Free Web Service** (Express backend) + **Netlify** (Vite React frontend) + **MongoDB Atlas M0** + **Upstash Redis** + **Firebase Auth** + **Cloudinary**.

---

## 1. Pre-Flight Checklist

1. **MongoDB Atlas M0**
   - Network Access → allow `0.0.0.0/0` (Render uses dynamic outbound IPs).
   - Copy your connection string (`MONGODB_URI`). The backend automatically uses database `nebula-ai` if no database name is present in the URI.
   - *(Optional for Vector Search)*: Create an Atlas Search Index named `vector_index` on `documentchunks` (`embedding` vector + `userId` filter). Without it, Nebula AI smoothly falls back to fast keyword/phrase scoring.
2. **Upstash Redis**
   - Copy the TLS connection URL (`rediss://...`) as `REDIS_URL`.
3. **Firebase Authentication**
   - Enable **Google** and **Email/Password** in Firebase Console → Authentication → Sign-in method.
   - Under **Authorized Domains**, add your Netlify domain (e.g. `your-app.netlify.app`).
   - Convert `server/serviceAccountKey.json` to a single-line JSON string for `FIREBASE_SERVICE_ACCOUNT_JSON`.
4. **Razorpay Test Mode**
   - Use **Test Mode** API keys (`rzp_test_...`). Never paste `RAZORPAY_KEY_SECRET` into `client/.env` or Netlify.

---

## 2. Deploy Backend on Render (`/server`)

Create a new **Web Service** on Render pointing to your repository:

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Environment | `Node` |
| Build Command | `npm install` |
| Start Command | `node src/index.js` |
| Instance Type | `Free` |

Add these **Environment Variables** on Render (values from your local `.env`, never committed to Git):

```env
PORT=8000
NODE_ENV=production
FRONTEND_URL=https://your-app.netlify.app,http://localhost:5173
MONGODB_URI=
REDIS_URL=
FIREBASE_SERVICE_ACCOUNT_JSON=<single-line JSON>
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
TAVILY_API_KEY=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_IMAGE_MODEL=@cf/black-forest-labs/flux-2-klein-4b
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=
```

Note: `server/src/index.js` sets `app.set("trust proxy", 1)`, supports comma-separated origins in `FRONTEND_URL` with `credentials: true`, and sets `secure: true`, `sameSite: "none"` on the `session` cookie when `NODE_ENV=production`.

---

## 3. Deploy Frontend on Netlify (`/client`)

Create a new site on Netlify pointing to your repository:

| Setting | Value |
| --- | --- |
| Base directory | `client` |
| Build command | `npm run build` |
| Publish directory | `client/dist` |

Verify `client/public/_redirects` exists with:
```text
/* /index.html 200
```

Add these **Environment Variables** on Netlify:

```env
VITE_SERVER_URL=https://your-render-service.onrender.com
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_RAZORPAY_KEY_ID=rzp_test_...
```

---

## 4. 5-Point Live Smoke Test

1. **Health Check**: Open `https://your-render-service.onrender.com/api/health` → confirm HTTP `200` and boolean flags (zero secrets printed).
2. **Auth & Session**: Open your Netlify URL, sign in via Email/Password or Google, refresh the page → confirm session persists via HTTP-only cookie + Redis.
3. **Real SSE Streaming**: Send a prompt with `Chat` or `Auto` → confirm tokens stream smoothly, credits decrement by `1 cr`, and conversation persists after reload.
4. **Docs Nexus RAG**: Upload a `.pdf`, `.txt`, or `.md` file → confirm chunking toast, open **Docs Nexus** in the Sidebar, ask a question, and verify cited passage proof cards appear.
5. **Razorpay Test Checkout**: Open **Billing & Credits**, trigger `Starter (₹199)` in Test Mode, complete the test payment, and verify confetti, credit increment, and receipt entry in **Usage & Receipts**.
