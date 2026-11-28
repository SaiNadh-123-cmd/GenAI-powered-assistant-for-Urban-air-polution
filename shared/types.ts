/**
 * Shared domain contracts imported by both frontend React components
 * and Netlify serverless handlers (Single Source of Truth).
 */

/** Selectable application persona mode. */
export type PersonaType = 'family' | 'community';

/** Household or community vulnerability categories. */
export type VulnerableMember = 'children' | 'elderly' | 'respiratory_sensitivity';

/** Dwelling architecture influencing outdoor smog infiltration. */
export type HomeType = 'apartment' | 'independent_house' | 'hostel_pg';

/** Primary daily commute mode. */
export type CommuteMode = 'petrol_car' | 'two_wheeler' | 'metro_bus' | 'wfh';

/** Budget tier constraining indoor air quality recommendations. */
export type BudgetTier = 'zero_cost' | 'low_cost' | 'purifier_enabled';

/** Preferred language and reading-level style. */
export type LanguagePreference = 'standard_english' | 'simple_plain' | 'hinglish';

/** Official Indian CPCB National Air Quality Index categories. */
export type NAQICategory = 'Good' | 'Satisfactory' | 'Moderate' | 'Poor' | 'Very Poor' | 'Severe';

/** Selected city coordinates and label. */
export interface SelectedLocation {
  name: string;
  latitude: number;
  longitude: number;
}

/** Geocoding candidate returned by city search. */
export interface CitySearchResult extends SelectedLocation {
  admin1: string | null;
  country: string;
  timezone: string;
}

/** Current pollutant concentration snapshot. */
export interface PollutantSnapshot {
  pm2_5: number;
  pm10: number;
  nitrogen_dioxide: number;
  ozone: number;
  carbon_monoxide_ug: number;
}

/** Hourly pollutant reading paired with deterministic Indian NAQI. */
export interface HourlyAQIReading extends PollutantSnapshot {
  time: string;
  us_aqi: number;
  naqi: number;
  naqi_category: NAQICategory;
}

/** Lowest-pollution consecutive 2-hour window in the next 24 hours. */
export interface SafeWindow {
  start_time: string;
  end_time: string;
  avg_pm2_5: number;
  avg_naqi: number;
  naqi_category: NAQICategory;
  advisory: string;
}

/** Worst thermal-inversion peak hour detected in the next 24 hours. */
export interface InversionPeak {
  peak_time: string;
  peak_pm2_5: number;
  peak_naqi: number;
  reason: string;
}

/** Complete live or simulated air-quality telemetry payload. */
export interface AirQualityResponse {
  location_name: string;
  latitude: number;
  longitude: number;
  timezone: string;
  is_simulated: boolean;
  current_naqi: number;
  current_category: NAQICategory;
  dominant_pollutant: string;
  us_aqi: number;
  current_pollutants: PollutantSnapshot;
  safe_window: SafeWindow;
  inversion_peak: InversionPeak;
  hourly_forecast: HourlyAQIReading[];
  cached: boolean;
}

/** User context intake profile. */
export interface UserProfile {
  persona: PersonaType;
  vulnerable_members: VulnerableMember[];
  home_type: HomeType;
  commute_mode: CommuteMode;
  budget_tier: BudgetTier;
  language: LanguagePreference;
  household_notes: string;
}

/** Time-blocked daily routine item. */
export interface RoutineBlock {
  period: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  time_window: string;
  title: string;
  action: string;
  why_it_helps: string;
}

/** Budget-filtered indoor air quality intervention. */
export interface IAQHack {
  title: string;
  description: string;
  estimated_cost_inr: string;
  budget_tier: BudgetTier;
  why_it_works: string;
}

/** Practical low-emission habit swap. */
export interface SustainableAlternative {
  habit_area: string;
  current_habit: string;
  recommended_swap: string;
  impact_note: string;
}

/** Community/RWA coordination toolkit shown in Community mode. */
export interface CommunityActionCard {
  carpool_plan: string;
  school_recess_advisory: string;
  dust_suppression_notice: string;
}

/** Structured action plan payload returned by Gemini or fallback engine. */
export interface ActionPlanContent {
  summary: string;
  daily_routine: RoutineBlock[];
  iaq_hacks: IAQHack[];
  sustainable_alternatives: SustainableAlternative[];
  community_action_card: CommunityActionCard | null;
  recommended_action_ids: string[];
}

/** API response wrapping personalized plan, source provenance, and telemetry. */
export interface ActionPlanResponse {
  plan: ActionPlanContent;
  source: 'gemini' | 'deterministic_fallback';
  model_used: string;
  cached: boolean;
  medical_disclaimer: string;
  air_quality: AirQualityResponse;
}

/** Catalog metadata for a toggleable Direct-Impact Simulator intervention. */
export interface ImpactActionCatalogItem {
  id: string;
  title: string;
  category: 'indoor' | 'commute' | 'household' | 'community';
  description: string;
  budget_tier: BudgetTier;
  formula_summary: string;
  source_citation: string;
}

/** Full engineering spec for deterministic impact calculations. */
export interface ActionImpactSpec extends ImpactActionCatalogItem {
  co2_kg_per_base_week: number;
  pm25_reduction_frac: number;
  monthly_savings_inr: number;
  scales_with_commute_days: boolean;
}

/** Request payload for deterministic impact simulation. */
export interface ImpactRequest {
  selected_action_ids: string[];
  baseline_pm2_5: number;
  commute_days_per_week?: number;
  household_size?: number;
}

/** Per-action breakdown entry displayed in the methodology drawer. */
export interface ImpactBreakdownItem {
  action_id: string;
  title: string;
  co2_avoided_kg_week: number;
  pm25_reduction_pct: number;
  monthly_savings_inr: number;
  formula_used: string;
  source_citation: string;
}

/** Deterministic Direct-Impact Simulator response. */
export interface ImpactResponse {
  co2_avoided_kg_week: number;
  co2_avoided_kg_month: number;
  baseline_indoor_pm25: number;
  reduced_indoor_pm25: number;
  indoor_pm25_reduction_ug: number;
  indoor_pm25_reduction_pct: number;
  cigarettes_avoided_per_day: number;
  cigarettes_avoided_per_month: number;
  monthly_savings_inr: number;
  methodology_notes: string[];
  breakdown: ImpactBreakdownItem[];
}

/** Single chat turn in Smog Q&A. */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  whyItMatters?: string[];
  source?: 'gemini' | 'deterministic_fallback';
}

/** Sanitized wire format for multi-turn chat history sent to the API. */
export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

/** Grounded Smog Q&A response payload. */
export interface ChatResponse {
  answer: string;
  why_it_matters: string[];
  source: 'gemini' | 'deterministic_fallback';
  medical_disclaimer: string;
}

/** Accessibility font-size scale options. */
export type TextScale = 'sm' | 'md' | 'lg';
