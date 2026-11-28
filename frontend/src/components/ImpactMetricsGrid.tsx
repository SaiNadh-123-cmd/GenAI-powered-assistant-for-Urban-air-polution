import { Cigarette, Coins, Leaf, Shield } from 'lucide-react';
import type { ImpactResponse } from '../types';

/** Props for the deterministic impact KPI cards. */
export interface ImpactMetricsGridProps {
  impact: ImpactResponse | null;
  isCalculating: boolean;
}

/** Display quantified CO2, indoor PM2.5, cigarette-equivalent, and INR savings cards. */
export function ImpactMetricsGrid({ impact, isCalculating }: ImpactMetricsGridProps) {
  return (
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
          {impact
            ? `${impact.cigarettes_avoided_per_month}/month (Berkeley Earth)`
            : '22 µg/m³ = 1 cig'}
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
  );
}
