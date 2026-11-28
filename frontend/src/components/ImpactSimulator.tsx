import { Calculator, ChevronDown, ChevronUp, Cigarette, Coins, Leaf, Shield } from 'lucide-react';
import { useState } from 'react';
import type { ImpactActionCatalogItem, ImpactResponse } from '../types';

interface ImpactSimulatorProps {
  catalog: ImpactActionCatalogItem[];
  selectedActionIds: string[];
  onToggleAction: (id: string) => void;
  commuteDaysPerWeek: number;
  onChangeCommuteDays: (days: number) => void;
  householdSize: number;
  onChangeHouseholdSize: (size: number) => void;
  impact: ImpactResponse | null;
  isCalculating: boolean;
}

export function ImpactSimulator({
  catalog,
  selectedActionIds,
  onToggleAction,
  commuteDaysPerWeek,
  onChangeCommuteDays,
  householdSize,
  onChangeHouseholdSize,
  impact,
  isCalculating,
}: ImpactSimulatorProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <section
      id="impact-simulator"
      aria-labelledby="impact-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 id="impact-heading" className="text-lg font-semibold text-slate-900 hc-muted">
            4. Quantified Direct-Impact Simulator (Deterministic Math)
          </h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 hc-surface">
          {selectedActionIds.length} actions active
        </span>
      </div>

      <div className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 hc-surface">
        <div>
          <label
            htmlFor="commute-days-input"
            className="mb-1 block text-xs font-semibold text-slate-800 hc-muted"
          >
            Commute days per week: <strong>{commuteDaysPerWeek}</strong>
          </label>
          <input
            id="commute-days-input"
            type="range"
            min={1}
            max={7}
            value={commuteDaysPerWeek}
            onChange={(e) => onChangeCommuteDays(Number(e.target.value))}
            className="w-full accent-teal-700"
          />
        </div>
        <div>
          <label
            htmlFor="household-size-input"
            className="mb-1 block text-xs font-semibold text-slate-800 hc-muted"
          >
            Household size: <strong>{householdSize} members</strong>
          </label>
          <input
            id="household-size-input"
            type="range"
            min={1}
            max={12}
            value={householdSize}
            onChange={(e) => onChangeHouseholdSize(Number(e.target.value))}
            className="w-full accent-teal-700"
          />
        </div>
      </div>

      <div
        aria-live="polite"
        aria-busy={isCalculating}
        className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 hc-surface">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-950 hc-muted">
            <Leaf className="h-4 w-4 text-emerald-800" aria-hidden="true" />
            <span>CO₂ Avoided</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 hc-muted">
            {impact ? `${impact.co2_avoided_kg_week} kg/wk` : '0 kg/wk'}
          </div>
          <div className="text-xs text-slate-700 hc-muted">
            {impact ? `${impact.co2_avoided_kg_month} kg/month` : '0 kg/month'}
          </div>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 hc-surface">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-950 hc-muted">
            <Shield className="h-4 w-4 text-teal-800" aria-hidden="true" />
            <span>Indoor PM2.5 Cut</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 hc-muted">
            {impact ? `-${impact.indoor_pm25_reduction_ug} µg/m³` : '0 µg/m³'}
          </div>
          <div className="text-xs text-slate-700 hc-muted">
            {impact
              ? `${impact.indoor_pm25_reduction_pct}% lower (${impact.baseline_indoor_pm25} → ${impact.reduced_indoor_pm25} µg/m³)`
              : 'Toggle actions below'}
          </div>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 hc-surface">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950 hc-muted">
            <Cigarette className="h-4 w-4 text-amber-800" aria-hidden="true" />
            <span>Cigarette-Eq. Avoided</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 hc-muted">
            {impact ? `${impact.cigarettes_avoided_per_day}/day` : '0/day'}
          </div>
          <div className="text-xs text-slate-700 hc-muted">
            {impact ? `${impact.cigarettes_avoided_per_month}/month (Berkeley Earth)` : '22 µg/m³ = 1 cig'}
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 hc-surface">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950 hc-muted">
            <Coins className="h-4 w-4 text-indigo-800" aria-hidden="true" />
            <span>Monthly Savings</span>
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 hc-muted">
            ₹{impact ? impact.monthly_savings_inr.toLocaleString('en-IN') : '0'}
          </div>
          <div className="text-xs text-slate-700 hc-muted">Fuel, coils &amp; filter differential</div>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold text-slate-900 hc-muted">
          Toggle Recommended Clean-Air Actions
        </legend>
        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {catalog.map((item) => {
            const checked = selectedActionIds.includes(item.id);
            const checkboxId = `impact-action-${item.id}`;
            return (
              <div
                key={item.id}
                className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                  checked
                    ? 'border-teal-700 bg-teal-50'
                    : 'border-slate-200 bg-white hover:bg-slate-50 hc-surface'
                }`}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleAction(item.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-teal-700"
                />
                <label htmlFor={checkboxId} className="min-w-0 cursor-pointer">
                  <span className="block text-sm font-semibold text-slate-900 hc-muted">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-600 hc-muted">
                    {item.description}
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4">
        <button
          type="button"
          aria-expanded={drawerOpen}
          aria-controls="impact-methodology-drawer"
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

        {drawerOpen && impact && (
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

            {impact.breakdown.length > 0 && (
              <div>
                <h3 className="font-bold text-slate-900 hc-muted">Active Action Breakdown</h3>
                <ul className="mt-1 space-y-2">
                  {impact.breakdown.map((item) => (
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
            )}
          </div>
        )}
      </div>
    </section>
  );
}
