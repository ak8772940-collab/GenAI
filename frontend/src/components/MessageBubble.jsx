import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, RotateCcw, Sparkles, FileText } from 'lucide-react';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="code-block-wrapper">
      <div className="code-block-header">
        <span className="code-block-lang">{language || 'text'}</span>
        <button
          type="button"
          className="code-copy-btn"
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code'}
        >
          {copied ? (
            <>
              <Check size={14} strokeWidth={2} />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={14} strokeWidth={1.75} />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        style={oneDark}
        language={language || 'text'}
        PreTag="div"
        customStyle={{
          margin: 0,
          padding: '14px 16px',
          background: '#0d0d0d',
          fontSize: '0.875rem',
          lineHeight: '1.55',
          borderRadius: 0,
          overflowX: 'auto',
        }}
        codeTagProps={{
          style: {
            fontFamily: 'var(--font-mono)',
            background: 'transparent',
          },
        }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

const markdownComponents = {
  pre({ children }) {
    return <>{children}</>;
  },
  code({ className, children, ...props }) {
    const raw = String(children ?? '').replace(/\n$/, '');
    const match = /language-([\w-]+)/.exec(className || '');
    const isBlock = Boolean(match) || raw.includes('\n');

    if (isBlock) {
      return <CodeBlock language={match?.[1] || 'text'} code={raw} />;
    }

    return (
      <code className="inline-code" {...props}>
        {children}
      </code>
    );
  },
  a({ href, children, ...props }) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  },
  table({ children, ...props }) {
    return (
      <div className="table-scroll">
        <table {...props}>{children}</table>
      </div>
    );
  },
};

export default function MessageBubble({
  message,
  isLastAssistant,
  isGenerating,
  onRegenerate,
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopyMessage() {
    const text = message.content || '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  if (message.role === 'user') {
    const attachments = Array.isArray(message.attachments) ? message.attachments : [];
    return (
      <div className="message-row message-row-user">
        <div className="message-user-container">
          {attachments.length > 0 && (
            <div className="message-attachments">
              {attachments.map((att) =>
                att.kind === 'image' && att.previewUrl ? (
                  <img
                    key={att.id}
                    src={att.previewUrl}
                    alt={att.name}
                    className="message-attachment-img"
                  />
                ) : (
                  <div key={att.id} className="message-attachment-file">
                    <FileText size={15} strokeWidth={1.75} />
                    <span>{att.name}</span>
                  </div>
                )
              )}
            </div>
          )}
          {message.content && (
            <div className="message-user-bubble">{message.content}</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="message-row message-row-assistant">
      <div className="assistant-avatar" aria-hidden="true">
        <Sparkles size={15} strokeWidth={2} />
      </div>
      <div className="message-assistant-body">
        <div className="markdown-content">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={markdownComponents}
          >
            {message.content}
          </ReactMarkdown>
        </div>

        <div className="message-actions">
          <button
            type="button"
            className="message-action-btn"
            onClick={handleCopyMessage}
            title={copied ? 'Copied' : 'Copy response'}
            aria-label={copied ? 'Copied response' : 'Copy response'}
          >
            {copied ? (
              <Check size={15} strokeWidth={2} />
            ) : (
              <Copy size={15} strokeWidth={1.75} />
            )}
          </button>

          {onRegenerate && (
            <button
              type="button"
              className="message-action-btn"
              onClick={onRegenerate}
              disabled={isGenerating}
              title={isLastAssistant ? 'Regenerate response' : 'Regenerate from here'}
              aria-label="Regenerate response"
            >
              <RotateCcw size={15} strokeWidth={1.75} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
