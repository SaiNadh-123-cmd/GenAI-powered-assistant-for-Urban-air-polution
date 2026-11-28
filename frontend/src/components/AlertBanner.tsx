import { AlertCircle } from 'lucide-react';

/** Props for the reusable accessible alert/error/disclaimer banner. */
export interface AlertBannerProps {
  id?: string;
  headingId?: string;
  title?: string;
  message: string;
  variant: 'error' | 'warning';
}

/** Accessible alert or medical-note banner preserving high-contrast readability. */
export function AlertBanner({ id, headingId, title, message, variant }: AlertBannerProps) {
  if (variant === 'error') {
    return (
      <section
        id={id}
        aria-labelledby={headingId}
        role="alert"
        className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-900 hc-surface"
      >
        {title && (
          <h2 id={headingId} className="text-lg font-semibold">
            {title}
          </h2>
        )}
        <p className={title ? 'mt-1 text-sm' : 'text-sm'}>{message}</p>
      </section>
    );
  }

  return (
    <div
      role="note"
      aria-label={title ?? 'Advisory note'}
      className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 hc-surface hc-muted"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
