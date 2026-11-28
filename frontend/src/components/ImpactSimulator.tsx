import { Calculator } from 'lucide-react';
import type { ImpactActionCatalogItem, ImpactResponse } from '../types';
import { ImpactMethodologyDrawer } from './ImpactMethodologyDrawer';
import { ImpactMetricsGrid } from './ImpactMetricsGrid';

/** Props for the interactive deterministic Direct-Impact Simulator. */
export interface ImpactSimulatorProps {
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

/** Interactive action checklist computing verified CO2, PM2.5, cigarette, and INR impacts. */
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

      <ImpactMetricsGrid impact={impact} isCalculating={isCalculating} />

      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold text-slate-900 hc-muted">
          Toggle Recommended Clean-Air Actions
        </legend>
        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {catalog.map((actionItem) => {
            const checked = selectedActionIds.includes(actionItem.id);
            const checkboxId = `impact-action-${actionItem.id}`;
            return (
              <div
                key={actionItem.id}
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
                  onChange={() => onToggleAction(actionItem.id)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-teal-700"
                />
                <label htmlFor={checkboxId} className="min-w-0 cursor-pointer">
                  <span className="block text-sm font-semibold text-slate-900 hc-muted">
                    {actionItem.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-600 hc-muted">
                    {actionItem.description}
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <ImpactMethodologyDrawer impact={impact} />
    </section>
  );
}
