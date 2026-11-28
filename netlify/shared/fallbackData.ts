/**
 * Static localized templates and lookup tables for the deterministic fallback engine.
 */

import type { IAQHack, LanguagePreference } from '../../shared/types';

export function buildZeroCostHacks(language: LanguagePreference): IAQHack[] {
  const hinglish = language === 'hinglish';
  const simple = language === 'simple_plain';
  return [
    {
      title: hinglish ? 'Geela Pocha aur Darwaze Seal Karna' : 'Wet Mopping & Draft Sealing',
      description: hinglish
        ? 'Dry jhadu band karein aur geela pocha lagayein; darwazon ke neeche rolled towel lagayein.'
        : simple
          ? 'Use a wet mop instead of a broom, and put rolled towels under doors to stop outdoor smoke.'
          : 'Replace dry sweeping with damp mopping and seal window/door perimeter gaps with rolled cloth or weather-stripping.',
      estimated_cost_inr: '₹0',
      budget_tier: 'zero_cost',
      why_it_works:
        'Dry sweeping re-suspends settled PM2.5/PM10; damp wiping captures dust and draft sealing cuts outdoor infiltration.',
    },
    {
      title: hinglish
        ? 'Kitchen Exhaust aur Agarbatti Band'
        : 'Cooking Exhaust & Zero Indoor Smoke',
      description: hinglish
        ? 'Khana banate waqt exhaust chalayein; agarbatti, dhoop ya mosquito coil ghar ke andar na jalayein.'
        : simple
          ? 'Put lids on pots, turn on the kitchen fan while cooking, and do not burn incense or coils inside.'
          : 'Cook with lids on and kitchen exhaust active; pause indoor incense, dhoop, candles, and mosquito coils on high-smog days.',
      estimated_cost_inr: '₹0',
      budget_tier: 'zero_cost',
      why_it_works:
        'Indoor combustion adds ultrafine spikes on top of outdoor smog infiltration; exhaust venting removes cooking aerosols at source.',
    },
  ];
}

export const LOW_COST_HACKS: readonly IAQHack[] = [
  {
    title: 'DIY Corsi-Rosenthal Box Purifier (<₹2,000)',
    description:
      'Attach a MERV-13 pleated furnace filter to a standard box fan using duct tape to build a high-CADR bedroom cleaner under ₹2,000.',
    estimated_cost_inr: '₹1,400-₹1,900',
    budget_tier: 'low_cost',
    why_it_works:
      'MERV-13 media captures >85% of fine PM2.5 particulates at high airflow, cutting closed-room concentrations by ~45%.',
  },
  {
    title: 'Foam Weather-Strip Tape + N95 Commute Kit',
    description:
      'Install adhesive EPDM foam tape on sliding balcony tracks and keep well-fitted N95/KN95 masks near the main door.',
    estimated_cost_inr: '₹450-₹900',
    budget_tier: 'low_cost',
    why_it_works:
      'EPDM sealing closes 2-5 mm balcony gaps common in urban apartments, lowering nocturnal smog leakage.',
  },
];

export const PURIFIER_HACKS: readonly IAQHack[] = [
  {
    title: 'True HEPA H13 Purifier (Auto / Night CADR Sizing)',
    description:
      'Run your True HEPA H13 purifier continuously in the closed primary bedroom at medium/auto speed, keeping CADR matched to room area (~4+ ACH).',
    estimated_cost_inr: 'Purifier owned (₹800-₹1,500/filter)',
    budget_tier: 'purifier_enabled',
    why_it_works:
      'True HEPA H13 captures 99.95% of 0.3 µm particles per pass; keeping doors closed prevents dilution.',
  },
  {
    title: 'Pre-Filter Vacuuming & PM2.5 Sensor Placement',
    description:
      'Vacuum the outer mesh pre-filter weekly and place the purifier 30 cm away from walls near the sleeping zone.',
    estimated_cost_inr: '₹0 maintenance',
    budget_tier: 'purifier_enabled',
    why_it_works:
      'Unclogged pre-filters maintain rated CADR airflow and extend HEPA cartridge life during severe winter episodes.',
  },
];
