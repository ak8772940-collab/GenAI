import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env explicitly (works whether started from root or backend/)
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const DEFAULT_MODEL = process.env.DEFAULT_MODEL || 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS) || 30000;

const AVAILABLE_MODELS = [
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    description: 'Fast, reliable responses for everyday tasks',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    description: 'Ultra-fast lightweight responses',
  },
];

const ALLOWED_MODEL_IDS = new Set(AVAILABLE_MODELS.map((m) => m.id));

function getApiKey() {
  return (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
}

function getAllowedOrigins() {
  const envOrigins = (process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return new Set([
    ...envOrigins,
    `http://localhost:${PORT}`,
    `http://127.0.0.1:${PORT}`,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]);
}

const allowedOrigins = getAllowedOrigins();

app.use(
  '/api',
  cors((req, callback) => {
    const origin = req.header('Origin');
    // Allow requests with no Origin header (e.g., curl, health checks)
    if (!origin) return callback(null, { origin: true });
    const normalized = origin.replace(/\/+$/, '');
    const requestHost = req.get('host');
    const isSameOrigin =
      requestHost &&
      (normalized === `http://${requestHost}` || normalized === `https://${requestHost}`);

    if (isSameOrigin || allowedOrigins.has(normalized) || envAllowsPreview(normalized)) {
      return callback(null, {
        origin: true,
        methods: ['GET', 'POST', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    }
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  })
);

function envAllowsPreview(origin) {
  const raw = process.env.CLIENT_ORIGIN || '';
  if (raw.trim() === '*') return true;
  if (raw.includes('*.vercel.app') && origin.endsWith('.vercel.app')) return true;
  return false;
}

app.use(express.json({ limit: '15mb' }));

function buildInteractionSteps(messages) {
  const steps = [];

  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') continue;

    if (msg.role === 'assistant' || msg.role === 'model') {
      const text = typeof msg.content === 'string' ? msg.content.trim() : '';
      if (!text) continue;
      steps.push({
        type: 'model_output',
        content: [{ type: 'text', text }],
      });
      continue;
    }

    if (msg.role === 'user') {
      const content = [];
      const text = typeof msg.content === 'string' ? msg.content : '';
      const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];

      for (const att of attachments) {
        if (!att || typeof att !== 'object') continue;
        const mimeType = typeof att.mimeType === 'string' ? att.mimeType : '';

        if (att.data && mimeType.startsWith('image/')) {
          content.push({
            type: 'image',
            mime_type: mimeType,
            data: att.data,
          });
        } else if (att.data && mimeType === 'application/pdf') {
          content.push({
            type: 'document',
            mime_type: mimeType,
            data: att.data,
          });
        } else if (typeof att.textContent === 'string' && att.textContent.length > 0) {
          const safeName = att.name || 'attachment.txt';
          content.push({
            type: 'text',
            text: `Attached file (${safeName}):\n\`\`\`\n${att.textContent}\n\`\`\``,
          });
        }
      }

      if (text.trim()) {
        content.push({ type: 'text', text });
      }

      if (content.length > 0) {
        steps.push({
          type: 'user_input',
          content,
        });
      }
    }
  }

  return steps;
}

function extractReplyText(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text;
  }

  if (Array.isArray(interaction.steps)) {
    const parts = [];
    for (const step of interaction.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'text' && typeof item.text === 'string') {
            parts.push(item.text);
          }
        }
      }
    }
    if (parts.length > 0) return parts.join('\n').trim();
  }

  if (Array.isArray(interaction.outputs)) {
    const parts = [];
    for (const out of interaction.outputs) {
      if (out?.type === 'text' && typeof out.text === 'string') {
        parts.push(out.text);
      }
    }
    if (parts.length > 0) return parts.join('\n').trim();
  }

  return '';
}

function mapGeminiError(error) {
  const status = Number(error?.status || error?.statusCode || error?.code);
  const rawMessage = error?.message || 'An unexpected error occurred while contacting Gemini.';
  const lower = rawMessage.toLowerCase();

  if (status === 401 || status === 403 || lower.includes('api key') || lower.includes('unauthenticated') || lower.includes('permission')) {
    return {
      status: 401,
      error: 'Invalid or unauthorized Gemini API key. Check GEMINI_API_KEY in your server environment variables.',
    };
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      error: 'Rate limit or quota exceeded for the Gemini API. Please wait a moment and try again.',
    };
  }

  if (status === 404 || (lower.includes('model') && lower.includes('not found'))) {
    return {
      status: 404,
      error: 'The selected Gemini model is not available for your API key. Try selecting another model.',
    };
  }

  if (status === 400 || lower.includes('invalid argument')) {
    return {
      status: 400,
      error: `Invalid request sent to Gemini: ${rawMessage}`,
    };
  }

  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('econnreset') || lower.includes('etimedout')) {
    return {
      status: 503,
      error: 'Unable to reach Google Gemini API. Please check your network connection and try again.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    error: rawMessage,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    configured: Boolean(getApiKey()),
    defaultModel: DEFAULT_MODEL,
    models: AVAILABLE_MODELS,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/models', (_req, res) => {
  res.json({
    defaultModel: DEFAULT_MODEL,
    models: AVAILABLE_MODELS,
  });
});

app.post('/api/chat', async (req, res) => {
  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env file (or Render environment variables) and restart the backend.',
    });
  }

  const { messages, model, systemInstruction } = req.body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'A non-empty messages array is required.' });
  }

  const selectedModel = typeof model === 'string' && ALLOWED_MODEL_IDS.has(model)
    ? model
    : DEFAULT_MODEL;

  const steps = buildInteractionSteps(messages);
  if (steps.length === 0) {
    return res.status(400).json({ error: 'Please enter a message or attach a valid file.' });
  }

  const trimmedSystem = typeof systemInstruction === 'string' ? systemInstruction.trim() : '';

  try {
    const ai = new GoogleGenAI({ apiKey });

    const payload = {
      model: selectedModel,
      input: steps,
      store: false,
    };

    if (trimmedSystem) {
      payload.system_instruction = trimmedSystem;
    }

    let timeoutId;
    const timeoutPromise = new Promise((_, reject) => {
      timeoutId = setTimeout(() => {
        const err = new Error('The AI model took too long to respond. Please try again.');
        err.status = 504;
        reject(err);
      }, REQUEST_TIMEOUT_MS);
    });

    const interaction = await Promise.race([
      ai.interactions.create(payload),
      timeoutPromise,
    ]).finally(() => clearTimeout(timeoutId));
    const reply = extractReplyText(interaction);

    if (!reply) {
      return res.status(502).json({
        error: 'Gemini did not return a text response. Please try again or rephrase your prompt.',
      });
    }

    return res.json({
      reply,
      model: selectedModel,
      interactionId: interaction?.id || null,
      usage: interaction?.usage || null,
    });
  } catch (error) {
    console.error('[GenAI /api/chat error]', error?.message || error);
    const mapped = mapGeminiError(error);
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// Serve built frontend when present locally or on Render (Vercel CDN serves frontend/dist directly)
const clientDistPath = path.join(__dirname, '..', 'frontend', 'dist');
if (!process.env.VERCEL && fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      name: 'GenAI API Server',
      status: 'running',
      endpoints: ['/api/health', '/api/models', '/api/chat'],
    });
  });
}

// Express error handler (CORS, malformed JSON, payload too large, etc.)
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request payload is too large. Please attach smaller files (under 10 MB total).',
    });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (err?.message?.includes('CORS')) {
    return res.status(403).json({ error: err.message });
  }
  console.error('[GenAI server error]', err?.message || err);
  return res.status(500).json({ error: 'Internal server error.' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    const configured = Boolean(getApiKey());
    console.log(`GenAI backend running on http://localhost:${PORT}`);
    console.log(`Default model: ${DEFAULT_MODEL}`);
    console.log(`GEMINI_API_KEY configured: ${configured ? 'yes' : 'no (set it in .env)'}`);
  });
}

export default app;
