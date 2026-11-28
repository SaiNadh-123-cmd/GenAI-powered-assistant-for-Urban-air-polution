import { Clock, TrendingUp } from 'lucide-react';
import type { InversionPeak, SafeWindow } from '../types';
import { formatHourLabel } from '../utils/naqi';

/** Props for the safest 2-hour window and thermal-inversion peak pair. */
export interface SafeWindowCardsProps {
  safeWindow: SafeWindow;
  inversionPeak: InversionPeak;
}

/** Highlight safest 2-hour ventilation slot alongside worst thermal-inversion peak. */
export function SafeWindowCards({ safeWindow, inversionPeak }: SafeWindowCardsProps) {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 hc-surface">
        <div className="flex items-center gap-2 text-sm font-semibold text-teal-950 hc-muted">
          <Clock className="h-4 w-4 text-teal-800" aria-hidden="true" />
          <span>
            Safest 2-Hour Window: {formatHourLabel(safeWindow.start_time)}–
            {formatHourLabel(safeWindow.end_time)}
          </span>
        </div>
        <p className="mt-1 text-xs text-teal-900 hc-muted">
          Avg PM2.5: <strong>{safeWindow.avg_pm2_5} µg/m³</strong> (NAQI {safeWindow.avg_naqi} ·{' '}
          {safeWindow.naqi_category}). {safeWindow.advisory}
        </p>
      </div>

      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 hc-surface">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-950 hc-muted">
          <TrendingUp className="h-4 w-4 text-amber-800" aria-hidden="true" />
          <span>
            Thermal Inversion Peak: {formatHourLabel(inversionPeak.peak_time)} (NAQI{' '}
            {inversionPeak.peak_naqi})
          </span>
        </div>
        <p className="mt-1 text-xs text-amber-950 hc-muted">{inversionPeak.reason}</p>
      </div>
    </div>
  );
}
