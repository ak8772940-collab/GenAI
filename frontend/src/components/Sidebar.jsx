import { useMemo, useState } from 'react';
import {
  PanelLeftClose,
  Plus,
  Search,
  MessageSquare,
  Trash2,
  Settings,
  X,
  Sparkles,
} from 'lucide-react';
import { groupConversationsByDate } from '../utils/storage';

export default function Sidebar({
  conversations,
  activeConversationId,
  isOpen,
  isMobile,
  onToggleSidebar,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onOpenSettings,
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((conv) => {
      if (conv.title?.toLowerCase().includes(query)) return true;
      return (conv.messages || []).some((msg) =>
        typeof msg.content === 'string' && msg.content.toLowerCase().includes(query)
      );
    });
  }, [conversations, searchQuery]);

  const grouped = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations]
  );

  function handleSelect(id) {
    onSelectConversation(id);
    if (isMobile) onToggleSidebar();
  }

  function handleNewChat() {
    onNewChat();
    if (isMobile) onToggleSidebar();
  }

  function handleDelete(event, id) {
    event.stopPropagation();
    onDeleteConversation(id);
  }

  return (
    <>
      {isMobile && isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onToggleSidebar}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'} ${isMobile ? 'sidebar-mobile' : ''}`}
        aria-label="Chat history sidebar"
        aria-hidden={!isOpen}
      >
        <div className="sidebar-inner">
          <div className="sidebar-top">
            <button
              type="button"
              className="sidebar-brand"
              onClick={handleNewChat}
              title="GenAI — New Chat"
            >
              <span className="brand-mark" aria-hidden="true">
                <Sparkles size={16} strokeWidth={2} />
              </span>
              <span className="brand-name">GenAI</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onToggleSidebar}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="sidebar-actions">
            <button
              type="button"
              className="sidebar-new-chat-btn"
              onClick={handleNewChat}
            >
              <Plus size={16} strokeWidth={2} />
              <span>New chat</span>
            </button>

            <div className="sidebar-search">
              <Search size={15} strokeWidth={1.75} className="sidebar-search-icon" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats"
                aria-label="Search chats"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="sidebar-search-clear"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                  aria-label="Clear search"
                >
                  <X size={14} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>

          <nav className="sidebar-history" aria-label="Recent conversations">
            {grouped.length === 0 ? (
              <div className="sidebar-empty">
                {searchQuery.trim()
                  ? 'No matching chats'
                  : 'No conversations yet'}
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.label} className="history-group">
                  <div className="history-group-label">{group.label}</div>
                  {group.items.map((conv) => {
                    const isActive = conv.id === activeConversationId;
                    return (
                      <div
                        key={conv.id}
                        className={`history-item ${isActive ? 'history-item-active' : ''}`}
                        onClick={() => handleSelect(conv.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelect(conv.id);
                          }
                        }}
                        title={conv.title || 'New Chat'}
                      >
                        <MessageSquare size={14} strokeWidth={1.75} className="history-item-icon" aria-hidden="true" />
                        <span className="history-item-title">
                          {conv.title || 'New Chat'}
                        </span>
                        <button
                          type="button"
                          className="history-delete-btn"
                          onClick={(e) => handleDelete(e, conv.id)}
                          title="Delete conversation"
                          aria-label={`Delete ${conv.title || 'conversation'}`}
                        >
                          <Trash2 size={14} strokeWidth={1.75} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </nav>

          <div className="sidebar-footer">
            <button
              type="button"
              className="sidebar-settings-btn"
              onClick={() => {
                onOpenSettings();
                if (isMobile) onToggleSidebar();
              }}
            >
              <Settings size={16} strokeWidth={1.75} />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
