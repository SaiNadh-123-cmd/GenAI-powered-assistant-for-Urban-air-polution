import { useCallback, useEffect, useState } from 'react';
import type { TextScale } from '../types';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

/** Return contract for inclusive WCAG UI controls. */
export interface UseAccessibilityReturn {
  highContrast: boolean;
  setHighContrast: React.Dispatch<React.SetStateAction<boolean>>;
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
  isSpeaking: boolean;
  speechSupported: boolean;
  toggleReadAloud: (summaryText: string) => void;
}

/** Manage High-Contrast mode, text size scaling, and Web Speech API narration. */
export function useAccessibility(): UseAccessibilityReturn {
  const [highContrast, setHighContrast] = useState(false);
  const [textScale, setTextScale] = useState<TextScale>('md');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('high-contrast', highContrast);
    root.classList.remove('text-scale-sm', 'text-scale-md', 'text-scale-lg');
    root.classList.add(`text-scale-${textScale}`);
  }, [highContrast, textScale]);

  useEffect(() => () => stopSpeech(), []);

  const toggleReadAloud = useCallback(
    (summaryText: string): void => {
      if (!isSpeechSupported()) return;
      if (isSpeaking) {
        stopSpeech();
        setIsSpeaking(false);
        return;
      }
      speakText(
        summaryText,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false),
      );
    },
    [isSpeaking],
  );

  return {
    highContrast,
    setHighContrast,
    textScale,
    setTextScale,
    isSpeaking,
    speechSupported: isSpeechSupported(),
    toggleReadAloud,
  };
}
