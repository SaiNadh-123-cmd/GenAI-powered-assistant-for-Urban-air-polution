import { Wind } from 'lucide-react';
import type { TextScale } from '../types';
import { AccessibilityToolbar } from './AccessibilityToolbar';

interface HeaderProps {
  highContrast: boolean;
  onToggleHighContrast: () => void;
  textScale: TextScale;
  onChangeTextScale: (scale: TextScale) => void;
  isSpeaking: boolean;
  speechSupported: boolean;
  onReadAloud: () => void;
}

export function Header(props: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white shadow-sm hc-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Wind className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl hc-muted">
              VayuMitra — Urban Smog &amp; Clean-Air Action Assistant
            </h1>
            <p className="text-sm text-slate-600 hc-muted">
              Real-time Indian CPCB NAQI intelligence, personalized routines &amp; verified impact math
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between lg:justify-end">
          <nav aria-label="Section shortcuts" className="flex flex-wrap gap-3 text-sm font-medium">
            <a href="#smog-telemetry" className="text-teal-800 underline-offset-4 hover:underline hc-muted">
              Smog Live
            </a>
            <a href="#action-plan" className="text-teal-800 underline-offset-4 hover:underline hc-muted">
              Action Plan
            </a>
            <a href="#impact-simulator" className="text-teal-800 underline-offset-4 hover:underline hc-muted">
              Impact Math
            </a>
            <a href="#smog-chat" className="text-teal-800 underline-offset-4 hover:underline hc-muted">
              Ask VayuMitra
            </a>
          </nav>

          <AccessibilityToolbar {...props} />
        </div>
      </div>
    </header>
  );
}
