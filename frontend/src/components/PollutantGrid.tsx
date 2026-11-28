import type { PollutantSnapshot } from '../types';
import { MetricCard } from './MetricCard';

/** Props for the 5-pollutant concentration breakdown grid. */
export interface PollutantGridProps {
  pollutants: PollutantSnapshot;
}

/** Display PM2.5, PM10, NO2, O3, and CO concentrations cleanly. */
export function PollutantGrid({ pollutants }: PollutantGridProps) {
  const metrics = [
    { label: 'PM2.5', value: `${pollutants.pm2_5} µg/m³` },
    { label: 'PM10', value: `${pollutants.pm10} µg/m³` },
    { label: 'NO₂', value: `${pollutants.nitrogen_dioxide} µg/m³` },
    { label: 'O₃', value: `${pollutants.ozone} µg/m³` },
    { label: 'CO', value: `${(pollutants.carbon_monoxide_ug / 1000).toFixed(2)} mg/m³` },
  ];

  return (
    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
      {metrics.map((metric) => (
        <MetricCard key={metric.label} label={metric.label} value={metric.value} />
      ))}
    </div>
  );
}
