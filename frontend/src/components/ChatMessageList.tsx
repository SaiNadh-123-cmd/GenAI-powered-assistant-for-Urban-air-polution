import type { ChatMessage } from '../types';

/** Props for the live-region chat transcript list. */
export interface ChatMessageListProps {
  messages: ChatMessage[];
  isSending: boolean;
}

/** Render multi-turn Smog Q&A messages with grounded "why it reduces exposure" reasons. */
export function ChatMessageList({ messages, isSending }: ChatMessageListProps) {
  return (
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
  );
}
