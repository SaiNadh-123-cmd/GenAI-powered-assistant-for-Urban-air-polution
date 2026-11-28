import type { ReactNode } from 'react';

/** Props for the reusable KPI / impact metric card primitive. */
export interface MetricCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: ReactNode;
  toneClass?: string;
  labelClass?: string;
}

/** Reusable metric card supporting compact pollutant cells and larger impact KPIs. */
export function MetricCard({
  label,
  value,
  sublabel,
  icon,
  toneClass = 'border-slate-200 bg-slate-50',
  labelClass = 'text-slate-600',
}: MetricCardProps) {
  return (
    <div className={`rounded-xl border p-3.5 hc-surface ${toneClass}`}>
      <div className={`flex items-center gap-1.5 text-xs font-semibold hc-muted ${labelClass}`}>
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-1 text-lg font-bold text-slate-900 hc-muted">{value}</div>
      {sublabel && <div className="text-xs text-slate-700 hc-muted">{sublabel}</div>}
    </div>
  );
}
