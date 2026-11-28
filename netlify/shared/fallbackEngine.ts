/**
 * Deterministic expert fallback engine for clean-air action plans and grounded Q&A.
 */

import { formatHourLabel } from '../../shared/naqi';
import type {
  ActionPlanContent,
  AirQualityResponse,
  ChatHistoryTurn,
  ChatResponse,
  CommunityActionCard,
  IAQHack,
  RoutineBlock,
  SustainableAlternative,
  UserProfile,
} from '../../shared/types';
import { getMedicalDisclaimer } from '../../shared/validation';
import { buildZeroCostHacks, LOW_COST_HACKS, PURIFIER_HACKS } from './fallbackData';

function selectIaqHacks(profile: UserProfile): IAQHack[] {
  const zeroHacks = buildZeroCostHacks(profile.language);
  if (profile.budget_tier === 'zero_cost') return zeroHacks;
  if (profile.budget_tier === 'low_cost') return [zeroHacks[0], ...LOW_COST_HACKS];
  return [...PURIFIER_HACKS, zeroHacks[0]];
}

function selectRecommendedActionIds(profile: UserProfile): string[] {
  const ids = ['wet_mopping_draft_seal', 'safe_window_ventilation', 'kitchen_exhaust_no_incense'];
  if (profile.budget_tier === 'low_cost') ids.push('diy_corsi_rosenthal');
  if (profile.budget_tier === 'purifier_enabled') ids.push('hepa_purifier_auto');
  if (profile.commute_mode === 'petrol_car' || profile.commute_mode === 'two_wheeler') {
    ids.push('shift_to_metro_bus');
  } else if (profile.commute_mode === 'wfh') {
    ids.push('wfh_severe_smog_days');
  }
  if (profile.persona === 'community')
    ids.push('neighbourhood_carpool', 'no_biomass_waste_burning');
  return ids;
}

function buildPlanSummary(
  profile: UserProfile,
  aq: AirQualityResponse,
  safeRange: string,
  peakTime: string,
): string {
  if (profile.language === 'hinglish') {
    return `${aq.location_name} mein abhi NAQI ${aq.current_naqi} (${aq.current_category}) hai aur PM2.5 ${aq.current_pollutants.pm2_5} µg/m³ hai. Sabse safe 2-ghante ki window ${safeRange} hai; baaki samay khidkiyan band rakhein.`;
  }
  if (profile.language === 'simple_plain') {
    return `Air quality in ${aq.location_name} is ${aq.current_category} (NAQI ${aq.current_naqi}). Stay indoors around peak smog at ${peakTime}, and open windows briefly only between ${safeRange}.`;
  }
  return `${aq.location_name} is currently at NAQI ${aq.current_naqi} (${aq.current_category}; PM2.5 ${aq.current_pollutants.pm2_5} µg/m³). Thermal inversion peaks near ${peakTime}, while the safest 2-hour window is ${safeRange}.`;
}

function buildDailyRoutine(
  aq: AirQualityResponse,
  safeRange: string,
  peakTime: string,
): RoutineBlock[] {
  return [
    {
      period: 'Morning',
      time_window: `06:00-10:30 (Peak ~${peakTime})`,
      title: 'Lock Out Thermal Inversion Smog',
      action: `Keep all windows sealed around ${peakTime} inversion peak. Shift morning walks indoors and wear a snug N95 if commuting.`,
      why_it_helps:
        'Cold morning air traps overnight emissions near ground level; sealing indoors avoids breathing the highest PM2.5 spike.',
    },
    {
      period: 'Afternoon',
      time_window: safeRange,
      title: 'Safest 2-Hour Ventilation Window',
      action: `Open opposite windows for 15-20 minutes during ${safeRange} (forecast PM2.5 ~${aq.safe_window.avg_pm2_5} µg/m³) to flush indoor CO2, then wet mop.`,
      why_it_helps:
        'Solar warming lifts the boundary layer in this 2-hour slot, dispersing smog so you can refresh indoor air.',
    },
    {
      period: 'Evening',
      time_window: '17:30-21:00',
      title: 'Pre-Inversion Seal & Clean Cooking',
      action:
        'Close windows before 17:30 as cooling starts. Run kitchen exhaust during cooking and activate bedroom filtration.',
      why_it_helps:
        'Evening rush-hour emissions coincide with sunset cooling; sealing early and venting cooking smoke cuts combined exposure.',
    },
    {
      period: 'Night',
      time_window: '21:00-06:00',
      title: 'Clean-Air Sleep Sanctuary',
      action:
        'Seal bedroom door gaps with a draft stopper, avoid all indoor incense/coils, and run bedroom filtration overnight.',
      why_it_helps:
        'Humans spend 7-8 hours sleeping; keeping a single bedroom sealed and filtered cuts 24-hour inhaled PM2.5 dose dramatically.',
    },
  ];
}

function buildSustainableSwaps(profile: UserProfile): SustainableAlternative[] {
  const highEmissionCommute =
    profile.commute_mode === 'petrol_car' || profile.commute_mode === 'two_wheeler';
  return [
    {
      habit_area: 'Daily Commute',
      current_habit: `Primary mode: ${profile.commute_mode.replace('_', ' ')}`,
      recommended_swap: highEmissionCommute
        ? 'Shift 3-5 days/week to Metro/EV bus or start a 3-family neighbourhood carpool'
        : 'Batch local errands into a single afternoon trip during the 2-hr safe window',
      impact_note: 'Cuts ~9.5 to 14.2 kg CO₂/week and reduces morning kerbside NO₂ exposure.',
    },
    {
      habit_area: 'Household Habits & Waste',
      current_habit: 'Dry sweeping, indoor incense/coils, or mixed waste disposal',
      recommended_swap:
        'Switch to wet mopping, electric vaporizer/mosquito net, and wet/dry waste segregation so leaves are not burned',
      impact_note: 'Prevents indoor particulate spikes and local open-burning plumes.',
    },
  ];
}

function buildCommunityCard(aq: AirQualityResponse, safeRange: string): CommunityActionCard {
  return {
    carpool_plan: `Organize a 3-family school/office carpool WhatsApp group for ${aq.location_name} blocks departing 07:45-08:30, cutting solo morning vehicles by up to 66%.`,
    school_recess_advisory: `At NAQI ${aq.current_naqi} (${aq.current_category}), request local schools/RWA clubs to move morning assembly and sports indoors and limit outdoor recess to ${safeRange} only if NAQI drops below 200.`,
    dust_suppression_notice: `RWA NOTICE (${aq.location_name}): Due to ${aq.current_category} air quality (NAQI ${aq.current_naqi}), dry sweeping and leaf/trash burning are suspended immediately. Security & housekeeping teams must sprinkle water on driveways before sweeping and enforce idle-off rules at gates.`,
  };
}

/** Build a complete, grounded deterministic action plan without calling an LLM. */
export function generateFallbackPlan(
  profile: UserProfile,
  aq: AirQualityResponse,
): ActionPlanContent {
  const safeRange = `${formatHourLabel(aq.safe_window.start_time)}-${formatHourLabel(aq.safe_window.end_time)}`;
  const peakTime = formatHourLabel(aq.inversion_peak.peak_time);

  return {
    summary: buildPlanSummary(profile, aq, safeRange, peakTime),
    daily_routine: buildDailyRoutine(aq, safeRange, peakTime),
    iaq_hacks: selectIaqHacks(profile),
    sustainable_alternatives: buildSustainableSwaps(profile),
    community_action_card:
      profile.persona === 'community' ? buildCommunityCard(aq, safeRange) : null,
    recommended_action_ids: selectRecommendedActionIds(profile),
  };
}

function buildContinuityNote(history: readonly ChatHistoryTurn[]): string {
  const previousUserTurn = [...history].reverse().find((turn) => turn.role === 'user');
  return previousUserTurn
    ? ` Building on your earlier note ("${previousUserTurn.content.slice(0, 80)}"),`
    : '';
}

function buildTopicAnswer(
  question: string,
  profile: UserProfile,
  aq: AirQualityResponse,
  safeRange: string,
  peakTime: string,
  continuity: string,
): { answer: string; why_it_matters: string[] } {
  const prefix = continuity ? 'Building on your prior context: ' : '';
  if (/(window|ventilat|walk|exercise|outside|park)/i.test(question)) {
    return {
      answer: `${prefix}In ${aq.location_name}, current NAQI is ${aq.current_naqi} (${aq.current_category}, PM2.5 ${aq.current_pollutants.pm2_5} µg/m³). Avoid outdoor exercise near the ${peakTime} inversion peak. Your lowest-pollution 2-hour window is ${safeRange} (avg PM2.5 ${aq.safe_window.avg_pm2_5} µg/m³) — use that slot only for brief cross-ventilation or essential errands.`,
      why_it_matters: [
        'Afternoon solar heating deepens the mixing layer, diluting ground-level PM2.5.',
        'Vigorous outdoor exercise increases breathing rate 5-10x, multiplying inhaled fine particulates.',
      ],
    };
  }
  if (/(mask|n95|purifier|diy|corsi|filter|indoor)/i.test(question)) {
    return {
      answer: `${prefix}With outdoor PM2.5 at ${aq.current_pollutants.pm2_5} µg/m³ in ${aq.location_name}, combine wet mopping, draft sealing, and a DIY MERV-13 Corsi-Rosenthal box (<₹2,000) or True HEPA H13 purifier in a closed bedroom; outdoors, wear a snug N95/FFP2 mask.`,
      why_it_matters: [
        'Cloth/surgical masks lack tight edge seals for 2.5 µm particles.',
        'Closing bedroom doors keeps filtered clean air from escaping into unsealed corridors.',
      ],
    };
  }
  return {
    answer: `Based on ${aq.location_name}'s live NAQI of ${aq.current_naqi} (${aq.current_category}) and dominant pollutant ${aq.dominant_pollutant},${continuity} keep windows sealed near the ${peakTime} inversion peak, ventilate briefly during ${safeRange}, and follow your ${profile.budget_tier.replace('_', ' ')} IAQ steps.`,
    why_it_matters: [
      'Timing ventilation to the afternoon mixing window cuts indoor PM2.5 ingress by ~20%.',
      'Eliminating indoor smoke (incense, frying fumes) avoids stacking indoor peaks atop ambient smog.',
    ],
  };
}

/** Generate a grounded, deterministic Q&A reply explaining exposure and emission reductions. */
export function generateFallbackChatReply(
  question: string,
  profile: UserProfile,
  aq: AirQualityResponse,
  history: readonly ChatHistoryTurn[] = [],
): ChatResponse {
  const safeRange = `${formatHourLabel(aq.safe_window.start_time)}-${formatHourLabel(aq.safe_window.end_time)}`;
  const peakTime = formatHourLabel(aq.inversion_peak.peak_time);
  const { answer, why_it_matters } = buildTopicAnswer(
    question,
    profile,
    aq,
    safeRange,
    peakTime,
    buildContinuityNote(history),
  );
  return {
    answer,
    why_it_matters,
    source: 'deterministic_fallback',
    medical_disclaimer: getMedicalDisclaimer(
      aq.current_category,
      profile.vulnerable_members,
      profile.language,
    ),
  };
}
