import { MapPin, RefreshCw, Search, Sliders } from 'lucide-react';
import { useState } from 'react';
import { useCitySearch } from '../hooks/useCitySearch';
import type { CitySearchResult } from '../types';

interface SelectedLocation {
  name: string;
  latitude: number;
  longitude: number;
}

interface LocationIntakeProps {
  location: SelectedLocation;
  onSelectLocation: (loc: SelectedLocation) => void;
  simulatedNaqi: number | null;
  onChangeSimulatedNaqi: (value: number | null) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

const QUICK_CITIES: SelectedLocation[] = [
  { name: 'New Delhi, Delhi', latitude: 28.6139, longitude: 77.209 },
  { name: 'Gurugram, Haryana', latitude: 28.4595, longitude: 77.0266 },
  { name: 'Noida, Uttar Pradesh', latitude: 28.5355, longitude: 77.391 },
  { name: 'Mumbai, Maharashtra', latitude: 19.076, longitude: 72.8777 },
  { name: 'Bengaluru, Karnataka', latitude: 12.9716, longitude: 77.5946 },
];

export function LocationIntake({
  location,
  onSelectLocation,
  simulatedNaqi,
  onChangeSimulatedNaqi,
  onRefresh,
  isLoading,
}: LocationIntakeProps) {
  const [searchText, setSearchText] = useState('');
  const { results, isSearching, clearResults } = useCitySearch(searchText);
  const simulationEnabled = simulatedNaqi !== null;

  const handlePickCity = (city: CitySearchResult) => {
    const label = city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`;
    onSelectLocation({
      name: label,
      latitude: city.latitude,
      longitude: city.longitude,
    });
    setSearchText('');
    clearResults();
  };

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
          <RefreshCw
            className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh Live AQI</span>
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="relative">
          <label
            htmlFor="city-search"
            className="mb-1.5 block text-sm font-medium text-slate-800 hc-muted"
          >
            Search city or locality (Open-Meteo Geocoding)
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500"
              aria-hidden="true"
            />
            <input
              id="city-search"
              type="text"
              role="combobox"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={`Currently: ${location.name}`}
              aria-autocomplete="list"
              aria-controls="city-search-listbox"
              aria-expanded={results.length > 0}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-500 hc-input"
            />
          </div>

          {isSearching && (
            <p className="mt-1 text-xs text-slate-600 hc-muted" role="status">
              Searching cities...
            </p>
          )}

          {results.length > 0 && (
            <ul
              id="city-search-listbox"
              role="listbox"
              aria-label="Matching cities"
              className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-slate-300 bg-white shadow-lg hc-surface"
            >
              {results.map((city, idx) => (
                <li key={`${city.name}-${city.latitude}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => handlePickCity(city)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-teal-50 hc-surface"
                  >
                    <span className="font-medium text-slate-900 hc-muted">
                      {city.name}
                      {city.admin1 ? `, ${city.admin1}` : ''}
                    </span>
                    <span className="text-xs text-slate-600 hc-muted">{city.country}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Quick city presets">
            {QUICK_CITIES.map((preset) => {
              const active = preset.name === location.name;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onSelectLocation(preset)}
                  aria-pressed={active}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 hc-surface'
                  }`}
                >
                  {preset.name.split(',')[0]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <label
                htmlFor="simulate-aqi-toggle"
                className="text-sm font-semibold text-slate-900 hc-muted"
              >
                Manual Severe Smog Simulation Override
              </label>
            </div>
            <input
              id="simulate-aqi-toggle"
              type="checkbox"
              checked={simulationEnabled}
              onChange={(e) => onChangeSimulatedNaqi(e.target.checked ? 455 : null)}
              className="h-4 w-4 rounded border-slate-400 text-teal-700"
            />
          </div>

          <p className="mt-1 text-xs text-slate-600 hc-muted">
            Test winter smog emergencies (e.g. Delhi NCR NAQI 450+) without waiting for a live spike.
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeSimulatedNaqi(simulatedNaqi !== null && simulatedNaqi >= 450 ? null : 455)}
              aria-pressed={simulatedNaqi !== null && simulatedNaqi >= 450}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                simulatedNaqi !== null && simulatedNaqi >= 450
                  ? 'border-rose-800 bg-rose-900 text-white'
                  : 'border-rose-300 bg-white text-rose-900 hover:bg-rose-50 hc-surface'
              }`}
            >
              {simulatedNaqi !== null && simulatedNaqi >= 450
                ? 'Exit Severe Smog Simulation'
                : 'Simulate Severe Smog (AQI 450+)'}
            </button>
          </div>

          {simulationEnabled && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="simulated-naqi-range"
                  className="text-xs font-semibold text-slate-800 hc-muted"
                >
                  Simulated Indian NAQI: <span className="font-bold">{simulatedNaqi}</span>
                </label>
                <div className="flex gap-1.5">
                  {[260, 380, 455].map((presetVal) => (
                    <button
                      key={presetVal}
                      type="button"
                      onClick={() => onChangeSimulatedNaqi(presetVal)}
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-800 hover:bg-slate-100 hc-surface"
                    >
                      {presetVal}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="simulated-naqi-range"
                type="range"
                min={30}
                max={600}
                step={5}
                value={simulatedNaqi}
                onChange={(e) => onChangeSimulatedNaqi(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
