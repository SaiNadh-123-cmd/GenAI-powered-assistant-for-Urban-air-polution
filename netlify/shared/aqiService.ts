/**
 * Open-Meteo Geocoding & Air Quality service with bounded retries and 15m TTL caching.
 */

import { AQI_CACHE_TTL_MS, FALLBACK_CITIES, HTTP_TIMEOUT_MS } from '../../shared/constants';
import {
  buildSimulatedHourly,
  calculateIndianNaqi,
  classifyNaqi,
  detectSafeWindowAndInversion,
} from '../../shared/naqi';
import type { AirQualityResponse, CitySearchResult, HourlyAQIReading } from '../../shared/types';
import { TTLLRUCache } from './cache';
import { logWarning } from './logger';

interface OpenMeteoGeoRow {
  name?: unknown;
  admin1?: unknown;
  country?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  timezone?: unknown;
}

interface OpenMeteoHourlyBlock {
  time?: unknown[];
  pm2_5?: unknown[];
  pm10?: unknown[];
  nitrogen_dioxide?: unknown[];
  ozone?: unknown[];
  carbon_monoxide?: unknown[];
  us_aqi?: unknown[];
}

const aqiCache = new TTLLRUCache<AirQualityResponse>(256);

/** Clear the AQI telemetry cache (used by automated tests). */
export function resetAqiCache(): void {
  aqiCache.clear();
}

async function fetchJsonWithRetry(url: string, retries = 2): Promise<Record<string, unknown>> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
      return (await response.json()) as Record<string, unknown>;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream fetch failed');
}

function toNumberAt(arr: unknown[] | undefined, idx: number): number {
  const val = arr?.[idx];
  const num = Number(val ?? 0);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

function parseOpenMeteoReadings(hourly: OpenMeteoHourlyBlock): HourlyAQIReading[] {
  const times = Array.isArray(hourly.time) ? hourly.time : [];
  if (!times.length) throw new Error('Empty hourly timestamps in Open-Meteo response');

  const nowPrefix = new Date().toISOString().slice(0, 13);
  const foundIdx = times.findIndex((ts) => String(ts) >= nowPrefix);
  const startIdx = foundIdx < 0 ? 0 : foundIdx;

  const readings: HourlyAQIReading[] = [];
  for (let idx = startIdx; idx < Math.min(times.length, startIdx + 24); idx += 1) {
    const pm25 = toNumberAt(hourly.pm2_5, idx);
    const pm10 = toNumberAt(hourly.pm10, idx);
    const no2 = toNumberAt(hourly.nitrogen_dioxide, idx);
    const o3 = toNumberAt(hourly.ozone, idx);
    const coUg = toNumberAt(hourly.carbon_monoxide, idx);
    const { naqi, category } = calculateIndianNaqi(pm25, pm10, no2, o3, coUg);
    readings.push({
      time: String(times[idx]),
      pm2_5: Number(pm25.toFixed(1)),
      pm10: Number(pm10.toFixed(1)),
      nitrogen_dioxide: Number(no2.toFixed(1)),
      ozone: Number(o3.toFixed(1)),
      carbon_monoxide_ug: Number(coUg.toFixed(1)),
      us_aqi: Math.round(toNumberAt(hourly.us_aqi, idx)),
      naqi,
      naqi_category: category,
    });
  }
  return readings;
}

function formatAirQualityPayload(params: {
  locationName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isSimulated: boolean;
  readings: HourlyAQIReading[];
  overrideNaqi?: number;
}): AirQualityResponse {
  const current = params.readings[0];
  const computed = calculateIndianNaqi(
    current.pm2_5,
    current.pm10,
    current.nitrogen_dioxide,
    current.ozone,
    current.carbon_monoxide_ug,
  );
  const finalNaqi = params.overrideNaqi ?? computed.naqi;
  const { safe_window, inversion_peak } = detectSafeWindowAndInversion(params.readings);

  return {
    location_name: params.locationName,
    latitude: params.latitude,
    longitude: params.longitude,
    timezone: params.timezone,
    is_simulated: params.isSimulated,
    current_naqi: finalNaqi,
    current_category: classifyNaqi(finalNaqi),
    dominant_pollutant: computed.dominant,
    us_aqi: current.us_aqi,
    current_pollutants: {
      pm2_5: current.pm2_5,
      pm10: current.pm10,
      nitrogen_dioxide: current.nitrogen_dioxide,
      ozone: current.ozone,
      carbon_monoxide_ug: current.carbon_monoxide_ug,
    },
    safe_window,
    inversion_peak,
    hourly_forecast: params.readings,
    cached: false,
  };
}

/** Search matching cities via Open-Meteo Geocoding with local Indian city fallback. */
export async function searchCities(query: string): Promise<CitySearchResult[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleaned)}&count=6&language=en&format=json`;
  try {
    const payload = await fetchJsonWithRetry(url);
    const rows = Array.isArray(payload.results) ? (payload.results as OpenMeteoGeoRow[]) : [];
    return rows
      .filter(
        (row) => Boolean(row.name) && row.latitude !== undefined && row.longitude !== undefined,
      )
      .map((row) => ({
        name: String(row.name),
        admin1: row.admin1 ? String(row.admin1) : null,
        country: String(row.country ?? ''),
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        timezone: String(row.timezone ?? 'Asia/Kolkata'),
      }));
  } catch (err) {
    logWarning('geocoding_fallback', err instanceof Error ? err.message : 'network error');
    const qLower = cleaned.toLowerCase();
    return FALLBACK_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(qLower) || Boolean(c.admin1?.toLowerCase().includes(qLower)),
    );
  }
}

async function fetchLiveOrFallbackAqi(
  locationName: string,
  latitude: number,
  longitude: number,
): Promise<AirQualityResponse> {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,us_aqi&forecast_days=2&timezone=auto`;
  try {
    const payload = await fetchJsonWithRetry(url);
    const hourly = payload.hourly as OpenMeteoHourlyBlock | undefined;
    if (!hourly || typeof hourly !== 'object') throw new Error('Missing hourly block');
    return formatAirQualityPayload({
      locationName,
      latitude,
      longitude,
      timezone: String(payload.timezone ?? 'Asia/Kolkata'),
      isSimulated: false,
      readings: parseOpenMeteoReadings(hourly),
    });
  } catch (err) {
    logWarning('aqi_fallback', err instanceof Error ? err.message : 'network error');
    return formatAirQualityPayload({
      locationName,
      latitude,
      longitude,
      timezone: 'Asia/Kolkata',
      isSimulated: true,
      readings: buildSimulatedHourly(185),
    });
  }
}

/** Fetch live or simulated Indian NAQI telemetry with 15-minute coordinate caching. */
export async function getAirQuality(
  locationName: string,
  latitude: number,
  longitude: number,
  simulatedNaqi: number | null,
): Promise<AirQualityResponse> {
  const simKey = simulatedNaqi === null ? 'live' : String(simulatedNaqi);
  const cacheKey = `aqi:${latitude.toFixed(2)}:${longitude.toFixed(2)}:${simKey}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return { ...cached, location_name: locationName, cached: true };

  const result =
    simulatedNaqi !== null
      ? formatAirQualityPayload({
          locationName,
          latitude,
          longitude,
          timezone: 'Asia/Kolkata',
          isSimulated: true,
          readings: buildSimulatedHourly(simulatedNaqi),
          overrideNaqi: simulatedNaqi,
        })
      : await fetchLiveOrFallbackAqi(locationName, latitude, longitude);

  aqiCache.set(cacheKey, result, AQI_CACHE_TTL_MS);
  return result;
}
