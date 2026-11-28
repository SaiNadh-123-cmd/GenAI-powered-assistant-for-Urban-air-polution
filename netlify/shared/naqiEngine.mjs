/**
 * Deterministic Indian CPCB NAQI engine, inversion-window detector, and Open-Meteo client.
 */

import {
  AQI_CACHE_TTL_MS,
  CO_MG_BREAKPOINTS,
  FALLBACK_CITIES,
  HTTP_TIMEOUT_MS,
  NO2_BREAKPOINTS,
  O3_BREAKPOINTS,
  PM10_BREAKPOINTS,
  PM25_BREAKPOINTS,
  WINTER_DIURNAL_FACTORS,
} from './constants.mjs';
import { TTLLRUCache } from './security.mjs';

const aqiCache = new TTLLRUCache(256);

export function resetAqiCache() {
  aqiCache.clear();
}

function computeSubIndex(concentration, breakpoints) {
  const value = Math.max(0, Number(concentration) || 0);
  for (const [bLo, bHi, iLo, iHi] of breakpoints) {
    if (value <= bHi) {
      return Math.round(((iHi - iLo) / (bHi - bLo)) * (value - bLo) + iLo);
    }
  }
  const [bLo, bHi, iLo, iHi] = breakpoints[breakpoints.length - 1];
  const slope = (iHi - iLo) / (bHi - bLo);
  return Math.min(999, Math.round(iHi + slope * (value - bHi)));
}

export function classifyNaqi(naqi) {
  if (naqi <= 50) return 'Good';
  if (naqi <= 100) return 'Satisfactory';
  if (naqi <= 200) return 'Moderate';
  if (naqi <= 300) return 'Poor';
  if (naqi <= 400) return 'Very Poor';
  return 'Severe';
}

export function calculateIndianNaqi(pm25, pm10 = 0, no2 = 0, o3 = 0, coUg = 0) {
  const coMg = Math.max(0, coUg) / 1000;
  const subIndices = {
    'PM2.5': computeSubIndex(pm25, PM25_BREAKPOINTS),
    PM10: computeSubIndex(pm10, PM10_BREAKPOINTS),
    NO2: computeSubIndex(no2, NO2_BREAKPOINTS),
    O3: computeSubIndex(o3, O3_BREAKPOINTS),
    CO: computeSubIndex(coMg, CO_MG_BREAKPOINTS),
  };
  let dominant = 'PM2.5';
  let highest = -1;
  for (const [pollutant, indexValue] of Object.entries(subIndices)) {
    if (indexValue > highest) {
      highest = indexValue;
      dominant = pollutant;
    }
  }
  return { naqi: highest, category: classifyNaqi(highest), dominant };
}

function pm25ForTargetNaqi(targetNaqi) {
  const target = Math.max(0, Math.min(999, targetNaqi));
  for (const [bLo, bHi, iLo, iHi] of PM25_BREAKPOINTS) {
    if (target <= iHi) {
      if (target <= iLo && bLo === 0) return Number(((target / iHi) * bHi).toFixed(1));
      const ratio = Math.max(0, (target - iLo) / (iHi - iLo));
      return Number((bLo + ratio * (bHi - bLo)).toFixed(1));
    }
  }
  const [bLo, bHi, iLo, iHi] = PM25_BREAKPOINTS[PM25_BREAKPOINTS.length - 1];
  return Number((bHi + (target - iHi) / ((iHi - iLo) / (bHi - bLo))).toFixed(1));
}

function extractHour(isoTime) {
  const tIdx = isoTime.indexOf('T');
  const part = tIdx >= 0 ? isoTime.slice(tIdx + 1, tIdx + 3) : isoTime.slice(0, 2);
  const parsed = Number.parseInt(part, 10);
  return Number.isNaN(parsed) ? 12 : parsed;
}

function addOneHourLabel(isoTime) {
  const dt = new Date(isoTime);
  if (Number.isNaN(dt.getTime())) return isoTime;
  dt.setHours(dt.getHours() + 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function buildSafeWindowAdvisory(category, startTime, endTime) {
  if (category === 'Good' || category === 'Satisfactory') {
    return `Best 2-hour window (${startTime} to ${endTime}): air mixing is strongest; safe for brief outdoor errands and cross-ventilation.`;
  }
  if (category === 'Moderate') {
    return `Relative safest window (${startTime} to ${endTime}): open windows briefly (15-20 min) for CO2 flushing while sensitive groups keep outdoor exertion light.`;
  }
  return `Least polluted 2-hour slot (${startTime} to ${endTime}), though still ${category}: avoid outdoor exercise; keep ventilation brief and run filtration/wet-mopping right after.`;
}

function buildInversionReason(peakTime, peakNaqi) {
  const hour = extractHour(peakTime);
  if (hour >= 5 && hour <= 9) {
    return `Peak NAQI ${peakNaqi} around ${peakTime}: morning thermal inversion lid traps overnight vehicular, heating, and dust emissions close to ground level.`;
  }
  if (hour >= 19 || hour <= 4) {
    return `Peak NAQI ${peakNaqi} around ${peakTime}: rapid radiative cooling builds a shallow nocturnal boundary layer, concentrating evening traffic and biomass smoke.`;
  }
  return `Peak NAQI ${peakNaqi} around ${peakTime}: low wind dispersion causes localized particulate accumulation.`;
}

function detectSafeWindowAndInversion(hourly) {
  const slice = hourly.slice(0, 24);
  if (!slice.length) {
    return {
      safe_window: {
        start_time: '14:00',
        end_time: '16:00',
        avg_pm2_5: 45,
        avg_naqi: 75,
        naqi_category: 'Satisfactory',
        advisory: 'Prefer brief mid-afternoon ventilation when boundary layer mixing peaks.',
      },
      inversion_peak: {
        peak_time: '07:00',
        peak_pm2_5: 110,
        peak_naqi: 268,
        reason: 'Early morning winter thermal inversion traps ground-level emissions.',
      },
    };
  }
  if (slice.length === 1) {
    const only = slice[0];
    return {
      safe_window: {
        start_time: only.time,
        end_time: only.time,
        avg_pm2_5: Number(only.pm2_5.toFixed(1)),
        avg_naqi: only.naqi,
        naqi_category: only.naqi_category,
        advisory: `Least polluted slot (${only.time}): keep outdoor exposure brief.`,
      },
      inversion_peak: {
        peak_time: only.time,
        peak_pm2_5: Number(only.pm2_5.toFixed(1)),
        peak_naqi: only.naqi,
        reason: `Peak NAQI ${only.naqi} around ${only.time}: low atmospheric dispersion.`,
      },
    };
  }

  let bestIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;
  for (let idx = 0; idx < slice.length - 1; idx += 1) {
    const pairAvg = (slice[idx].pm2_5 + slice[idx + 1].pm2_5) / 2;
    const hr = extractHour(slice[idx].time);
    const daytimeTie = Math.abs(pairAvg - bestAvg) < 0.5 && hr >= 11 && hr <= 16;
    if (pairAvg < bestAvg - 0.5 || daytimeTie) {
      bestAvg = pairAvg;
      bestIdx = idx;
    }
  }
  const wStart = slice[bestIdx];
  const wEnd = slice[bestIdx + 1];
  const avgNaqi = Math.round((wStart.naqi + wEnd.naqi) / 2);
  const avgCat = classifyNaqi(avgNaqi);
  const endDisplay = addOneHourLabel(wEnd.time);

  const peakItem = slice.reduce(
    (best, cur) => (cur.naqi > best.naqi || (cur.naqi === best.naqi && cur.pm2_5 > best.pm2_5) ? cur : best),
    slice[0],
  );

  return {
    safe_window: {
      start_time: wStart.time,
      end_time: endDisplay,
      avg_pm2_5: Number(bestAvg.toFixed(1)),
      avg_naqi: avgNaqi,
      naqi_category: avgCat,
      advisory: buildSafeWindowAdvisory(avgCat, wStart.time, endDisplay),
    },
    inversion_peak: {
      peak_time: peakItem.time,
      peak_pm2_5: Number(peakItem.pm2_5.toFixed(1)),
      peak_naqi: peakItem.naqi,
      reason: buildInversionReason(peakItem.time, peakItem.naqi),
    },
  };
}

function buildSimulatedHourly(targetNaqi) {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const basePm25 = pm25ForTargetNaqi(targetNaqi);
  const currentFactor = WINTER_DIURNAL_FACTORS[now.getHours()] || 1;
  const pad = (n) => String(n).padStart(2, '0');
  const readings = [];

  for (let offset = 0; offset < 24; offset += 1) {
    const ts = new Date(now.getTime() + offset * 3600 * 1000);
    const factor = (WINTER_DIURNAL_FACTORS[ts.getHours()] || 1) / currentFactor;
    const pm25 = Number(Math.max(5, basePm25 * factor).toFixed(1));
    const pm10 = Number((pm25 * 1.55).toFixed(1));
    const no2 = Number(Math.min(260, 28 + pm25 * 0.25).toFixed(1));
    const o3 = Number((35 + (ts.getHours() >= 12 && ts.getHours() <= 16 ? 22 : 4)).toFixed(1));
    const coUg = Number((650 + pm25 * 8.5).toFixed(1));
    const { naqi, category } = calculateIndianNaqi(pm25, pm10, no2, o3, coUg);
    const timeStr = `${ts.getFullYear()}-${pad(ts.getMonth() + 1)}-${pad(ts.getDate())}T${pad(ts.getHours())}:00`;
    readings.push({
      time: timeStr,
      pm2_5: pm25,
      pm10,
      nitrogen_dioxide: no2,
      ozone: o3,
      carbon_monoxide_ug: coUg,
      us_aqi: Math.min(500, Math.round(naqi * 0.92)),
      naqi,
      naqi_category: category,
    });
  }
  return readings;
}

function formatAirQualityPayload({ locationName, latitude, longitude, timezone, isSimulated, readings, overrideNaqi }) {
  const current = readings[0];
  const computed = calculateIndianNaqi(
    current.pm2_5,
    current.pm10,
    current.nitrogen_dioxide,
    current.ozone,
    current.carbon_monoxide_ug,
  );
  const finalNaqi = overrideNaqi ?? computed.naqi;
  const { safe_window, inversion_peak } = detectSafeWindowAndInversion(readings);
  return {
    location_name: locationName,
    latitude,
    longitude,
    timezone,
    is_simulated: isSimulated,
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
    hourly_forecast: readings,
    cached: false,
  };
}

async function fetchJsonWithRetry(url, retries = 2) {
  let lastError = null;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
      if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export async function searchCities(query) {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleaned)}&count=6&language=en&format=json`;
  try {
    const payload = await fetchJsonWithRetry(url);
    const results = Array.isArray(payload.results) ? payload.results : [];
    return results
      .filter((item) => item?.name && item.latitude !== undefined && item.longitude !== undefined)
      .map((item) => ({
        name: String(item.name),
        admin1: item.admin1 ? String(item.admin1) : null,
        country: String(item.country ?? ''),
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        timezone: String(item.timezone ?? 'Asia/Kolkata'),
      }));
  } catch (err) {
    console.warn('Geocoding fallback triggered:', err instanceof Error ? err.message : 'network error');
    const qLower = cleaned.toLowerCase();
    return FALLBACK_CITIES.filter(
      (city) => city.name.toLowerCase().includes(qLower) || (city.admin1 && city.admin1.toLowerCase().includes(qLower)),
    );
  }
}

export async function getAirQuality(locationName, latitude, longitude, simulatedNaqi) {
  const simKey = simulatedNaqi === null || simulatedNaqi === undefined ? 'live' : String(simulatedNaqi);
  const cacheKey = `aqi:${latitude.toFixed(2)}:${longitude.toFixed(2)}:${simKey}`;
  const cached = aqiCache.get(cacheKey);
  if (cached) return { ...cached, location_name: locationName, cached: true };

  if (simulatedNaqi !== null && simulatedNaqi !== undefined) {
    const result = formatAirQualityPayload({
      locationName,
      latitude,
      longitude,
      timezone: 'Asia/Kolkata',
      isSimulated: true,
      readings: buildSimulatedHourly(simulatedNaqi),
      overrideNaqi: simulatedNaqi,
    });
    aqiCache.set(cacheKey, result, AQI_CACHE_TTL_MS);
    return result;
  }

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&hourly=pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,us_aqi&forecast_days=2&timezone=auto`;
  try {
    const payload = await fetchJsonWithRetry(url);
    const hourly = payload?.hourly;
    if (!hourly || !Array.isArray(hourly.time) || !hourly.time.length) {
      throw new Error('Invalid Open-Meteo payload');
    }
    const nowPrefix = new Date().toISOString().slice(0, 13);
    const foundIdx = hourly.time.findIndex((ts) => String(ts) >= nowPrefix);
    const startIdx = foundIdx < 0 ? 0 : foundIdx;

    const readings = [];
    for (let idx = startIdx; idx < Math.min(hourly.time.length, startIdx + 24); idx += 1) {
      const pm25 = Math.max(0, Number(hourly.pm2_5?.[idx] ?? 0));
      const pm10 = Math.max(0, Number(hourly.pm10?.[idx] ?? 0));
      const no2 = Math.max(0, Number(hourly.nitrogen_dioxide?.[idx] ?? 0));
      const o3 = Math.max(0, Number(hourly.ozone?.[idx] ?? 0));
      const coUg = Math.max(0, Number(hourly.carbon_monoxide?.[idx] ?? 0));
      const { naqi, category } = calculateIndianNaqi(pm25, pm10, no2, o3, coUg);
      readings.push({
        time: String(hourly.time[idx]),
        pm2_5: Number(pm25.toFixed(1)),
        pm10: Number(pm10.toFixed(1)),
        nitrogen_dioxide: Number(no2.toFixed(1)),
        ozone: Number(o3.toFixed(1)),
        carbon_monoxide_ug: Number(coUg.toFixed(1)),
        us_aqi: Math.max(0, Math.round(Number(hourly.us_aqi?.[idx] ?? 0))),
        naqi,
        naqi_category: category,
      });
    }
    const result = formatAirQualityPayload({
      locationName,
      latitude,
      longitude,
      timezone: String(payload.timezone ?? 'Asia/Kolkata'),
      isSimulated: false,
      readings,
    });
    aqiCache.set(cacheKey, result, AQI_CACHE_TTL_MS);
    return result;
  } catch (err) {
    console.warn('Open-Meteo AQI fallback triggered:', err instanceof Error ? err.message : 'network error');
    const fallbackResult = formatAirQualityPayload({
      locationName,
      latitude,
      longitude,
      timezone: 'Asia/Kolkata',
      isSimulated: true,
      readings: buildSimulatedHourly(185),
    });
    aqiCache.set(cacheKey, fallbackResult, AQI_CACHE_TTL_MS);
    return fallbackResult;
  }
}
