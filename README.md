# Nebula AI — Multi-Agent AI Workspace

A production-style, obsidian-glassmorphic **Multi-Agent AI Platform** built on a strictly free, no-card stack — combining real SSE token streaming, LangGraph orchestration, live web search, sandboxed coding previews, in-memory PDF/PPT generation, Flux image rendering, Docs Nexus RAG, an AI War Room debate arena, visual relay flows, interactive mind maps, conversation forking, and Razorpay Test Mode billing.

![React](https://img.shields.io/badge/React-18-10b981?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-14b8a6?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0d9488?style=flat-square&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-Node_ESM-0f172a?style=flat-square&logo=express&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas_M0-10b981?style=flat-square&logo=mongodb&logoColor=white)
![Upstash Redis](https://img.shields.io/badge/Redis-Upstash_TLS-f43f5e?style=flat-square&logo=redis&logoColor=white)
![Firebase](https://img.shields.io/badge/Auth-Firebase-f59e0b?style=flat-square&logo=firebase&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render_Free-06b6d4?style=flat-square&logo=render&logoColor=white)
![Netlify](https://img.shields.io/badge/Frontend-Netlify-10b981?style=flat-square&logo=netlify&logoColor=white)

---

## Key Capabilities

- **Zero-Latency Hybrid Router & LangGraph Orchestration**: Deterministic fast-path routing skips the Router LLM for greetings and unambiguous intents (`pdf`, `ppt`, `image`, `search`, `coding`, `docs`), falling back to `openai/gpt-oss-20b` only for ambiguous prompts.
- **Real SSE Token Streaming**: `POST /api/agent/stream` streams live tokens for `Chat`, `Search`, and `Docs/RAG` with `requestAnimationFrame` delta batching, `AbortController` Stop control, and compression bypass so tokens never buffer.
- **20-Message Upstash Redis Memory**: Per-conversation Redis history (TTL 24h) hydrated from MongoDB on cold cache, with `convs:<userId>` and `ragDocs:<userId>` micro-caches.
- **Multi-Agent Creative & Engineering Studios**:
  - **Live Web Radar** — Tavily web search with clickable source proof cards and image thumbnails.
  - **Sandbox Forge** — Gemini (`gemini-3.5-flash-lite`) with automatic Groq fallback, populating a resizable multi-file `ArtifactPanel` with Desktop/Tablet/Mobile bezels, version rollback, and bundled HTML download.
  - **PDF Foundry** — In-memory `pdfkit` A4 executive reports (4 themes, KPI row, callouts, page footers) streamed to Cloudinary `nebula-ai/pdfs`.
  - **Slide Studio** — In-memory `pptxgenjs` 16:9 widescreen decks (4 themes, varied layouts, speaker notes) with interactive client carousel and inline base64 fallback.
  - **Flux Vision** — Cloudflare Workers AI (`FormData` for `flux-2`, automatic JSON fallback to `flux-1-schnell`) with zoom/pan Lightbox and inline fallback.
  - **Docs Nexus RAG** — `multer` memoryStorage upload (`.pdf`, `.txt`, `.md`), ESM-safe `pdf-parse`, chunking + optional background Gemini embeddings, Atlas `$vectorSearch` with keyword fallback, and cited passage proof cards.
- **Live Studio & Neural Playground**:
  - **AI War Room** — Sequential 3-persona SSE debate arena (`Founder`, `Code`, `Strategy`) + Judge consensus arc gauge.
  - **Nebula Flows** — 3 one-click sequential relay pipelines with animated SVG bezier execution graph, optional step toggles, and handoffs to PPT / Sandbox / Mind Map / Flashcards.
  - **Neural Mind Map** — Pure SVG interactive pan/zoom/draggable concept graph with `Ask Nebula →` node popovers and Canvas2D PNG export.
  - **Conversation Multiverse** — Fork any message into a parallel timeline branch and switch via the header Branch Switcher.
  - **Voice Cockpit & Focus Audio** — Live Canvas2D `AnalyserNode` mic waveform (`EN-US` / `EN-IN` / `TA-IN`), `speechSynthesis` Read Aloud, and zero-asset Web Audio ambient soundscape (*Rain* / *Obsidian Drone*).
  - **3D Flip Flashcards & Branded Share Cards** — Pure CSS 3D study cards and `1200×675` Canvas2D PNG snapshots.
- **Razorpay Test Mode Billing & Gamification**: Server-side INR order pricing, `crypto.timingSafeEqual` HMAC-SHA256 verification, replay protection, receipt history, XP/Level HUD, achievements, confetti bursts, `Ctrl+K` Command Palette, `?` Shortcuts, Settings drawer, Obsidian/Daylight themes, and ErrorBoundary.

---

## Architecture

```mermaid
flowchart LR
  User["Browser (React + Vite + Redux)"] -->|HTTPS + Cookie| Netlify["Netlify CDN (client/dist)"]
  User -->|REST + SSE Streaming| API["Render Free API (Express ESM)"]
  API --> Redis["Upstash Redis (Sessions, Memory, Cache)"]
  API --> Mongo["MongoDB Atlas M0 (Users, Chats, Chunks, Payments)"]
  API --> Auth["Firebase Admin SDK (verifyIdToken)"]
  API --> AI["Groq / Gemini / Tavily / Cloudflare Flux"]
  API --> Cloud["Cloudinary (nebula-ai/)"]
```

---

## Local Setup

1. **Clone & install**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
2. **Configure environment files** (never commit real `.env` or `serviceAccountKey.json`!)
   - Copy `server/.env.example` → `server/.env` and fill in your free-tier keys.
   - Copy `client/.env.example` → `client/.env` and fill in public `VITE_*` Firebase / server URL / Razorpay Test Key ID values.
   - Place `server/serviceAccountKey.json` locally (or provide single-line `FIREBASE_SERVICE_ACCOUNT_JSON`).
3. **Run development servers**
   ```bash
   # Terminal 1
   cd server && npm run dev

   # Terminal 2
   cd client && npm run dev
   ```
4. **Verify health**: open `http://localhost:8000/api/health` (returns strictly boolean integration flags).

---

## Deployment Blueprint

- **Backend (Render)**: Deploy directly via [`render.yaml`](render.yaml) (`Root Directory: server`, `Start Command: npm start`, `Health Check: /api/health`). Populate all `sync: false` env vars in Render Dashboard (`NODE_ENV=production`, `FRONTEND_URL=https://your-site.netlify.app`).
- **Frontend (Netlify)**: Deploy directly via [`netlify.toml`](netlify.toml) (`Base: client`, `Build: npm run build`, `Publish: dist`). Set public `VITE_*` variables in Netlify and add your Netlify domain to **Firebase Authorized Domains**.

---

## Security & Free-Tier Performance Notes

- **Secret Hygiene**: Zero server secrets exist in `client/src/`. `.env`, `client/.env`, `server/.env`, and `server/serviceAccountKey.json` are excluded in `.gitignore`.
- **Hardening**: `x-powered-by` disabled, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, rate limiting, HTTP-only `sameSite`/`secure` session cookies, and graceful `SIGTERM`/`SIGINT` shutdown.
- **Speed & Free-Tier Resilience**: Route-level `React.lazy()` code splitting, `PrismLight` syntax chunking, non-SSE gzip compression, singleton LLM/DB/Redis pools, `Server-Timing` headers, Render cold-start wake-up banner, and `maxRetries: 0` explicit timeouts to stay comfortably inside Groq RPM/TPM limits.

---

Built as a full-stack AI engineering showcase using 100% free-tier infrastructure.
