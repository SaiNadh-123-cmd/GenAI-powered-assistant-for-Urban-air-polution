import { Search } from 'lucide-react';
import { useState } from 'react';
import { useCitySearch } from '../hooks/useCitySearch';
import type { CitySearchResult, SelectedLocation } from '../types';
import { QUICK_CITIES } from '../utils/constants';

/** Props for the Open-Meteo city search combobox and quick-pick buttons. */
export interface CitySearchInputProps {
  location: SelectedLocation;
  onSelectLocation: (loc: SelectedLocation) => void;
}

function CitySuggestionsList({
  results,
  onPickCity,
}: {
  results: CitySearchResult[];
  onPickCity: (city: CitySearchResult) => void;
}) {
  if (!results.length) return null;
  return (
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
            onClick={() => onPickCity(city)}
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
  );
}

function QuickCityPresets({
  currentName,
  onSelectLocation,
}: {
  currentName: string;
  onSelectLocation: (loc: SelectedLocation) => void;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Quick city presets">
      {QUICK_CITIES.map((preset) => {
        const active = preset.name === currentName;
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
  );
}

/** Debounced Open-Meteo city search combobox paired with Indian city presets. */
export function CitySearchInput({ location, onSelectLocation }: CitySearchInputProps) {
  const [searchText, setSearchText] = useState('');
  const { results, isSearching, clearResults } = useCitySearch(searchText);

  const handlePickCity = (city: CitySearchResult): void => {
    const label = city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`;
    onSelectLocation({ name: label, latitude: city.latitude, longitude: city.longitude });
    setSearchText('');
    clearResults();
  };

  return (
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
      <CitySuggestionsList results={results} onPickCity={handlePickCity} />
      <QuickCityPresets currentName={location.name} onSelectLocation={onSelectLocation} />
    </div>
  );
}
