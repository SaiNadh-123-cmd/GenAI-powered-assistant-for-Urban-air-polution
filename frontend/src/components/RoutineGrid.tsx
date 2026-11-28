import { Clock } from 'lucide-react';
import type { RoutineBlock } from '../types';

/** Props for the 4-period low-emission daily routine grid. */
export interface RoutineGridProps {
  routine: RoutineBlock[];
}

/** Render Morning, Afternoon, Evening, and Night routine cards. */
export function RoutineGrid({ routine }: RoutineGridProps) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
        <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <span>Low-Emission Daily Routine</span>
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {routine.map((block) => (
          <article
            key={block.period}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-teal-700 px-2 py-0.5 text-xs font-bold text-white">
                {block.period}
              </span>
              <span className="text-xs font-medium text-slate-600 hc-muted">
                {block.time_window}
              </span>
            </div>
            <h4 className="mt-2 text-sm font-bold text-slate-900 hc-muted">{block.title}</h4>
            <p className="mt-1 text-sm text-slate-800 hc-muted">{block.action}</p>
            <p className="mt-2 text-xs text-teal-900 hc-muted">
              <strong>Why it helps:</strong> {block.why_it_helps}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
