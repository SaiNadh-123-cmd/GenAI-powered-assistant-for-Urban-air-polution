import type { NAQICategory } from '../types';

/** Colorblind-safe badge styling and guidance per CPCB NAQI category. */
export interface NAQIVisualStyle {
  badgeClasses: string;
  barColor: string;
  shortCode: string;
  guidance: string;
}

/** Mapping from Indian CPCB NAQI category to high-contrast badge styles and guidance. */
export const NAQI_STYLE_MAP: Record<NAQICategory, NAQIVisualStyle> = {
  Good: {
    badgeClasses: 'bg-emerald-800 text-white border-emerald-900',
    barColor: 'bg-emerald-700',
    shortCode: 'GOOD',
    guidance: 'Minimal impact; normal outdoor routines and natural ventilation are safe.',
  },
  Satisfactory: {
    badgeClasses: 'bg-teal-800 text-white border-teal-900',
    barColor: 'bg-teal-600',
    shortCode: 'SATISFACTORY',
    guidance: 'Acceptable air; sensitive individuals should watch for mild irritation.',
  },
  Moderate: {
    badgeClasses: 'bg-amber-300 text-slate-950 border-amber-600',
    barColor: 'bg-amber-500',
    shortCode: 'MODERATE',
    guidance: 'Limit prolonged outdoor exertion; ventilate briefly during safest hours.',
  },
  Poor: {
    badgeClasses: 'bg-orange-700 text-white border-orange-900',
    barColor: 'bg-orange-600',
    shortCode: 'POOR',
    guidance: 'Children, elderly, and asthma-prone members should avoid outdoor exercise.',
  },
  'Very Poor': {
    badgeClasses: 'bg-red-800 text-white border-red-950',
    barColor: 'bg-red-700',
    shortCode: 'VERY POOR',
    guidance: 'Keep windows sealed except brief safe-window airing; wear N95 outdoors.',
  },
  Severe: {
    badgeClasses: 'bg-rose-950 text-white border-rose-700',
    barColor: 'bg-rose-900',
    shortCode: 'SEVERE',
    guidance: 'Public health emergency smog: stay indoors with filtration and wet-mopping.',
  },
};

/** Format an ISO timestamp or time string into a concise HH:MM label. */
export function formatHourLabel(isoTime: string): string {
  if (!isoTime) return '--:--';
  const tIndex = isoTime.indexOf('T');
  if (tIndex >= 0 && isoTime.length >= tIndex + 6) {
    return isoTime.slice(tIndex + 1, tIndex + 6);
  }
  return isoTime.slice(0, 5);
}
