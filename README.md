# GenAI

A ChatGPT-inspired AI chatbot web application built with React (Vite), Node.js, Express, and the Google Gemini API (`@google/genai`).

## Features
- Dark ChatGPT-inspired UI (`#212121` main canvas, `#171717` collapsible sidebar)
- Multiple chat sessions with history persisted in `localStorage`, grouped by date
- Search conversations, switch between chats, delete chats, and clear all history
- Model selector (`gemini-helium`, `gemini-3.8-flash`, `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-flash-latest`)
- Full multi-turn conversation context sent through the Express backend
- Markdown rendering with GFM tables, lists, and syntax-highlighted code blocks with copy buttons
- Copy AI response & Regenerate response actions
- Stop generation button (`AbortController`)
- File attachments (images, PDFs, and text/code files) and Voice input (Web Speech API)
- Settings modal with live backend health check, default model, custom system instructions, and Enter-to-send toggle
- Responsive layout for desktop, tablet, and mobile

## Local Development

### 1. Configure Environment Variables
Copy `.env.example` to `.env` in the project root and add your Google Gemini API key:

```bash
cp .env.example .env
```

```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here
DEFAULT_MODEL=gemini-helium
CLIENT_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies
```bash
npm install
npm --prefix client install
```

### 3. Run Backend and Frontend
In one terminal (backend on `http://localhost:3001`):
```bash
npm run dev
```

In a second terminal (frontend on `http://localhost:5173`):
```bash
npm run dev:client
```

Vite automatically proxies `/api` requests to `http://localhost:3001` during development.

## Deployment

### Backend on Render
1. Push this repository to GitHub.
2. Create a new **Web Service** on Render (or use the included `render.yaml` Blueprint).
3. Configure:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Set environment variables in Render:
   - `GEMINI_API_KEY` — your Google Gemini API key
   - `DEFAULT_MODEL` — `gemini-helium`
   - `CLIENT_ORIGIN` — your deployed Vercel URL (e.g. `https://your-app.vercel.app`)

### Frontend on Vercel
1. Import the repository on Vercel and set the **Root Directory** to `client`.
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
3. Set environment variable in Vercel:
   - `VITE_API_URL` — your deployed Render backend URL (no trailing slash, e.g. `https://genai-backend.onrender.com`)
4. Deploy. `client/vercel.json` handles SPA rewrites automatically.

> **Security Note:** Never expose your Gemini API key in frontend code or `VITE_*` variables. If you previously committed a hardcoded API key in `LLM.js`, rotate it in Google AI Studio and move it into `.env`.
