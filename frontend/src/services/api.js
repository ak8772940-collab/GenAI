const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const DEFAULT_MODELS = [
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

async function parseErrorResponse(response) {
  try {
    const data = await response.json();
    if (data?.error) return data.error;
    if (data?.message) return data.message;
  } catch {
    // Ignore JSON parse errors and fall back to status text
  }
  return `Request failed (${response.status}${response.statusText ? `: ${response.statusText}` : ''})`;
}

export async function fetchHealth() {
  const response = await fetch(`${API_BASE_URL}/api/health`);
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return response.json();
}

export async function fetchModels() {
  const response = await fetch(`${API_BASE_URL}/api/models`);
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return response.json();
}

export async function sendChatRequest({ messages, model, systemInstruction, signal }) {
  const response = await fetch(`${API_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages,
      model,
      systemInstruction: systemInstruction?.trim() || undefined,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  const data = await response.json();
  if (!data?.reply) {
    throw new Error('The server returned an empty response.');
  }
  return data;
}
