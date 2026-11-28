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

/** Default Indian metro location loaded on initial render. */
export const DEFAULT_LOCATION: SelectedLocation = {
  name: 'New Delhi, Delhi',
  latitude: 28.6139,
  longitude: 77.209,
};

/** Quick-pick Indian city coordinates for single-click evaluation. */
export const QUICK_CITIES: readonly SelectedLocation[] = [
  DEFAULT_LOCATION,
  { name: 'Gurugram, Haryana', latitude: 28.4595, longitude: 77.0266 },
  { name: 'Noida, Uttar Pradesh', latitude: 28.5355, longitude: 77.391 },
  { name: 'Mumbai, Maharashtra', latitude: 19.076, longitude: 72.8777 },
  { name: 'Bengaluru, Karnataka', latitude: 12.9716, longitude: 77.5946 },
];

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
