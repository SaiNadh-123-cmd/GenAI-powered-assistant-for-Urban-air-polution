import { FALLBACK_CITIES } from '../../../shared/constants';
import type {
  BudgetTier,
  CommuteMode,
  HomeType,
  LanguagePreference,
  SelectedLocation,
  UserProfile,
  VulnerableMember,
} from '../types';

/** Debounce delay (ms) for Open-Meteo city geocoding lookups. */
export const CITY_SEARCH_DEBOUNCE_MS = 350;

/** Default NAQI value applied by the 1-click severe smog simulation toggle. */
export const SEVERE_SMOG_SIMULATION_NAQI = 455;

/** Quick simulation NAQI preset buttons for rapid scenario testing. */
export const SIMULATION_PRESETS = [260, 380, 455] as const;

function toSelectedLocation(city: (typeof FALLBACK_CITIES)[number]): SelectedLocation {
  return {
    name: city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`,
    latitude: city.latitude,
    longitude: city.longitude,
  };
}

/** Quick-pick Indian city coordinates derived from shared fallback cities. */
export const QUICK_CITIES: readonly SelectedLocation[] = FALLBACK_CITIES.slice(0, 5).map(
  toSelectedLocation,
);

/** Default Indian metro location loaded on initial render. */
export const DEFAULT_LOCATION: SelectedLocation = QUICK_CITIES[0];

/** Default household profile on initial load. */
export const DEFAULT_PROFILE: UserProfile = {
  persona: 'family',
  vulnerable_members: ['children'],
  home_type: 'apartment',
  commute_mode: 'petrol_car',
  budget_tier: 'low_cost',
  language: 'standard_english',
  household_notes: '',
};

/** Initial Impact Simulator action selection before plan overrides arrive. */
export const DEFAULT_SELECTED_ACTION_IDS: readonly string[] = [
  'wet_mopping_draft_seal',
  'safe_window_ventilation',
  'diy_corsi_rosenthal',
  'shift_to_metro_bus',
];

/** Selectable household/community vulnerability options. */
export const VULNERABLE_OPTIONS: ReadonlyArray<{ value: VulnerableMember; label: string }> = [
  { value: 'children', label: 'Children' },
  { value: 'elderly', label: 'Elderly (60+)' },
  { value: 'respiratory_sensitivity', label: 'Asthma / Respiratory sensitivity' },
];

/** Dwelling architecture options. */
export const HOME_TYPE_OPTIONS: ReadonlyArray<{ value: HomeType; label: string }> = [
  { value: 'apartment', label: 'Apartment / High-rise' },
  { value: 'independent_house', label: 'Independent House' },
  { value: 'hostel_pg', label: 'Hostel / PG Room' },
];

/** Primary daily commute mode options. */
export const COMMUTE_MODE_OPTIONS: ReadonlyArray<{ value: CommuteMode; label: string }> = [
  { value: 'petrol_car', label: 'Petrol / Diesel Car' },
  { value: 'two_wheeler', label: 'Two-Wheeler' },
  { value: 'metro_bus', label: 'Metro / Electric Bus' },
  { value: 'wfh', label: 'Work / Study From Home' },
];

/** Budget tier options for IAQ interventions. */
export const BUDGET_TIER_OPTIONS: ReadonlyArray<{ value: BudgetTier; label: string }> = [
  { value: 'zero_cost', label: 'Zero-Cost (₹0 habits only)' },
  { value: 'low_cost', label: 'Low-Cost (<₹2,000 DIY CR Box)' },
  { value: 'purifier_enabled', label: 'Purifier-Enabled (HEPA H13)' },
];

/** Language and reading-level options. */
export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: LanguagePreference; label: string }> = [
  { value: 'standard_english', label: 'Standard English' },
  { value: 'simple_plain', label: 'Simple Plain Language' },
  { value: 'hinglish', label: 'Hinglish / Hindi-English' },
];

/** Suggested starter prompts for the grounded Smog Q&A assistant. */
export const STARTER_CHAT_PROMPTS: readonly string[] = [
  'When is the safest time to open windows today?',
  'How can I cut indoor PM2.5 on my current budget?',
  'Why does my commute choice affect morning smog?',
];
