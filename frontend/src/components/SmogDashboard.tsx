import { Activity } from 'lucide-react';
import type { AirQualityResponse } from '../types';
import { NAQI_STYLE_MAP } from '../utils/naqi';
import { AlertBanner } from './AlertBanner';
import { HourlyForecastChart } from './HourlyForecastChart';
import { PollutantGrid } from './PollutantGrid';
import { SafeWindowCards } from './SafeWindowCards';
import { StatusBadge } from './StatusBadge';

/** Props for the real-time smog intelligence telemetry dashboard. */
export interface SmogDashboardProps {
  airQuality: AirQualityResponse | null;
  isLoading: boolean;
  error: string | null;
}

function DashboardHeader({ airQuality }: { airQuality: AirQualityResponse }) {
  return (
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
      <StatusBadge category={airQuality.current_category} naqi={airQuality.current_naqi} />
    </div>
  );
}

/** Display Indian CPCB NAQI badge, pollutant concentrations, safe window, and inversion peak. */
export function SmogDashboard({ airQuality, isLoading, error }: SmogDashboardProps) {
  if (error) {
    return (
      <AlertBanner
        id="smog-telemetry"
        headingId="smog-heading"
        title="Real-Time Smog Intelligence"
        message={error}
        variant="error"
      />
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
  return (
    <section
      id="smog-telemetry"
      aria-labelledby="smog-heading"
      aria-busy={isLoading}
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <DashboardHeader airQuality={airQuality} />
      <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2 text-sm text-slate-800 hc-surface hc-muted">
        {style.guidance}
      </p>
      <PollutantGrid pollutants={airQuality.current_pollutants} />
      <SafeWindowCards
        safeWindow={airQuality.safe_window}
        inversionPeak={airQuality.inversion_peak}
      />
      <HourlyForecastChart hourlyForecast={airQuality.hourly_forecast} />
    </section>
  );
}
