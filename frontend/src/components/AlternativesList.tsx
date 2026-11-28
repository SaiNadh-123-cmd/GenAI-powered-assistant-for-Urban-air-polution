import { Leaf } from 'lucide-react';
import type { SustainableAlternative } from '../types';

/** Props for the habit-tailored sustainable alternatives list. */
export interface AlternativesListProps {
  alternatives: SustainableAlternative[];
}

/** Render practical commute, cooking, and household emission swaps. */
export function AlternativesList({ alternatives }: AlternativesListProps) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
        <Leaf className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <span>Sustainable Alternatives</span>
      </h3>
      <div className="space-y-3">
        {alternatives.map((alt) => (
          <article
            key={alt.habit_area}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
          >
            <div className="text-xs font-bold uppercase tracking-wide text-teal-800 hc-muted">
              {alt.habit_area}
            </div>
            <p className="mt-1 text-xs text-slate-600 hc-muted">Current: {alt.current_habit}</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 hc-muted">
              Swap: {alt.recommended_swap}
            </p>
            <p className="mt-1.5 text-xs text-teal-900 hc-muted">
              <strong>Impact:</strong> {alt.impact_note}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
