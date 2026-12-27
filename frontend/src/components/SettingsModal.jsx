import { useCallback, useEffect, useState } from 'react';
import { X, RefreshCw, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchHealth } from '../services/api';

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  models,
  conversationCount,
  onClearAllConversations,
}) {
  const [health, setHealth] = useState({ status: 'idle', configured: null, error: null });
  const [confirmClear, setConfirmClear] = useState(false);

  const checkBackend = useCallback(async () => {
    setHealth({ status: 'loading', configured: null, error: null });
    try {
      const data = await fetchHealth();
      setHealth({
        status: 'connected',
        configured: Boolean(data?.configured),
        error: null,
      });
    } catch (err) {
      setHealth({
        status: 'error',
        configured: false,
        error: err.message || 'Cannot reach backend server.',
      });
    }
  }, []);

  const handleClose = useCallback(() => {
    setConfirmClear(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const timer = window.setTimeout(() => {
      checkBackend();
    }, 0);

    function handleKeyDown(event) {
      if (event.key === 'Escape') handleClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleClose, checkBackend]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose} role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-title" className="modal-title">Settings</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            aria-label="Close settings"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          <section className="settings-section">
            <div className="settings-row">
              <div>
                <div className="settings-label">Backend Status</div>
                <div className="settings-desc">
                  Express API server and Gemini API key configuration
                </div>
              </div>
              <button
                type="button"
                className="settings-secondary-btn"
                onClick={checkBackend}
                disabled={health.status === 'loading'}
              >
                <RefreshCw
                  size={14}
                  strokeWidth={1.75}
                  className={health.status === 'loading' ? 'spin' : ''}
                />
                <span>Check</span>
              </button>
            </div>

            <div className="settings-status-card">
              {health.status === 'loading' && (
                <span className="status-muted">Checking backend connection...</span>
              )}
              {health.status === 'connected' && health.configured && (
                <span className="status-ok">
                  <CheckCircle2 size={15} />
                  Connected — Gemini API key is configured on the server
                </span>
              )}
              {health.status === 'connected' && !health.configured && (
                <span className="status-warn">
                  <AlertCircle size={15} />
                  Server reachable, but GEMINI_API_KEY is not set in backend .env
                </span>
              )}
              {health.status === 'error' && (
                <span className="status-err">
                  <AlertCircle size={15} />
                  {health.error}
                </span>
              )}
            </div>
          </section>

          <section className="settings-section">
            <label htmlFor="default-model-select" className="settings-label">
              Default Model
            </label>
            <div className="settings-desc">Used when starting a new conversation</div>
            <select
              id="default-model-select"
              className="settings-select"
              value={settings.defaultModel}
              onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
            >
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name} ({model.id})
                </option>
              ))}
            </select>
          </section>

          <section className="settings-section">
            <label htmlFor="system-instruction-input" className="settings-label">
              Custom Instructions
            </label>
            <div className="settings-desc">
              Optional system prompt sent with every request
            </div>
            <textarea
              id="system-instruction-input"
              className="settings-textarea"
              rows={3}
              placeholder="e.g., Be concise and prefer practical code examples."
              value={settings.systemInstruction}
              onChange={(e) => onUpdateSettings({ systemInstruction: e.target.value })}
            />
          </section>

          <section className="settings-section settings-row">
            <div>
              <div className="settings-label">Enter to send</div>
              <div className="settings-desc">
                Press Enter to send, Shift + Enter for a new line
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enterToSend}
              className={`toggle-switch ${settings.enterToSend ? 'toggle-on' : ''}`}
              onClick={() => onUpdateSettings({ enterToSend: !settings.enterToSend })}
            >
              <span className="toggle-thumb" />
            </button>
          </section>

          <section className="settings-section settings-danger-zone">
            <div>
              <div className="settings-label">Delete all chats</div>
              <div className="settings-desc">
                {conversationCount === 0
                  ? 'No saved conversations in this browser'
                  : `Permanently remove ${conversationCount} saved conversation${conversationCount === 1 ? '' : 's'}`}
              </div>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                className="settings-danger-btn"
                disabled={conversationCount === 0}
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={14} strokeWidth={1.75} />
                <span>Clear all</span>
              </button>
            ) : (
              <div className="confirm-group">
                <button
                  type="button"
                  className="settings-secondary-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="settings-danger-confirm-btn"
                  onClick={() => {
                    onClearAllConversations();
                    setConfirmClear(false);
                    onClose();
                  }}
                >
                  Confirm
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
