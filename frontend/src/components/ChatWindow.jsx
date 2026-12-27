import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, AlertCircle, RotateCcw, Sparkles, X } from 'lucide-react';
import SuggestedPrompts from './SuggestedPrompts';
import MessageBubble from './MessageBubble';

export default function ChatWindow({
  messages,
  isGenerating,
  error,
  onDismissError,
  onRetry,
  onSelectPrompt,
  onRegenerateMessage,
}) {
  const scrollContainerRef = useRef(null);
  const bottomAnchorRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const isNearBottom = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, []);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' });
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    if (isNearBottom() || isGenerating) {
      scrollToBottom('smooth');
    }
  }, [messages, isGenerating, isNearBottom, scrollToBottom]);

  function handleScroll() {
    setShowScrollButton(!isNearBottom());
  }

  let lastAssistantIndex = -1;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'assistant') {
      lastAssistantIndex = i;
      break;
    }
  }

  const isEmpty = messages.length === 0 && !isGenerating && !error;

  return (
    <div className="chat-window-wrapper">
      <div
        className="chat-window"
        ref={scrollContainerRef}
        onScroll={handleScroll}
      >
        {isEmpty ? (
          <SuggestedPrompts onSelectPrompt={onSelectPrompt} />
        ) : (
          <div className="messages-container">
            {messages.map((message, index) => (
              <MessageBubble
                key={message.id || index}
                message={message}
                isLastAssistant={index === lastAssistantIndex}
                isGenerating={isGenerating}
                onRegenerate={
                  message.role === 'assistant'
                    ? () => onRegenerateMessage(index)
                    : undefined
                }
              />
            ))}

            {isGenerating && (
              <div className="message-row message-row-assistant" aria-live="polite">
                <div className="assistant-avatar" aria-hidden="true">
                  <Sparkles size={15} strokeWidth={2} />
                </div>
                <div className="loading-indicator">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            )}

            {error && (
              <div className="error-banner" role="alert">
                <AlertCircle size={17} strokeWidth={1.75} className="error-banner-icon" />
                <div className="error-banner-content">
                  <p className="error-banner-text">{error}</p>
                </div>
                <div className="error-banner-actions">
                  {onRetry && (
                    <button
                      type="button"
                      className="error-retry-btn"
                      onClick={onRetry}
                      disabled={isGenerating}
                    >
                      <RotateCcw size={13} strokeWidth={2} />
                      <span>Retry</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="error-dismiss-btn"
                    onClick={onDismissError}
                    aria-label="Dismiss error"
                  >
                    <X size={15} strokeWidth={2} />
                  </button>
                </div>
              </div>
            )}

            <div ref={bottomAnchorRef} className="scroll-anchor" />
          </div>
        )}
      </div>

      {showScrollButton && messages.length > 0 && (
        <button
          type="button"
          className="scroll-bottom-btn"
          onClick={() => scrollToBottom('smooth')}
          aria-label="Scroll to bottom"
          title="Scroll to bottom"
        >
          <ArrowDown size={16} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}
