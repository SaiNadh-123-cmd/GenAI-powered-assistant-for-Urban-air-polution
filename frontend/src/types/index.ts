export type PersonaType = 'family' | 'community';

export type VulnerableMember = 'children' | 'elderly' | 'respiratory_sensitivity';

export type HomeType = 'apartment' | 'independent_house' | 'hostel_pg';

export type CommuteMode = 'petrol_car' | 'two_wheeler' | 'metro_bus' | 'wfh';

export type BudgetTier = 'zero_cost' | 'low_cost' | 'purifier_enabled';

export type LanguagePreference = 'standard_english' | 'simple_plain' | 'hinglish';

export type NAQICategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe';

export interface SelectedLocation {
  name: string;
  latitude: number;
  longitude: number;
}

export interface CitySearchResult {
  name: string;
  admin1: string | null;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface PollutantSnapshot {
  pm2_5: number;
  pm10: number;
  nitrogen_dioxide: number;
  ozone: number;
  carbon_monoxide_ug: number;
}

export interface HourlyAQIReading {
  time: string;
  pm2_5: number;
  pm10: number;
  nitrogen_dioxide: number;
  ozone: number;
  carbon_monoxide_ug: number;
  us_aqi: number;
  naqi: number;
  naqi_category: NAQICategory;
}

export interface SafeWindow {
  start_time: string;
  end_time: string;
  avg_pm2_5: number;
  avg_naqi: number;
  naqi_category: NAQICategory;
  advisory: string;
}

export interface InversionPeak {
  peak_time: string;
  peak_pm2_5: number;
  peak_naqi: number;
  reason: string;
}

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

export interface UserProfile {
  persona: PersonaType;
  vulnerable_members: VulnerableMember[];
  home_type: HomeType;
  commute_mode: CommuteMode;
  budget_tier: BudgetTier;
  language: LanguagePreference;
  household_notes: string;
}

export interface RoutineBlock {
  period: 'Morning' | 'Afternoon' | 'Evening' | 'Night';
  time_window: string;
  title: string;
  action: string;
  why_it_helps: string;
}

export interface IAQHack {
  title: string;
  description: string;
  estimated_cost_inr: string;
  budget_tier: BudgetTier;
  why_it_works: string;
}

export interface SustainableAlternative {
  habit_area: string;
  current_habit: string;
  recommended_swap: string;
  impact_note: string;
}

export interface CommunityActionCard {
  carpool_plan: string;
  school_recess_advisory: string;
  dust_suppression_notice: string;
}

export interface ActionPlanContent {
  summary: string;
  daily_routine: RoutineBlock[];
  iaq_hacks: IAQHack[];
  sustainable_alternatives: SustainableAlternative[];
  community_action_card: CommunityActionCard | null;
  recommended_action_ids: string[];
}

export interface ActionPlanResponse {
  plan: ActionPlanContent;
  source: 'gemini' | 'deterministic_fallback';
  model_used: string;
  cached: boolean;
  medical_disclaimer: string;
  air_quality: AirQualityResponse;
}

export interface ImpactActionCatalogItem {
  id: string;
  title: string;
  category: 'indoor' | 'commute' | 'household' | 'community';
  description: string;
  budget_tier: BudgetTier;
  formula_summary: string;
  source_citation: string;
}

export interface ImpactBreakdownItem {
  action_id: string;
  title: string;
  co2_avoided_kg_week: number;
  pm25_reduction_pct: number;
  monthly_savings_inr: number;
  formula_used: string;
  source_citation: string;
}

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

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  whyItMatters?: string[];
  source?: 'gemini' | 'deterministic_fallback';
}

export interface ChatResponse {
  answer: string;
  why_it_matters: string[];
  source: 'gemini' | 'deterministic_fallback';
  medical_disclaimer: string;
}

export type TextScale = 'sm' | 'md' | 'lg';
