/**
 * Pure deterministic Indian CPCB NAQI engine, winter thermal-inversion detector,
 * and timestamp formatting utilities.
 */

import {
  CO_MG_BREAKPOINTS,
  NO2_BREAKPOINTS,
  O3_BREAKPOINTS,
  PM10_BREAKPOINTS,
  PM25_BREAKPOINTS,
  WINTER_DIURNAL_FACTORS,
  type BreakpointRow,
} from './constants';
import type { HourlyAQIReading, InversionPeak, NAQICategory, SafeWindow } from './types';

const NAQI_THRESHOLDS: ReadonlyArray<readonly [number, NAQICategory]> = [
  [50, 'Good'],
  [100, 'Satisfactory'],
  [200, 'Moderate'],
  [300, 'Poor'],
  [400, 'Very Poor'],
];

/** Format an ISO timestamp or HH:MM string into a concise HH:MM label. */
export function formatHourLabel(isoTime: string): string {
  if (!isoTime) return '--:--';
  const tIndex = isoTime.indexOf('T');
  if (tIndex >= 0 && isoTime.length >= tIndex + 6) {
    return isoTime.slice(tIndex + 1, tIndex + 6);
  }
  return isoTime.slice(0, 5);
}

/** Map an integer Indian NAQI score to its official CPCB category. */
export function classifyNaqi(naqi: number): NAQICategory {
  for (const [limit, category] of NAQI_THRESHOLDS) {
    if (naqi <= limit) return category;
  }
  return 'Severe';
}

function computeSubIndex(concentration: number, breakpoints: readonly BreakpointRow[]): number {
  const value = Math.max(0, Number(concentration) || 0);
  for (const [bLo, bHi, iLo, iHi] of breakpoints) {
    if (value <= bHi) {
      return Math.round(((iHi - iLo) / (bHi - bLo)) * (value - bLo) + iLo);
    }
  }
  const [bLo, bHi, iLo, iHi] = breakpoints[breakpoints.length - 1];
  const slope = (iHi - iLo) / (bHi - bLo);
  return Math.min(999, roundClamped(iHi + slope * (value - bHi)));
}

function roundClamped(val: number): number {
  return Math.max(0, Math.round(val));
}

/** Calculate deterministic Indian CPCB NAQI, category, and dominant pollutant. */
export function calculateIndianNaqi(
  pm25: number,
  pm10 = 0,
  no2 = 0,
  o3 = 0,
  coUg = 0,
): { naqi: number; category: NAQICategory; dominant: string } {
  const coMg = Math.max(0, coUg) / 1000;
  const subIndices: Record<string, number> = {
    'PM2.5': computeSubIndex(pm25, PM25_BREAKPOINTS),
    PM10: computeSubIndex(pm10, PM10_BREAKPOINTS),
    NO2: computeSubIndex(no2, NO2_BREAKPOINTS),
    O3: computeSubIndex(o3, O3_BREAKPOINTS),
    CO: computeSubIndex(coMg, CO_MG_BREAKPOINTS),
  };
  let dominant = 'PM2.5';
  let highest = -1;
  for (const [pollutant, score] of Object.entries(subIndices)) {
    if (score > highest) {
      highest = score;
      dominant = pollutant;
    }
  }
  return { naqi: highest, category: classifyNaqi(highest), dominant };
}

/** Invert CPCB PM2.5 breakpoints to derive representative PM2.5 for simulation. */
export function pm25ForTargetNaqi(targetNaqi: number): number {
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

function extractHour(isoTime: string): number {
  const tIdx = isoTime.indexOf('T');
  const part = tIdx >= 0 ? isoTime.slice(tIdx + 1, tIdx + 3) : isoTime.slice(0, 2);
  const parsed = Number.parseInt(part, 10);
  return Number.isNaN(parsed) ? 12 : parsed;
}

function addOneHourLabel(isoTime: string): string {
  const dt = new Date(isoTime);
  if (Number.isNaN(dt.getTime())) return isoTime;
  dt.setHours(dt.getHours() + 1);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function buildSafeWindowAdvisory(category: NAQICategory, start: string, end: string): string {
  if (category === 'Good' || category === 'Satisfactory') {
    return `Best 2-hour window (${start} to ${end}): air mixing is strongest; safe for brief outdoor errands and cross-ventilation.`;
  }
  if (category === 'Moderate') {
    return `Relative safest window (${start} to ${end}): open windows briefly (15-20 min) for CO2 flushing while sensitive groups keep outdoor exertion light.`;
  }
  return `Least polluted 2-hour slot (${start} to ${end}), though still ${category}: avoid outdoor exercise; keep ventilation brief and run filtration/wet-mopping right after.`;
}

function buildInversionReason(peakTime: string, peakNaqi: number): string {
  const hour = extractHour(peakTime);
  if (hour >= 5 && hour <= 9) {
    return `Peak NAQI ${peakNaqi} around ${peakTime}: morning thermal inversion lid traps overnight vehicular, heating, and dust emissions close to ground level.`;
  }
  if (hour >= 19 || hour <= 4) {
    return `Peak NAQI ${peakNaqi} around ${peakTime}: rapid radiative cooling builds a shallow nocturnal boundary layer, concentrating evening traffic and biomass smoke.`;
  }
  return `Peak NAQI ${peakNaqi} around ${peakTime}: low wind dispersion causes localized particulate accumulation.`;
}

function findBestTwoHourIndex(slice: readonly HourlyAQIReading[]): {
  idx: number;
  avgPm25: number;
} {
  let bestIdx = 0;
  let bestAvg = Number.POSITIVE_INFINITY;
  for (let idx = 0; idx < slice.length - 1; idx += 1) {
    const pairAvg = (slice[idx].pm2_5 + slice[idx + 1].pm2_5) / 2;
    const hr = extractHour(slice[idx].time);
    const isDaytimeTie = Math.abs(pairAvg - bestAvg) < 0.5 && hr >= 11 && hr <= 16;
    if (pairAvg < bestAvg - 0.5 || isDaytimeTie) {
      bestAvg = pairAvg;
      bestIdx = idx;
    }
  }
  return { idx: bestIdx, avgPm25: bestAvg };
}

function emptyWindowFallback(): { safe_window: SafeWindow; inversion_peak: InversionPeak } {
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

function singleReadingFallback(only: HourlyAQIReading): {
  safe_window: SafeWindow;
  inversion_peak: InversionPeak;
} {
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

/** Identify the safest 2-hour ventilation window and worst inversion peak in the next 24h. */
export function detectSafeWindowAndInversion(hourly: readonly HourlyAQIReading[]): {
  safe_window: SafeWindow;
  inversion_peak: InversionPeak;
} {
  const slice = hourly.slice(0, 24);
  if (slice.length === 0) return emptyWindowFallback();
  if (slice.length === 1) return singleReadingFallback(slice[0]);

  const { idx, avgPm25 } = findBestTwoHourIndex(slice);
  const wStart = slice[idx];
  const wEnd = slice[idx + 1];
  const avgNaqi = Math.round((wStart.naqi + wEnd.naqi) / 2);
  const avgCat = classifyNaqi(avgNaqi);
  const endDisplay = addOneHourLabel(wEnd.time);
  const peakItem = slice.reduce((best, cur) => (cur.naqi > best.naqi ? cur : best), slice[0]);

  return {
    safe_window: {
      start_time: wStart.time,
      end_time: endDisplay,
      avg_pm2_5: Number(avgPm25.toFixed(1)),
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

/** Generate a realistic 24-hour winter thermal-inversion curve centered on targetNaqi. */
export function buildSimulatedHourly(targetNaqi: number, anchorDate?: Date): HourlyAQIReading[] {
  const anchor = anchorDate ? new Date(anchorDate.getTime()) : new Date();
  anchor.setMinutes(0, 0, 0);
  const basePm25 = pm25ForTargetNaqi(targetNaqi);
  const currentFactor = WINTER_DIURNAL_FACTORS[anchor.getHours()] ?? 1;
  const pad = (n: number): string => String(n).padStart(2, '0');
  const readings: HourlyAQIReading[] = [];

  for (let offset = 0; offset < 24; offset += 1) {
    const ts = new Date(anchor.getTime() + offset * 3600 * 1000);
    const factor = (WINTER_DIURNAL_FACTORS[ts.getHours()] ?? 1) / currentFactor;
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
