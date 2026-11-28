import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { ImpactBreakdownItem, ImpactResponse } from '../types';

/** Props for the expandable transparent formula drawer. */
export interface ImpactMethodologyDrawerProps {
  impact: ImpactResponse | null;
}

function DrawerBreakdownList({ breakdown }: { breakdown: ImpactBreakdownItem[] }) {
  if (breakdown.length === 0) return null;
  return (
    <div>
      <h3 className="font-bold text-slate-900 hc-muted">Active Action Breakdown</h3>
      <ul className="mt-1 space-y-2">
        {breakdown.map((item) => (
          <li
            key={item.action_id}
            className="rounded-lg border border-slate-200 bg-white p-2.5 hc-surface"
          >
            <div className="font-semibold text-slate-900 hc-muted">{item.title}</div>
            <div>{item.formula_used}</div>
            <div className="text-[11px] text-slate-600 hc-muted">
              Source: {item.source_citation}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Expandable drawer explaining deterministic impact equations and source citations. */
export function ImpactMethodologyDrawer({ impact }: ImpactMethodologyDrawerProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  if (!impact) return null;

  return (
    <div className="mt-4">
      <button
        type="button"
        aria-expanded={drawerOpen}
        aria-controls={drawerOpen ? 'impact-methodology-drawer' : undefined}
        onClick={() => setDrawerOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 hc-surface"
      >
        {drawerOpen ? (
          <ChevronUp className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
        )}
        <span>How this is calculated (Cited Formulas)</span>
      </button>

      {drawerOpen && (
        <div
          id="impact-methodology-drawer"
          className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-800 hc-surface hc-muted"
        >
          <div>
            <h3 className="font-bold text-slate-900 hc-muted">Core Equations</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {impact.methodology_notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
          <DrawerBreakdownList breakdown={impact.breakdown} />
        </div>
      )}
    </div>
  );
}
