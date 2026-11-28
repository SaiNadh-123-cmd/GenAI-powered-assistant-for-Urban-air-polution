import { Calculator } from 'lucide-react';
import type { ImpactActionCatalogItem, ImpactResponse } from '../types';
import { ImpactChecklist } from './ImpactChecklist';
import { ImpactControls } from './ImpactControls';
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

      <ImpactControls
        commuteDaysPerWeek={commuteDaysPerWeek}
        onChangeCommuteDays={onChangeCommuteDays}
        householdSize={householdSize}
        onChangeHouseholdSize={onChangeHouseholdSize}
      />
      <ImpactMetricsGrid impact={impact} isCalculating={isCalculating} />
      <ImpactChecklist
        catalog={catalog}
        selectedActionIds={selectedActionIds}
        onToggleAction={onToggleAction}
      />
      <ImpactMethodologyDrawer impact={impact} />
    </section>
  );
}
