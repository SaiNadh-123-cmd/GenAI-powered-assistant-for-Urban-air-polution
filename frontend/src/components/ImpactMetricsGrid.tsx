import { Cigarette, Coins, Leaf, Shield } from 'lucide-react';
import type { ImpactResponse } from '../types';
import { MetricCard } from './MetricCard';

/** Props for the deterministic impact KPI cards. */
export interface ImpactMetricsGridProps {
  impact: ImpactResponse | null;
  isCalculating: boolean;
}

/** Display quantified CO2, indoor PM2.5, cigarette-equivalent, and INR savings cards. */
export function ImpactMetricsGrid({ impact, isCalculating }: ImpactMetricsGridProps) {
  const pm25Sub = impact
    ? `${impact.indoor_pm25_reduction_pct}% lower (${impact.baseline_indoor_pm25} → ${impact.reduced_indoor_pm25} µg/m³)`
    : 'Toggle actions below';

  return (
    <div
      aria-live="polite"
      aria-busy={isCalculating}
      className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <MetricCard
        label="CO₂ Avoided"
        value={impact ? `${impact.co2_avoided_kg_week} kg/wk` : '0 kg/wk'}
        sublabel={impact ? `${impact.co2_avoided_kg_month} kg/month` : '0 kg/month'}
        icon={<Leaf className="h-4 w-4 text-emerald-800" aria-hidden="true" />}
        toneClass="border-emerald-200 bg-emerald-50"
        labelClass="text-emerald-950"
      />
      <MetricCard
        label="Indoor PM2.5 Cut"
        value={impact ? `-${impact.indoor_pm25_reduction_ug} µg/m³` : '0 µg/m³'}
        sublabel={pm25Sub}
        icon={<Shield className="h-4 w-4 text-teal-800" aria-hidden="true" />}
        toneClass="border-teal-200 bg-teal-50"
        labelClass="text-teal-950"
      />
      <MetricCard
        label="Cigarette-Eq. Avoided"
        value={impact ? `${impact.cigarettes_avoided_per_day}/day` : '0/day'}
        sublabel={
          impact
            ? `${impact.cigarettes_avoided_per_month}/month (Berkeley Earth)`
            : '22 µg/m³ = 1 cig'
        }
        icon={<Cigarette className="h-4 w-4 text-amber-800" aria-hidden="true" />}
        toneClass="border-amber-300 bg-amber-50"
        labelClass="text-amber-950"
      />
      <MetricCard
        label="Monthly Savings"
        value={`₹${impact ? impact.monthly_savings_inr.toLocaleString('en-IN') : '0'}`}
        sublabel="Fuel, coils & filter differential"
        icon={<Coins className="h-4 w-4 text-indigo-800" aria-hidden="true" />}
        toneClass="border-indigo-200 bg-indigo-50"
        labelClass="text-indigo-950"
      />
    </div>
  );
}
