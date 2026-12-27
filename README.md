# GenAI

A ChatGPT-inspired AI chatbot web application built with React (Vite), Node.js, Express, and the Google Gemini API (`@google/genai`).

## Folder Structure

```text
GenAI/
├── frontend/               # React (Vite) frontend
│   ├── public/
│   ├── src/
│   │   ├── components/     # Sidebar, Header, ChatWindow, MessageBubble, ChatInput, SuggestedPrompts, SettingsModal
│   │   ├── services/       # Backend API client
│   │   └── utils/          # localStorage helpers
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/                # Node.js + Express + Gemini API backend
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── api/
│   └── index.js            # Vercel serverless entrypoint exporting Express app
├── vercel.json             # Full-stack single-URL Vercel deployment config
├── render.yaml             # Backend-only Render deployment blueprint
└── package.json            # Root helper scripts
```

## Features
- Dark ChatGPT-inspired UI (`#212121` main canvas, `#171717` collapsible sidebar)
- Multiple chat sessions with history persisted in `localStorage`, grouped by date
- Search conversations, switch between chats, delete chats, and clear all history
- Model selector (`gemini-3.5-flash-lite` default, `gemini-3.1-flash-lite`)
- Full multi-turn conversation context sent through the Express backend with 30s timeout protection
- Markdown rendering with GFM tables, lists, and syntax-highlighted code blocks with copy buttons
- Copy AI response & Regenerate response actions
- Stop generation button (`AbortController`)
- File attachments (images, PDFs, and text/code files) and Voice input (Web Speech API)
- Settings modal with live backend health check, default model, custom system instructions, and Enter-to-send toggle
- Responsive layout for desktop, tablet, and mobile

## Local Development

### 1. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and add your Google Gemini API key:

```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here
DEFAULT_MODEL=gemini-3.5-flash-lite
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Run Backend & Frontend
Terminal 1 (backend on `http://localhost:3001`):
```bash
npm run dev:backend
```

Terminal 2 (frontend on `http://localhost:5173`):
```bash
npm run dev:frontend
```

Vite automatically proxies `/api` requests to `http://localhost:3001` during development.

To run the production build from a single local server (`http://localhost:3001`):
```bash
npm run build
npm start
```

## Deployment

### Option A: Single-URL Full-Stack on Vercel (Recommended)
1. Import `ak8772940-collab/GenAI` on [vercel.com/new](https://vercel.com/new).
2. Keep **Root Directory** as `./` and set **Application Preset** to **`Other`**.
3. Add Environment Variables:
   - `GEMINI_API_KEY` — your Google Gemini API key
   - `DEFAULT_MODEL` — `gemini-3.5-flash-lite`
4. Click **Deploy**. Root `vercel.json` builds `frontend/dist` and routes `/api/*` to `api/index.js`.

### Option B: Separate Backend on Render + Frontend on Vercel
- **Render (Backend):** Set Root Directory to `backend` (or use `render.yaml`), `npm install` / `npm start`, env vars `GEMINI_API_KEY`, `DEFAULT_MODEL`, `CLIENT_ORIGIN`.
- **Vercel (Frontend):** Set Root Directory to `frontend`, Vite preset, env var `VITE_API_URL` pointing to your Render backend URL.
