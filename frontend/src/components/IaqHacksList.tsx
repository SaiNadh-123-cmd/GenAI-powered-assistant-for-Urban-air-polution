import { Home } from 'lucide-react';
import type { IAQHack } from '../types';

/** Props for the budget-filtered IAQ hacks list. */
export interface IaqHacksListProps {
  hacks: IAQHack[];
}

/** Render indoor air quality interventions filtered to the selected budget tier. */
export function IaqHacksList({ hacks }: IaqHacksListProps) {
  return (
    <div>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
        <Home className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <span>Indoor Air Quality (IAQ) Hacks</span>
      </h3>
      <div className="space-y-3">
        {hacks.map((hack) => (
          <article
            key={hack.title}
            className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-slate-900 hc-muted">{hack.title}</h4>
              <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-800 hc-surface">
                {hack.estimated_cost_inr}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-800 hc-muted">{hack.description}</p>
            <p className="mt-2 text-xs text-teal-900 hc-muted">
              <strong>Why it works:</strong> {hack.why_it_works}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
