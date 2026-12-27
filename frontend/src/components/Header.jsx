import { useEffect, useRef, useState } from 'react';
import {
  PanelLeftOpen,
  SquarePen,
  ChevronDown,
  Check,
  Sparkles,
} from 'lucide-react';

export default function Header({
  isSidebarOpen,
  onToggleSidebar,
  onNewChat,
  models,
  selectedModel,
  onSelectModel,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const currentModel = models.find((m) => m.id === selectedModel) || models[0];

  useEffect(() => {
    if (!dropdownOpen) return;

    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  return (
    <header className="chat-header">
      <div className="header-left">
        {!isSidebarOpen && (
          <>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleSidebar}
              title="Open sidebar"
              aria-label="Open sidebar"
            >
              <PanelLeftOpen size={18} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onNewChat}
              title="New chat"
              aria-label="New chat"
            >
              <SquarePen size={18} strokeWidth={1.75} />
            </button>
          </>
        )}

        <div className="model-selector" ref={dropdownRef}>
          <button
            type="button"
            className="model-selector-btn"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={dropdownOpen}
          >
            <span className="header-brand-text">GenAI</span>
            <span className="header-model-name">
              {currentModel?.name || selectedModel}
            </span>
            <ChevronDown
              size={15}
              strokeWidth={2}
              className={`model-chevron ${dropdownOpen ? 'model-chevron-open' : ''}`}
              aria-hidden="true"
            />
          </button>

          {dropdownOpen && (
            <div className="model-dropdown" role="listbox" aria-label="Select AI model">
              <div className="model-dropdown-label">Google Gemini Models</div>
              {models.map((model) => {
                const isSelected = model.id === selectedModel;
                return (
                  <button
                    key={model.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`model-option ${isSelected ? 'model-option-selected' : ''}`}
                    onClick={() => {
                      onSelectModel(model.id);
                      setDropdownOpen(false);
                    }}
                  >
                    <div className="model-option-info">
                      <span className="model-option-name">{model.name}</span>
                      <span className="model-option-desc">{model.description}</span>
                    </div>
                    {isSelected && <Check size={16} strokeWidth={2} className="model-check" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="header-right">
        <span className="header-badge" title="Powered by Google Gemini">
          <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
          <span>Gemini</span>
        </span>
      </div>
    </header>
  );
}
