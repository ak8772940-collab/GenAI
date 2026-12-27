import { Code2, Lightbulb, FileText, Compass } from 'lucide-react';

const PROMPT_SUGGESTIONS = [
  {
    id: 'explain',
    icon: Lightbulb,
    title: 'Explain a concept',
    subtitle: 'in clear, simple terms',
    prompt: 'Explain how async/await works in JavaScript with a simple real-world analogy and a short code example.',
  },
  {
    id: 'code',
    icon: Code2,
    title: 'Write or debug code',
    subtitle: 'with best practices',
    prompt: 'Write a clean React custom hook for debouncing a search input and explain how to use it.',
  },
  {
    id: 'summarize',
    icon: FileText,
    title: 'Draft or polish writing',
    subtitle: 'for emails, docs, or resumes',
    prompt: 'Help me write a concise, professional follow-up email after a software engineering interview.',
  },
  {
    id: 'plan',
    icon: Compass,
    title: 'Plan a project',
    subtitle: 'step by step from scratch',
    prompt: 'Outline a practical roadmap for building and deploying a full-stack React and Express app.',
  },
];

export default function SuggestedPrompts({ onSelectPrompt }) {
  return (
    <div className="welcome-screen">
      <h1 className="welcome-heading">What can I help with?</h1>
      <div className="suggested-grid" role="list" aria-label="Suggested prompts">
        {PROMPT_SUGGESTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className="suggested-card"
              onClick={() => onSelectPrompt(item.prompt)}
            >
              <span className="suggested-card-icon" aria-hidden="true">
                <Icon size={16} strokeWidth={1.75} />
              </span>
              <span className="suggested-card-title">{item.title}</span>
              <span className="suggested-card-subtitle">{item.subtitle}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
