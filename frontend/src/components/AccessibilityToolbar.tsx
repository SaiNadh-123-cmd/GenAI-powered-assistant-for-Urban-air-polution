import { Contrast, Volume2, VolumeX } from 'lucide-react';
import type { TextScale } from '../types';

/** Props for the inclusive WCAG accessibility toolbar. */
export interface AccessibilityToolbarProps {
  highContrast: boolean;
  onToggleHighContrast: () => void;
  textScale: TextScale;
  onChangeTextScale: (scale: TextScale) => void;
  isSpeaking: boolean;
  speechSupported: boolean;
  onReadAloud: () => void;
}

const TEXT_SCALE_OPTIONS = [
  { value: 'sm', label: 'A-', aria: 'Small text size' },
  { value: 'md', label: 'A', aria: 'Default text size' },
  { value: 'lg', label: 'A+', aria: 'Large text size' },
] as const;

function TextScaleButtons({
  textScale,
  onChangeTextScale,
}: {
  textScale: TextScale;
  onChangeTextScale: (scale: TextScale) => void;
}) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 shadow-sm hc-surface"
      role="group"
      aria-label="Text size"
    >
      {TEXT_SCALE_OPTIONS.map((item) => {
        const active = textScale === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChangeTextScale(item.value)}
            aria-pressed={active}
            aria-label={item.aria}
            className={`rounded-md px-2.5 py-1 text-sm font-semibold transition-colors ${
              active ? 'bg-teal-700 text-white' : 'text-slate-800 hover:bg-slate-100 hc-muted'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/** Render High-Contrast toggle, A-/A/A+ text sizer, and Read Aloud narration control. */
export function AccessibilityToolbar({
  highContrast,
  onToggleHighContrast,
  textScale,
  onChangeTextScale,
  isSpeaking,
  speechSupported,
  onReadAloud,
}: AccessibilityToolbarProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Inclusive accessibility controls"
    >
      <button
        type="button"
        onClick={onToggleHighContrast}
        aria-pressed={highContrast}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 shadow-sm hover:bg-slate-100 hc-surface"
      >
        <Contrast className="h-4 w-4" aria-hidden="true" />
        <span>{highContrast ? 'High Contrast: On' : 'High Contrast'}</span>
      </button>

      <TextScaleButtons textScale={textScale} onChangeTextScale={onChangeTextScale} />

      <button
        type="button"
        onClick={onReadAloud}
        disabled={!speechSupported}
        aria-pressed={isSpeaking}
        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-700 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSpeaking ? (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        )}
        <span>{isSpeaking ? 'Stop Reading' : 'Read Aloud'}</span>
      </button>
    </div>
  );
}
