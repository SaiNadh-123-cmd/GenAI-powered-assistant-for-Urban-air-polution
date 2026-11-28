import type { HourlyAQIReading } from '../types';
import { formatHourLabel, NAQI_STYLE_MAP } from '../utils/naqi';

/** Props for the 24-hour PM2.5 bar chart. */
export interface HourlyForecastChartProps {
  hourlyForecast: HourlyAQIReading[];
}

/** Accessible 24-hour PM2.5 curve visualization using pure HTML/Tailwind bars. */
export function HourlyForecastChart({ hourlyForecast }: HourlyForecastChartProps) {
  const slice = hourlyForecast.slice(0, 24);
  const maxHourlyPm25 = Math.max(60, ...slice.map((reading) => reading.pm2_5));
  const minPm25 = slice.length ? Math.min(...slice.map((reading) => reading.pm2_5)) : 0;
  const maxPm25 = slice.length ? Math.max(...slice.map((reading) => reading.pm2_5)) : 0;

  return (
    <div className="mt-5">
      <h3 className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
        Next 24-Hour PM2.5 Curve (µg/m³)
      </h3>
      <div
        className="flex h-28 items-end gap-1 rounded-xl border border-slate-200 bg-slate-50 p-3 hc-surface"
        role="img"
        aria-label={`24-hour PM2.5 forecast ranging from ${minPm25} to ${maxPm25} micrograms per cubic meter`}
      >
        {slice.map((reading) => {
          const heightPct = Math.max(8, Math.round((reading.pm2_5 / maxHourlyPm25) * 100));
          const barStyle = NAQI_STYLE_MAP[reading.naqi_category];
          return (
            <div
              key={reading.time}
              className="group flex h-full flex-1 flex-col items-center justify-end"
              title={`${formatHourLabel(reading.time)}: PM2.5 ${reading.pm2_5} µg/m³ | NAQI ${reading.naqi} (${reading.naqi_category})`}
            >
              <div
                className={`w-full rounded-t ${barStyle.barColor}`}
                style={{ height: `${heightPct}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-600 hc-muted">
        <span>{formatHourLabel(slice[0]?.time ?? '')}</span>
        <span>+8h</span>
        <span>+16h</span>
        <span>{formatHourLabel(slice[slice.length - 1]?.time ?? '')}</span>
      </div>
    </div>
  );
}
