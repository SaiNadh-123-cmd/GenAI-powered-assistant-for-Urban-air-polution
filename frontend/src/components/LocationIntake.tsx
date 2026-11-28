import { MapPin, RefreshCw } from 'lucide-react';
import type { SelectedLocation } from '../types';
import { CitySearchInput } from './CitySearchInput';
import { SimulationOverrideCard } from './SimulationOverrideCard';

/** Props for the location search and smog scenario intake panel. */
export interface LocationIntakeProps {
  location: SelectedLocation;
  onSelectLocation: (loc: SelectedLocation) => void;
  simulatedNaqi: number | null;
  onChangeSimulatedNaqi: (value: number | null) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

/** Render Open-Meteo city search, Indian quick-picks, and severe smog simulation controls. */
export function LocationIntake({
  location,
  onSelectLocation,
  simulatedNaqi,
  onChangeSimulatedNaqi,
  onRefresh,
  isLoading,
}: LocationIntakeProps) {
  return (
    <section
      aria-labelledby="location-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 id="location-heading" className="text-lg font-semibold text-slate-900 hc-muted">
            1. Location &amp; Smog Scenario
          </h2>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-busy={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60 hc-surface"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh Live AQI</span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CitySearchInput location={location} onSelectLocation={onSelectLocation} />
        <SimulationOverrideCard
          simulatedNaqi={simulatedNaqi}
          onChangeSimulatedNaqi={onChangeSimulatedNaqi}
        />
      </div>
    </section>
  );
}
