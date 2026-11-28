import { MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage } from '../types';
import { STARTER_CHAT_PROMPTS } from '../utils/constants';

/** Props for the grounded multi-turn Smog Q&A assistant. */
export interface SmogChatProps {
  messages: ChatMessage[];
  onSendQuestion: (question: string) => Promise<void>;
  isSending: boolean;
  error: string | null;
  locationName: string;
  currentNaqi: number | null;
}

/** Multi-turn Q&A assistant grounded in live NAQI, safe window, and household context. */
export function SmogChat({
  messages,
  onSendQuestion,
  isSending,
  error,
  locationName,
  currentNaqi,
}: SmogChatProps) {
  const [input, setInput] = useState('');

  const submitQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendQuestion(trimmed);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitQuestion(input);
  };

  return (
    <section
      id="smog-chat"
      aria-labelledby="chat-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 id="chat-heading" className="text-lg font-semibold text-slate-900 hc-muted">
            5. Grounded Smog Q&amp;A Assistant
          </h2>
        </div>
        <span className="text-xs text-slate-600 hc-muted">
          Grounded in {locationName}
          {currentNaqi !== null ? ` (NAQI ${currentNaqi})` : ''}
        </span>
      </div>

      <div className="mb-3 flex flex-wrap gap-2" aria-label="Suggested smog questions">
        {STARTER_CHAT_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={isSending}
            onClick={() => void submitQuestion(prompt)}
            className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-teal-50 disabled:opacity-50 hc-surface"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        aria-live="polite"
        aria-busy={isSending}
        className="mb-3 max-h-80 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-slate-600 hc-muted">
            Ask a follow-up question about ventilation timing, masks, DIY purifiers, or community
            advisories. Every answer explains why it reduces exposure or emissions.
          </p>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={`${msg.role}-${idx}`}
              className={`rounded-xl p-3 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto max-w-2xl bg-teal-700 text-white'
                  : 'mr-auto max-w-3xl border border-slate-200 bg-white text-slate-900 hc-surface'
              }`}
            >
              <div className="mb-1 text-[11px] font-bold uppercase opacity-80">
                {msg.role === 'user' ? 'You' : 'VayuMitra'}
              </div>
              <p>{msg.content}</p>
              {msg.whyItMatters && msg.whyItMatters.length > 0 && (
                <div className="mt-2 border-t border-slate-200 pt-2 text-xs text-teal-900 hc-muted">
                  <strong>Why this reduces exposure / emissions:</strong>
                  <ul className="mt-1 list-disc pl-4">
                    {msg.whyItMatters.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {error && (
        <p role="alert" className="mb-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
        <label htmlFor="smog-chat-input" className="sr-only">
          Ask VayuMitra a smog or clean-air question
        </label>
        <input
          id="smog-chat-input"
          type="text"
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about safe windows, masks, DIY filters, or commute swaps..."
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-500 hc-input"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          aria-label="Send question"
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{isSending ? 'Thinking...' : 'Ask'}</span>
        </button>
      </form>
    </section>
  );
}
