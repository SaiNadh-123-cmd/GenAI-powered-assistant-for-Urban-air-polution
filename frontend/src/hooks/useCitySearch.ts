import { useEffect, useState } from 'react';
import { searchCities } from '../services/api';
import type { CitySearchResult } from '../types';
import { CITY_SEARCH_DEBOUNCE_MS } from '../utils/constants';

/** Return contract for debounced city geocoding search. */
export interface UseCitySearchReturn {
  results: CitySearchResult[];
  isSearching: boolean;
  clearResults: () => void;
}

/**
 * Search matching cities via Open-Meteo Geocoding with 350ms debounce and AbortController.
 */
export function useCitySearch(query: string): UseCitySearchReturn {
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsSearching(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const matches = await searchCities(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(matches);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, CITY_SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return { results, isSearching, clearResults: () => setResults([]) };
}
