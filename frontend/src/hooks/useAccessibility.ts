import { useEffect, useState } from 'react';
import type { TextScale } from '../types';
import { isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

export function useAccessibility() {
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

  const toggleReadAloud = (summaryText: string) => {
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
  };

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
