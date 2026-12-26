# 🌌 Nebula AI

**One workspace. Many AI agents.** Ask a question, and Nebula picks the right agent to chat, search, code, design or present.

Built entirely on free, no-card services.

![React](https://img.shields.io/badge/React-18-10b981?style=flat-square&logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-Node-0f172a?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-10b981?style=flat-square&logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-Upstash-f43f5e?style=flat-square&logo=redis&logoColor=white)

## ✨ What can it do?

| You want to... | Nebula gives you |
|---|---|
| 💬 Chat | Live streaming replies that remember your last 20 messages |
| 🔎 Search the web | Answers with clickable sources (Tavily) |
| 💻 Build a UI | Code with a live desktop, tablet and mobile preview |
| 📄 Make a report | A designed PDF |
| 📊 Present an idea | A PowerPoint deck with speaker notes |
| 🎨 Create an image | Flux image generation |
| 📚 Ask your documents | Upload PDF, TXT or MD and get cited answers |

## 🚀 Fun stuff to try

- ⚔️ **AI War Room:** three AI personas debate, and a judge gives the verdict.
- 🧠 **Mind Map:** turn ideas into a draggable concept graph.
- 🔀 **Multiverse:** branch any message into a new timeline.
- 🔗 **Nebula Flows:** chain agents together in one click.
- 🎙️ **Voice mode:** speak in English or Tamil, and hear replies read aloud.
- 🃏 **Flashcards:** flip through 3D study cards.
- 🏆 **XP and achievements:** level up as you use it.

Also included: Razorpay **test mode** billing, `Ctrl+K` command palette, and dark/light themes.

## 🛠️ How it works

```mermaid
flowchart LR
  You --> React[React app on Netlify]
  React --> API[Express + LangGraph on Render]
  API --> AI[Groq, Gemini, Tavily, Cloudflare]
  API --> Data[MongoDB, Redis, Cloudinary]
  API --> Auth[Firebase Auth]
```

## ⚡ Run it locally

```bash
# 1. Install
cd server && npm install
cd ../client && npm install
```

2. Copy `.env.example` to `.env` in both `server` and `client`, then add your keys.
3. Add your Firebase `serviceAccountKey.json` inside `server` (or set `FIREBASE_SERVICE_ACCOUNT_JSON`).

```bash
# 4. Start (two terminals)
cd server && npm run dev
cd client && npm run dev
```

Check the backend at `http://localhost:8000/api/health`.

## 🌍 Deploy

- **Backend (Render):** uses `render.yaml`. Set `NODE_ENV=production`, `FRONTEND_URL` and your other keys.
- **Frontend (Netlify):** uses `netlify.toml`. Set the `VITE_*` variables, then add your Netlify domain to Firebase **Authorized Domains**.

## 🔒 Security

Server secrets stay on the server, `.env` files are git-ignored, requests are rate-limited, and session cookies are HTTP-only.

⚠️ Never commit `.env` or `serviceAccountKey.json`.
