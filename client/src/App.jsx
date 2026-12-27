import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import SettingsModal from './components/SettingsModal';
import { DEFAULT_MODELS, fetchModels, sendChatRequest } from './services/api';
import {
  createId,
  generateTitle,
  loadConversations,
  loadSettings,
  saveConversations,
  saveSettings,
} from './utils/storage';
import './App.css';

const MOBILE_BREAKPOINT = 768;

function checkIsMobile() {
  return typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT;
}

export default function App() {
  const [conversations, setConversations] = useState(() => loadConversations());
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [settings, setSettings] = useState(() => loadSettings());
  const [models, setModels] = useState(DEFAULT_MODELS);
  const [selectedModel, setSelectedModel] = useState(() => loadSettings().defaultModel || DEFAULT_MODELS[0].id);

  const [isMobile, setIsMobile] = useState(() => checkIsMobile());
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => !checkIsMobile());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);

  const abortControllerRef = useRef(null);
  const activeConversationIdRef = useRef(activeConversationId);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;
  const messages = activeConversation?.messages || [];

  // Track responsive mobile viewport changes
  useEffect(() => {
    function handleResize() {
      const mobile = checkIsMobile();
      setIsMobile((prevMobile) => {
        if (prevMobile !== mobile) {
          setIsSidebarOpen(!mobile);
        }
        return mobile;
      });
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Persist conversations
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Load model catalog from backend (gracefully falls back to DEFAULT_MODELS)
  useEffect(() => {
    let active = true;
    fetchModels()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data?.models) && data.models.length > 0) {
          setModels(data.models);
        }
      })
      .catch(() => {
        // Keep DEFAULT_MODELS until backend is reachable
      });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
  }, []);

  const handleNewChat = useCallback(() => {
    stopGeneration();
    setError(null);
    setActiveConversationId(null);
    setSelectedModel(settings.defaultModel || DEFAULT_MODELS[0].id);
  }, [settings.defaultModel, stopGeneration]);

  const handleSelectConversation = useCallback((id) => {
    stopGeneration();
    setError(null);
    setActiveConversationId(id);
    const target = conversations.find((c) => c.id === id);
    const validIds = new Set(models.map((m) => m.id));
    if (target?.model && validIds.has(target.model)) {
      setSelectedModel(target.model);
    } else {
      setSelectedModel(settings.defaultModel || DEFAULT_MODELS[0].id);
    }
  }, [conversations, models, settings.defaultModel, stopGeneration]);

  const handleDeleteConversation = useCallback((id) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationIdRef.current === id) {
      stopGeneration();
      setError(null);
      setActiveConversationId(null);
    }
  }, [stopGeneration]);

  const handleClearAllConversations = useCallback(() => {
    stopGeneration();
    setError(null);
    setConversations([]);
    setActiveConversationId(null);
  }, [stopGeneration]);

  const handleUpdateSettings = useCallback((partial) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    if (partial.defaultModel && !activeConversationIdRef.current) {
      setSelectedModel(partial.defaultModel);
    }
  }, []);

  const handleSelectModel = useCallback((modelId) => {
    setSelectedModel(modelId);
    const currentId = activeConversationIdRef.current;
    if (currentId) {
      setConversations((prev) =>
        prev.map((c) => (c.id === currentId ? { ...c, model: modelId } : c))
      );
    }
  }, []);

  const requestAssistantReply = useCallback(
    async (conversationId, conversationMessages, modelId) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsGenerating(true);
      setError(null);

      try {
        // Build clean API payload with conversation context
        const apiMessages = conversationMessages.map((msg) => ({
          role: msg.role,
          content: msg.content,
          attachments: msg.attachments?.map((att) => ({
            name: att.name,
            mimeType: att.mimeType,
            data: att.data,
            textContent: att.textContent,
          })),
        }));

        const data = await sendChatRequest({
          messages: apiMessages,
          model: modelId,
          systemInstruction: settings.systemInstruction,
          signal: controller.signal,
        });

        const assistantMessage = {
          id: createId(),
          role: 'assistant',
          content: data.reply,
          model: data.model || modelId,
          createdAt: Date.now(),
        };

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? {
                ...conv,
                messages: [...conv.messages, assistantMessage],
                updatedAt: Date.now(),
              }
              : conv
          )
        );
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Failed to generate a response. Please try again.');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsGenerating(false);
        }
      }
    },
    [settings.systemInstruction]
  );

  const handleSendMessage = useCallback(
    (text, attachments = []) => {
      const trimmed = (text || '').trim();
      if (!trimmed && attachments.length === 0) return;

      const now = Date.now();
      const userMessage = {
        id: createId(),
        role: 'user',
        content: trimmed,
        attachments,
        createdAt: now,
      };

      const existingId = activeConversationIdRef.current;
      const existing = existingId
        ? conversations.find((c) => c.id === existingId)
        : null;

      if (existing) {
        const updatedMessages = [...existing.messages, userMessage];
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === existing.id
              ? {
                ...conv,
                messages: updatedMessages,
                model: selectedModel,
                updatedAt: now,
              }
              : conv
          )
        );
        requestAssistantReply(existing.id, updatedMessages, selectedModel);
      } else {
        const newId = createId();
        const newConversation = {
          id: newId,
          title: generateTitle(trimmed, attachments),
          model: selectedModel,
          messages: [userMessage],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(newId);
        requestAssistantReply(newId, [userMessage], selectedModel);
      }
    },
    [conversations, selectedModel, requestAssistantReply]
  );

  const handleRegenerateMessage = useCallback(
    (assistantIndex) => {
      if (isGenerating || !activeConversation) return;

      // Keep history up to (and excluding) the assistant message being regenerated
      const priorMessages = activeConversation.messages.slice(0, assistantIndex);
      if (priorMessages.length === 0) return;

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversation.id
            ? { ...conv, messages: priorMessages, updatedAt: Date.now() }
            : conv
        )
      );

      requestAssistantReply(activeConversation.id, priorMessages, selectedModel);
    },
    [activeConversation, isGenerating, selectedModel, requestAssistantReply]
  );

  const handleRetry = useCallback(() => {
    if (isGenerating || !activeConversation || activeConversation.messages.length === 0) {
      return;
    }
    requestAssistantReply(
      activeConversation.id,
      activeConversation.messages,
      selectedModel
    );
  }, [activeConversation, isGenerating, selectedModel, requestAssistantReply]);

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        isOpen={isSidebarOpen}
        isMobile={isMobile}
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <div className="main-area">
        <Header
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onNewChat={handleNewChat}
          models={models}
          selectedModel={selectedModel}
          onSelectModel={handleSelectModel}
        />

        <ChatWindow
          messages={messages}
          isGenerating={isGenerating}
          error={error}
          onDismissError={() => setError(null)}
          onRetry={messages.length > 0 && messages[messages.length - 1]?.role === 'user' ? handleRetry : null}
          onSelectPrompt={(prompt) => handleSendMessage(prompt, [])}
          onRegenerateMessage={handleRegenerateMessage}
        />

        <ChatInput
          onSendMessage={handleSendMessage}
          isGenerating={isGenerating}
          onStopGeneration={stopGeneration}
          enterToSend={settings.enterToSend}
        />
      </div>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        models={models}
        conversationCount={conversations.length}
        onClearAllConversations={handleClearAllConversations}
      />
    </div>
  );
}
