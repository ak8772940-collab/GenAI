const CONVERSATIONS_KEY = 'genai_conversations_v1';
const SETTINGS_KEY = 'genai_settings_v2';

export const DEFAULT_SETTINGS = {
  defaultModel: 'gemini-3.5-flash-lite',
  systemInstruction: '',
  enterToSend: true,
};

const VALID_MODEL_IDS = new Set([
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
]);

export function loadConversations() {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((conv) => ({
      ...conv,
      model: VALID_MODEL_IDS.has(conv?.model)
        ? conv.model
        : DEFAULT_SETTINGS.defaultModel,
    }));
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch {
    // Strip large binary attachment payloads if localStorage quota is exceeded
    try {
      const compact = conversations.map((conv) => ({
        ...conv,
        messages: (conv.messages || []).map((msg) => ({
          ...msg,
          attachments: msg.attachments?.map((att) => ({
            id: att.id,
            name: att.name,
            mimeType: att.mimeType,
            size: att.size,
            kind: att.kind,
          })),
        })),
      }));
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failures silently
    }
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures silently
  }
}

export function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateTitle(text, attachments = []) {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (cleaned) {
    return cleaned.length > 42 ? `${cleaned.slice(0, 42).trim()}…` : cleaned;
  }
  if (attachments.length > 0) {
    return attachments[0].name.slice(0, 42);
  }
  return 'New Chat';
}

export function groupConversationsByDate(conversations) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  const startOfYesterday = startOfToday - oneDay;
  const startOf7Days = startOfToday - 7 * oneDay;

  const groups = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Previous 7 days', items: [] },
    { label: 'Older', items: [] },
  ];

  const sorted = [...conversations].sort(
    (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
  );

  for (const conv of sorted) {
    const timestamp = conv.updatedAt || conv.createdAt || 0;
    if (timestamp >= startOfToday) {
      groups[0].items.push(conv);
    } else if (timestamp >= startOfYesterday) {
      groups[1].items.push(conv);
    } else if (timestamp >= startOf7Days) {
      groups[2].items.push(conv);
    } else {
      groups[3].items.push(conv);
    }
  }

  return groups.filter((group) => group.items.length > 0);
}
