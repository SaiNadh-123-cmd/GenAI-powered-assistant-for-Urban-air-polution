/**
 * Deterministic fallback engine for structured action plans and grounded Q&A.
 */

import { getMedicalDisclaimer } from './security.mjs';

function formatHourRange(start, end) {
  const s = start.includes('T') ? start.split('T')[1].slice(0, 5) : start.slice(0, 5);
  const e = end.includes('T') ? end.split('T')[1].slice(0, 5) : end.slice(0, 5);
  return `${s}–${e}`;
}

function extractPeakHHMM(peakTime) {
  return peakTime.includes('T') ? peakTime.split('T')[1].slice(0, 5) : peakTime;
}

function selectIaqHacks(budgetTier, language) {
  const hinglish = language === 'hinglish';
  const zeroHack = {
    title: hinglish ? 'Geela Pocha aur Darwaze Seal Karna' : 'Wet Mopping & Draft Sealing',
    description: hinglish
      ? 'Dry jhadu band karein aur geela pocha lagayein; darwazon ke neeche rolled towel lagayein.'
      : 'Replace dry sweeping with damp mopping and seal window/door perimeter gaps with rolled cloth or weather-stripping.',
    estimated_cost_inr: '₹0',
    budget_tier: 'zero_cost',
    why_it_works: 'Dry sweeping re-suspends settled PM2.5/PM10; damp wiping captures dust and draft sealing cuts outdoor infiltration.',
  };
  const kitchenHack = {
    title: hinglish ? 'Kitchen Exhaust aur Agarbatti Band' : 'Cooking Exhaust & Zero Indoor Smoke',
    description: hinglish
      ? 'Khana banate waqt exhaust chalayein; agarbatti, dhoop ya mosquito coil ghar ke andar na jalayein.'
      : 'Cook with lids on and kitchen exhaust active; pause indoor incense, dhoop, candles, and mosquito coils on high-smog days.',
    estimated_cost_inr: '₹0',
    budget_tier: 'zero_cost',
    why_it_works: 'Indoor combustion adds ultrafine spikes on top of outdoor smog infiltration; exhaust venting removes cooking aerosols at source.',
  };

  if (budgetTier === 'zero_cost') return [zeroHack, kitchenHack];
  if (budgetTier === 'low_cost') {
    return [
      zeroHack,
      {
        title: 'DIY Corsi-Rosenthal Box Purifier (<₹2,000)',
        description: 'Attach a MERV-13 pleated furnace filter to a standard box fan using duct tape to build a high-CADR bedroom cleaner under ₹2,000.',
        estimated_cost_inr: '₹1,400–₹1,900',
        budget_tier: 'low_cost',
        why_it_works: 'MERV-13 media captures >85% of fine PM2.5 particulates at high airflow, cutting closed-room concentrations by ~45%.',
      },
      {
        title: 'Foam Weather-Strip Tape + N95 Commute Kit',
        description: 'Install adhesive EPDM foam tape on sliding balcony tracks and keep well-fitted N95/KN95 masks near the main door.',
        estimated_cost_inr: '₹450–₹900',
        budget_tier: 'low_cost',
        why_it_works: 'EPDM sealing closes 2–5 mm balcony gaps common in urban apartments, lowering nocturnal smog leakage.',
      },
    ];
  }
  return [
    {
      title: 'True HEPA H13 Purifier (Auto / Night CADR Sizing)',
      description: 'Run your True HEPA H13 purifier continuously in the closed primary bedroom at medium/auto speed, keeping CADR matched to room area (~4+ ACH).',
      estimated_cost_inr: 'Purifier owned (₹800–₹1,500/filter)',
      budget_tier: 'purifier_enabled',
      why_it_works: 'True HEPA H13 captures 99.95% of 0.3 µm particles per pass; keeping doors closed prevents dilution.',
    },
    zeroHack,
  ];
}

function selectRecommendedActionIds(profile) {
  const ids = ['wet_mopping_draft_seal', 'safe_window_ventilation', 'kitchen_exhaust_no_incense'];
  if (profile.budget_tier === 'low_cost') ids.push('diy_corsi_rosenthal');
  if (profile.budget_tier === 'purifier_enabled') ids.push('hepa_purifier_auto');
  if (profile.commute_mode === 'petrol_car' || profile.commute_mode === 'two_wheeler') {
    ids.push('shift_to_metro_bus');
  } else if (profile.commute_mode === 'wfh') {
    ids.push('wfh_severe_smog_days');
  }
  if (profile.persona === 'community') ids.push('neighbourhood_carpool', 'no_biomass_waste_burning');
  return ids;
}

export function generateFallbackPlan(profile, airQuality) {
  const safeRange = formatHourRange(airQuality.safe_window.start_time, airQuality.safe_window.end_time);
  const peakTime = extractPeakHHMM(airQuality.inversion_peak.peak_time);

  const summary =
    profile.language === 'hinglish'
      ? `${airQuality.location_name} mein abhi NAQI ${airQuality.current_naqi} (${airQuality.current_category}) hai aur PM2.5 ${airQuality.current_pollutants.pm2_5} µg/m³ hai. Sabse safe 2-ghante ki window ${safeRange} hai; baaki samay khidkiyan band rakhein.`
      : profile.language === 'simple_plain'
        ? `Air quality in ${airQuality.location_name} is ${airQuality.current_category} (NAQI ${airQuality.current_naqi}). Stay indoors around peak smog at ${peakTime}, and open windows briefly only between ${safeRange}.`
        : `${airQuality.location_name} is currently at NAQI ${airQuality.current_naqi} (${airQuality.current_category}; PM2.5 ${airQuality.current_pollutants.pm2_5} µg/m³). Thermal inversion peaks near ${peakTime}, while the safest 2-hour window is ${safeRange}.`;

  const daily_routine = [
    {
      period: 'Morning',
      time_window: `06:00–10:30 (Peak ~${peakTime})`,
      title: 'Lock Out Thermal Inversion Smog',
      action: `Keep all windows sealed around ${peakTime} inversion peak. Shift morning walks indoors and wear a snug N95 if commuting.`,
      why_it_helps: 'Cold morning air traps overnight emissions near ground level; sealing indoors avoids breathing the highest PM2.5 spike.',
    },
    {
      period: 'Afternoon',
      time_window: safeRange,
      title: 'Safest 2-Hour Ventilation Window',
      action: `Open opposite windows for 15–20 minutes during ${safeRange} (forecast PM2.5 ~${airQuality.safe_window.avg_pm2_5} µg/m³) to flush indoor CO₂, then wet mop.`,
      why_it_helps: 'Solar warming lifts the boundary layer in this 2-hour slot, dispersing smog so you can refresh indoor air.',
    },
    {
      period: 'Evening',
      time_window: '17:30–21:00',
      title: 'Pre-Inversion Seal & Clean Cooking',
      action: 'Close windows before 17:30 as cooling starts. Run kitchen exhaust during cooking and activate bedroom filtration.',
      why_it_helps: 'Evening rush-hour emissions coincide with sunset cooling; sealing early and venting cooking smoke cuts combined exposure.',
    },
    {
      period: 'Night',
      time_window: '21:00–06:00',
      title: 'Clean-Air Sleep Sanctuary',
      action: 'Seal bedroom door gaps with a draft stopper, avoid all indoor incense/coils, and run bedroom filtration overnight.',
      why_it_helps: 'Humans spend 7–8 hours sleeping; keeping a single bedroom sealed and filtered cuts 24-hour inhaled PM2.5 dose dramatically.',
    },
  ];

  const sustainable_alternatives = [
    {
      habit_area: 'Daily Commute',
      current_habit: `Primary mode: ${profile.commute_mode.replace('_', ' ')}`,
      recommended_swap:
        profile.commute_mode === 'petrol_car' || profile.commute_mode === 'two_wheeler'
          ? 'Shift 3–5 days/week to Metro/EV bus or start a 3-family neighbourhood carpool'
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

  const community_action_card =
    profile.persona === 'community'
      ? {
          carpool_plan: `Organize a 3-family school/office carpool WhatsApp group for ${airQuality.location_name} blocks departing 07:45–08:30, cutting solo morning vehicles by up to 66%.`,
          school_recess_advisory: `At NAQI ${airQuality.current_naqi} (${airQuality.current_category}), request local schools/RWA clubs to move morning assembly and sports indoors and limit outdoor recess to ${safeRange} only if NAQI drops below 200.`,
          dust_suppression_notice: `RWA NOTICE (${airQuality.location_name}): Due to ${airQuality.current_category} air quality (NAQI ${airQuality.current_naqi}), dry sweeping and leaf/trash burning are suspended immediately. Security & housekeeping teams must sprinkle water on driveways before sweeping and enforce idle-off rules at gates.`,
        }
      : null;

  return {
    summary,
    daily_routine,
    iaq_hacks: selectIaqHacks(profile.budget_tier, profile.language),
    sustainable_alternatives,
    community_action_card,
    recommended_action_ids: selectRecommendedActionIds(profile),
  };
}

export function generateFallbackChatReply(question, profile, airQuality) {
  const safeRange = formatHourRange(airQuality.safe_window.start_time, airQuality.safe_window.end_time);
  const peakTime = extractPeakHHMM(airQuality.inversion_peak.peak_time);
  const qLower = question.toLowerCase();

  let answer;
  let why_it_matters;

  if (/(window|ventilat|walk|exercise|outside|park)/i.test(qLower)) {
    answer = `In ${airQuality.location_name}, current NAQI is ${airQuality.current_naqi} (${airQuality.current_category}, PM2.5 ${airQuality.current_pollutants.pm2_5} µg/m³). Avoid outdoor exercise near the ${peakTime} inversion peak. Your lowest-pollution 2-hour window is ${safeRange} (avg PM2.5 ${airQuality.safe_window.avg_pm2_5} µg/m³) — use that slot only for brief cross-ventilation or essential errands.`;
    why_it_matters = [
      'Afternoon solar heating deepens the mixing layer, diluting ground-level PM2.5.',
      'Vigorous outdoor exercise increases breathing rate 5–10x, multiplying inhaled fine particulates.',
    ];
  } else if (/(mask|n95|purifier|diy|corsi|filter|indoor)/i.test(qLower)) {
    answer = `With outdoor PM2.5 at ${airQuality.current_pollutants.pm2_5} µg/m³ in ${airQuality.location_name}, combine wet mopping, draft sealing, and a DIY MERV-13 Corsi-Rosenthal box (<₹2,000) or True HEPA H13 purifier in a closed bedroom; outdoors, wear a snug N95/FFP2 mask.`;
    why_it_matters = [
      'Cloth/surgical masks lack tight edge seals for 2.5 µm particles.',
      'Closing bedroom doors keeps filtered clean air from escaping into unsealed corridors.',
    ];
  } else {
    answer = `Based on ${airQuality.location_name}'s live NAQI of ${airQuality.current_naqi} (${airQuality.current_category}) and dominant pollutant ${airQuality.dominant_pollutant}, keep windows sealed near the ${peakTime} inversion peak, ventilate briefly during ${safeRange}, and follow your ${profile.budget_tier.replace('_', ' ')} IAQ steps.`;
    why_it_matters = [
      'Timing ventilation to the afternoon mixing window cuts indoor PM2.5 ingress by ~20%.',
      'Eliminating indoor smoke (incense, frying fumes) avoids stacking indoor peaks atop ambient smog.',
    ];
  }

  return {
    answer,
    why_it_matters,
    source: 'deterministic_fallback',
    medical_disclaimer: getMedicalDisclaimer(
      airQuality.current_category,
      profile.vulnerable_members,
      profile.language,
    ),
  };
}
