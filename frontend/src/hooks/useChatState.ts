import { useCallback, useState } from 'react';
import { sendChatQuestion } from '../services/api';
import type { ChatMessage, SelectedLocation, UserProfile } from '../types';

/** Return contract for grounded multi-turn Smog Q&A state. */
export interface UseChatStateReturn {
  chatMessages: ChatMessage[];
  chatSending: boolean;
  chatError: string | null;
  handleSendChat: (question: string) => Promise<void>;
}

/** Manage multi-turn grounded Smog Q&A history and error feedback. */
export function useChatState(
  location: SelectedLocation,
  simulatedNaqi: number | null,
  profileRef: React.MutableRefObject<UserProfile>,
): UseChatStateReturn {
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const handleSendChat = useCallback(
    async (question: string): Promise<void> => {
      setChatError(null);
      const nextHistory: ChatMessage[] = [...chatMessages, { role: 'user', content: question }];
      setChatMessages(nextHistory);
      setChatSending(true);
      try {
        const reply = await sendChatQuestion({
          question,
          history: chatMessages,
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
          profile: profileRef.current,
        });
        setChatMessages([
          ...nextHistory,
          {
            role: 'assistant',
            content: reply.answer,
            whyItMatters: reply.why_it_matters,
            source: reply.source,
          },
        ]);
      } catch (err) {
        setChatError((err as Error).message || 'Could not reach VayuMitra assistant.');
      } finally {
        setChatSending(false);
      }
    },
    [chatMessages, location, simulatedNaqi, profileRef],
  );

  return { chatMessages, chatSending, chatError, handleSendChat };
}
