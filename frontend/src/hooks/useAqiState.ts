import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAirQuality } from '../services/api';
import type { AirQualityResponse, SelectedLocation } from '../types';

/** Return contract for live or simulated air quality state. */
export interface UseAqiStateReturn {
  airQuality: AirQualityResponse | null;
  setAirQuality: (aq: AirQualityResponse | null) => void;
  aqiLoading: boolean;
  aqiError: string | null;
  loadAirQuality: () => Promise<void>;
}

/** Fetch and cache live or simulated air quality telemetry with AbortController. */
export function useAqiState(
  location: SelectedLocation,
  simulatedNaqi: number | null,
): UseAqiStateReturn {
  const [airQuality, setAirQuality] = useState<AirQualityResponse | null>(null);
  const [aqiLoading, setAqiLoading] = useState(true);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadAirQuality = useCallback(async (): Promise<void> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAqiLoading(true);
    setAqiError(null);
    try {
      const snapshot = await fetchAirQuality(
        {
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
        },
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setAirQuality(snapshot);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
        setAqiError((err as Error).message || 'Could not load air quality data.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setAqiLoading(false);
      }
    }
  }, [location, simulatedNaqi]);

  useEffect(() => {
    void loadAirQuality();
    return () => abortRef.current?.abort();
  }, [loadAirQuality]);

  return { airQuality, setAirQuality, aqiLoading, aqiError, loadAirQuality };
}
