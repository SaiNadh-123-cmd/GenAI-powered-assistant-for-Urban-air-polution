import { MessageSquare, Send } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage } from '../types';
import { STARTER_CHAT_PROMPTS } from '../utils/constants';
import { ChatMessageList } from './ChatMessageList';

/** Props for the grounded multi-turn Smog Q&A assistant. */
export interface SmogChatProps {
  messages: ChatMessage[];
  onSendQuestion: (question: string) => Promise<void>;
  isSending: boolean;
  error: string | null;
  locationName: string;
  currentNaqi: number | null;
}

function StarterPromptChips({
  disabled,
  onSelect,
}: {
  disabled: boolean;
  onSelect: (prompt: string) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-2" aria-label="Suggested smog questions">
      {STARTER_CHAT_PROMPTS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-teal-50 disabled:opacity-50 hc-surface"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}

function ChatInputForm({
  input,
  isSending,
  onChangeInput,
  onSubmit,
}: {
  input: string;
  isSending: boolean;
  onChangeInput: (val: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="flex gap-2">
      <label htmlFor="smog-chat-input" className="sr-only">
        Ask VayuMitra a smog or clean-air question
      </label>
      <input
        id="smog-chat-input"
        type="text"
        maxLength={500}
        value={input}
        onChange={(e) => onChangeInput(e.target.value)}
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
  );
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

  const submitQuestion = async (text: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendQuestion(trimmed);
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

      <StarterPromptChips disabled={isSending} onSelect={(q) => void submitQuestion(q)} />
      <ChatMessageList messages={messages} isSending={isSending} />
      {error && (
        <p role="alert" className="mb-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      <ChatInputForm
        input={input}
        isSending={isSending}
        onChangeInput={setInput}
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(input);
        }}
      />
    </section>
  );
}
