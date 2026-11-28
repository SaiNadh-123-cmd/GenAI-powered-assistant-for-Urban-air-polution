import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { AirQualityResponse, NAQICategory } from '../types';
import { formatHourLabel, NAQI_STYLE_MAP } from '../utils/naqi';

interface SmogDashboardProps {
  airQuality: AirQualityResponse | null;
  isLoading: boolean;
  error: string | null;
}

function CategoryIcon({ category }: { category: NAQICategory }) {
  switch (category) {
    case 'Good':
      return <ShieldCheck className="h-5 w-5" aria-hidden="true" />;
    case 'Satisfactory':
      return <CheckCircle2 className="h-5 w-5" aria-hidden="true" />;
    case 'Moderate':
      return <Info className="h-5 w-5" aria-hidden="true" />;
    case 'Poor':
      return <AlertTriangle className="h-5 w-5" aria-hidden="true" />;
    case 'Very Poor':
      return <AlertOctagon className="h-5 w-5" aria-hidden="true" />;
    case 'Severe':
      return <ShieldAlert className="h-5 w-5" aria-hidden="true" />;
  }
}

export function SmogDashboard({ airQuality, isLoading, error }: SmogDashboardProps) {
  if (error) {
    return (
      <section
        id="smog-telemetry"
        aria-labelledby="smog-heading"
        className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-900 hc-surface"
        role="alert"
      >
        <h2 id="smog-heading" className="text-lg font-semibold">
          Real-Time Smog Intelligence
        </h2>
        <p className="mt-1 text-sm">{error}</p>
      </section>
    );
  }

  if (!airQuality) {
    return (
      <section
        id="smog-telemetry"
        aria-labelledby="smog-heading"
        aria-busy={isLoading}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
      >
        <h2 id="smog-heading" className="text-lg font-semibold text-slate-900 hc-muted">
          Real-Time Smog Intelligence
        </h2>
        <p className="mt-2 text-sm text-slate-600 hc-muted">Loading air quality telemetry...</p>
      </section>
    );
  }

  const style = NAQI_STYLE_MAP[airQuality.current_category];
  const maxHourlyPm25 = Math.max(
    60,
    ...airQuality.hourly_forecast.map((item) => item.pm2_5),
  );

  return (
    <section
      id="smog-telemetry"
      aria-labelledby="smog-heading"
      aria-busy={isLoading}
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 id="smog-heading" className="text-lg font-semibold text-slate-900 hc-muted">
              Real-Time Smog Intelligence — {airQuality.location_name}
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 hc-muted">
            {airQuality.is_simulated ? 'Simulated Smog Scenario' : 'Live Open-Meteo Telemetry'} ·
            Dominant Pollutant: <strong>{airQuality.dominant_pollutant}</strong> · US AQI:{' '}
            <strong>{airQuality.us_aqi}</strong>
            {airQuality.cached ? ' · Cached (15m)' : ''}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold shadow-sm ${style.badgeClasses}`}
          aria-label={`Indian National Air Quality Index ${airQuality.current_naqi}, category ${airQuality.current_category}`}
        >
          <CategoryIcon category={airQuality.current_category} />
          <span>
            [{style.shortCode} · {airQuality.current_naqi}]
          </span>
        </div>
      </div>

      <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2 text-sm text-slate-800 hc-surface hc-muted">
        {style.guidance}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {[
          { label: 'PM2.5', value: `${airQuality.current_pollutants.pm2_5} µg/m³` },
          { label: 'PM10', value: `${airQuality.current_pollutants.pm10} µg/m³` },
          { label: 'NO₂', value: `${airQuality.current_pollutants.nitrogen_dioxide} µg/m³` },
          { label: 'O₃', value: `${airQuality.current_pollutants.ozone} µg/m³` },
          {
            label: 'CO',
            value: `${(airQuality.current_pollutants.carbon_monoxide_ug / 1000).toFixed(2)} mg/m³`,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 hc-surface"
          >
            <div className="text-xs font-medium text-slate-600 hc-muted">{metric.label}</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900 hc-muted">{metric.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 hc-surface">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-950 hc-muted">
            <Clock className="h-4 w-4 text-teal-800" aria-hidden="true" />
            <span>
              Safest 2-Hour Window: {formatHourLabel(airQuality.safe_window.start_time)}–
              {formatHourLabel(airQuality.safe_window.end_time)}
            </span>
          </div>
          <p className="mt-1 text-xs text-teal-900 hc-muted">
            Avg PM2.5: <strong>{airQuality.safe_window.avg_pm2_5} µg/m³</strong> (NAQI{' '}
            {airQuality.safe_window.avg_naqi} · {airQuality.safe_window.naqi_category}).{' '}
            {airQuality.safe_window.advisory}
          </p>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 hc-surface">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-950 hc-muted">
            <TrendingUp className="h-4 w-4 text-amber-800" aria-hidden="true" />
            <span>
              Thermal Inversion Peak: {formatHourLabel(airQuality.inversion_peak.peak_time)} (NAQI{' '}
              {airQuality.inversion_peak.peak_naqi})
            </span>
          </div>
          <p className="mt-1 text-xs text-amber-950 hc-muted">
            {airQuality.inversion_peak.reason}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <h3 className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
          Next 24-Hour PM2.5 Curve (µg/m³)
        </h3>
        <div
          className="flex h-28 items-end gap-1 rounded-xl border border-slate-200 bg-slate-50 p-3 hc-surface"
          role="img"
          aria-label={`24-hour PM2.5 forecast ranging from ${Math.min(
            ...airQuality.hourly_forecast.map((h) => h.pm2_5),
          )} to ${Math.max(...airQuality.hourly_forecast.map((h) => h.pm2_5))} micrograms per cubic meter`}
        >
          {airQuality.hourly_forecast.slice(0, 24).map((reading) => {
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
          <span>{formatHourLabel(airQuality.hourly_forecast[0]?.time ?? '')}</span>
          <span>+8h</span>
          <span>+16h</span>
          <span>
            {formatHourLabel(
              airQuality.hourly_forecast[Math.min(23, airQuality.hourly_forecast.length - 1)]
                ?.time ?? '',
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
