import type { ActionPlanResponse } from '../types';

/** Return true when browser Web Speech API synthesis is available. */
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(window.speechSynthesis);
}

/** Cancel any active speech synthesis utterance. */
export function stopSpeech(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

/** Speak text aloud using Indian English voice rate tuned for clarity. */
export function speakText(text: string, onStart?: () => void, onEnd?: () => void): boolean {
  if (!isSpeechSupported() || !text.trim()) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-IN';
  utterance.rate = 0.96;
  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

/** Format a concise spoken narration summary for the active clean-air plan. */
export function buildPlanSpeechText(
  planResponse: ActionPlanResponse | null,
  locationName: string,
): string {
  if (!planResponse) {
    return `VayuMitra air quality update for ${locationName}.`;
  }
  const routineText = planResponse.plan.daily_routine
    .map((block) => `${block.period}: ${block.title}. ${block.action}`)
    .join(' ');
  return `${planResponse.plan.summary} Daily routine: ${routineText}`;
}
