import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Paperclip,
  Mic,
  MicOff,
  Square,
  X,
  FileText,
} from 'lucide-react';
import { createId } from '../utils/storage';

const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB per file
const MAX_ATTACHMENTS = 5;

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'csv', 'json', 'js', 'jsx', 'ts', 'tsx', 'py', 'java',
  'c', 'cpp', 'h', 'css', 'html', 'xml', 'yml', 'yaml', 'sql', 'sh', 'env',
]);

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

export default function ChatInput({
  onSendMessage,
  isGenerating,
  onStopGeneration,
  enterToSend = true,
}) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [composerNotice, setComposerNotice] = useState('');
  const [isListening, setIsListening] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
    };
  }, []);

  function showNotice(message) {
    setComposerNotice(message);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setComposerNotice(''), 4000);
  }

  async function handleFileChange(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      showNotice(`You can attach up to ${MAX_ATTACHMENTS} files per message.`);
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    const processed = [];

    for (const file of toProcess) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        showNotice(`${file.name} exceeds the 8 MB limit.`);
        continue;
      }

      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const isImage = file.type.startsWith('image/');
      const isPdf = file.type === 'application/pdf' || ext === 'pdf';
      const isText = file.type.startsWith('text/') || TEXT_EXTENSIONS.has(ext);

      try {
        if (isImage) {
          const dataUrl = await readAsDataURL(file);
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          processed.push({
            id: createId(),
            name: file.name,
            mimeType: file.type || 'image/png',
            size: file.size,
            kind: 'image',
            data: base64,
            previewUrl: dataUrl,
          });
        } else if (isPdf) {
          const dataUrl = await readAsDataURL(file);
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          processed.push({
            id: createId(),
            name: file.name,
            mimeType: 'application/pdf',
            size: file.size,
            kind: 'document',
            data: base64,
          });
        } else if (isText) {
          const textContent = await readAsText(file);
          processed.push({
            id: createId(),
            name: file.name,
            mimeType: file.type || 'text/plain',
            size: file.size,
            kind: 'text',
            textContent: textContent.slice(0, 100000),
          });
        } else {
          showNotice(`Unsupported file type: ${file.name}`);
        }
      } catch (err) {
        showNotice(err.message || `Could not read ${file.name}`);
      }
    }

    if (processed.length > 0) {
      setAttachments((prev) => [...prev, ...processed]);
    }
  }

  function removeAttachment(id) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }

  function toggleVoiceInput() {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showNotice('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;

      let baseText = text.trim();
      if (baseText) baseText += ' ';

      recognition.onstart = () => setIsListening(true);

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0].transcript;
        }
        setText(`${baseText}${transcript}`);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error !== 'aborted' && event.error !== 'no-speech') {
          showNotice(`Voice input error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        textareaRef.current?.focus();
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      showNotice('Could not start voice input. Check microphone permissions.');
    }
  }

  function submit() {
    if (isGenerating) return;
    if (!text.trim() && attachments.length === 0) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    onSendMessage(text.trim(), attachments);
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey && enterToSend) {
      if (event.nativeEvent?.isComposing) return;
      event.preventDefault();
      submit();
    }
  }

  const canSend = Boolean(text.trim() || attachments.length > 0);

  return (
    <div className="composer-wrapper">
      <div className="composer-inner">
        {composerNotice && (
          <div className="composer-notice" role="status">
            <span>{composerNotice}</span>
            <button
              type="button"
              onClick={() => setComposerNotice('')}
              aria-label="Dismiss notice"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <div className="composer-box">
          {attachments.length > 0 && (
            <div className="composer-attachments">
              {attachments.map((att) => (
                <div key={att.id} className="attachment-chip">
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="attachment-thumb"
                    />
                  ) : (
                    <FileText size={16} strokeWidth={1.75} className="attachment-file-icon" />
                  )}
                  <div className="attachment-meta">
                    <span className="attachment-name" title={att.name}>
                      {att.name}
                    </span>
                    <span className="attachment-size">{formatFileSize(att.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="attachment-remove"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`Remove ${att.name}`}
                  >
                    <X size={12} strokeWidth={2.5} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            ref={textareaRef}
            className="composer-textarea"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask anything"
            aria-label="Message input"
          />

          <div className="composer-toolbar">
            <div className="composer-toolbar-left">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.css,.html,.xml,.yml,.yaml,.sql,.sh"
                onChange={handleFileChange}
                className="sr-only"
                tabIndex={-1}
              />
              <button
                type="button"
                className="composer-icon-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Attach file"
                aria-label="Attach file"
              >
                <Paperclip size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="composer-toolbar-right">
              <button
                type="button"
                className={`composer-icon-btn ${isListening ? 'composer-mic-active' : ''}`}
                onClick={toggleVoiceInput}
                title={isListening ? 'Stop voice input' : 'Voice input'}
                aria-label={isListening ? 'Stop voice input' : 'Voice input'}
              >
                {isListening ? (
                  <MicOff size={18} strokeWidth={1.75} />
                ) : (
                  <Mic size={18} strokeWidth={1.75} />
                )}
              </button>

              {isGenerating ? (
                <button
                  type="button"
                  className="composer-send-btn composer-stop-btn"
                  onClick={onStopGeneration}
                  title="Stop generating"
                  aria-label="Stop generating"
                >
                  <Square size={14} fill="currentColor" strokeWidth={0} />
                </button>
              ) : (
                <button
                  type="button"
                  className="composer-send-btn"
                  onClick={submit}
                  disabled={!canSend}
                  title="Send message"
                  aria-label="Send message"
                >
                  <ArrowUp size={18} strokeWidth={2.25} />
                </button>
              )}
            </div>
          </div>
        </div>

        <p className="composer-disclaimer">
          GenAI can make mistakes. Check important info.
        </p>
      </div>
    </div>
  );
}
