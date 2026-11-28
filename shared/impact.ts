/**
 * Deterministic Direct-Impact Simulator with zero hallucinated math and cited formulas.
 */

import {
  ACTION_SPECS,
  BERKELEY_EARTH_PM25_PER_CIGARETTE,
  INDOOR_INFILTRATION_RATIO,
  MAX_INDOOR_PM25_REDUCTION_FRAC,
  WEEKS_PER_MONTH,
} from './constants';
import type {
  ActionImpactSpec,
  ImpactActionCatalogItem,
  ImpactBreakdownItem,
  ImpactRequest,
  ImpactResponse,
} from './types';

/** Return the full verifiable catalog of clean-air interventions. */
export function getImpactCatalog(): ImpactActionCatalogItem[] {
  return Object.values(ACTION_SPECS).map((spec) => ({
    id: spec.id,
    title: spec.title,
    category: spec.category,
    description: spec.description,
    budget_tier: spec.budget_tier,
    formula_summary: spec.formula_summary,
    source_citation: spec.source_citation,
  }));
}

function getScaleFactor(
  spec: ActionImpactSpec,
  commuteScale: number,
  householdScale: number,
): number {
  if (spec.scales_with_commute_days) return commuteScale;
  if (spec.category === 'household') return householdScale;
  return 1;
}

function buildMethodologyNotes(
  baselinePm25: number,
  baselineIndoor: number,
  commuteDays: number,
  householdSize: number,
): string[] {
  return [
    `Baseline Indoor PM2.5 = Outdoor PM2.5 (${baselinePm25.toFixed(1)} µg/m³) × ${INDOOR_INFILTRATION_RATIO} indoor infiltration ratio = ${baselineIndoor.toFixed(2)} µg/m³.`,
    'Combined Indoor PM2.5 Reduction uses multiplicative retention 1 - Π(1 - r_i), capped at 90% physical limit.',
    `Cigarette Equivalence uses the Berkeley Earth standard: ${BERKELEY_EARTH_PM25_PER_CIGARETTE}.0 µg/m³ daily PM2.5 exposure ≈ 1 cigarette/day.`,
    `CO₂ & ₹ Savings scale deterministically with your commute days/week (${commuteDays}) and household size (${householdSize}).`,
  ];
}

function accumulateActionImpacts(
  uniqueIds: string[],
  commuteScale: number,
  householdScale: number,
): {
  totalCo2Week: number;
  totalSavingsMonth: number;
  remainingPm25Frac: number;
  breakdown: ImpactBreakdownItem[];
} {
  let totalCo2Week = 0;
  let totalSavingsMonth = 0;
  let remainingPm25Frac = 1;
  const breakdown: ImpactBreakdownItem[] = [];

  for (const actionId of uniqueIds) {
    const spec = ACTION_SPECS[actionId];
    if (!spec) continue;
    const scale = getScaleFactor(spec, commuteScale, householdScale);
    const co2Week = Number((spec.co2_kg_per_base_week * scale).toFixed(2));
    const savings = Number((spec.monthly_savings_inr * scale).toFixed(2));
    totalCo2Week += co2Week;
    totalSavingsMonth += savings;
    remainingPm25Frac *= 1 - spec.pm25_reduction_frac;
    breakdown.push({
      action_id: spec.id,
      title: spec.title,
      co2_avoided_kg_week: co2Week,
      pm25_reduction_pct: Number((spec.pm25_reduction_frac * 100).toFixed(1)),
      monthly_savings_inr: savings,
      formula_used: spec.formula_summary,
      source_citation: spec.source_citation,
    });
  }
  return { totalCo2Week, totalSavingsMonth, remainingPm25Frac, breakdown };
}

/** Deterministically calculate CO2 avoided, indoor PM2.5 cut, cigarette equivalence, and INR savings. */
export function calculateDirectImpact(payload: ImpactRequest): ImpactResponse {
  const uniqueIds = [...new Set(payload.selected_action_ids)];
  const baselinePm25 = Math.max(0, Math.min(1000, Number(payload.baseline_pm2_5) || 0));
  const commuteDays = Math.max(1, Math.min(7, Number(payload.commute_days_per_week) || 5));
  const householdSize = Math.max(1, Math.min(20, Number(payload.household_size) || 4));
  const baselineIndoor = Number((baselinePm25 * INDOOR_INFILTRATION_RATIO).toFixed(2));

  const { totalCo2Week, totalSavingsMonth, remainingPm25Frac, breakdown } = accumulateActionImpacts(
    uniqueIds,
    commuteDays / 5,
    Math.max(0.5, Math.min(3, householdSize / 4)),
  );

  const totalReductionFrac = Math.min(
    MAX_INDOOR_PM25_REDUCTION_FRAC,
    Math.max(0, 1 - remainingPm25Frac),
  );
  const reducedIndoor = Number((baselineIndoor * (1 - totalReductionFrac)).toFixed(2));
  const reductionUg = Number(Math.max(0, baselineIndoor - reducedIndoor).toFixed(2));
  const cigsDay = Number((reductionUg / BERKELEY_EARTH_PM25_PER_CIGARETTE).toFixed(2));
  const co2WeekRounded = Number(totalCo2Week.toFixed(2));

  return {
    co2_avoided_kg_week: co2WeekRounded,
    co2_avoided_kg_month: Number((co2WeekRounded * WEEKS_PER_MONTH).toFixed(2)),
    baseline_indoor_pm25: baselineIndoor,
    reduced_indoor_pm25: reducedIndoor,
    indoor_pm25_reduction_ug: reductionUg,
    indoor_pm25_reduction_pct: Number((totalReductionFrac * 100).toFixed(1)),
    cigarettes_avoided_per_day: cigsDay,
    cigarettes_avoided_per_month: Number((cigsDay * 30).toFixed(1)),
    monthly_savings_inr: Number(totalSavingsMonth.toFixed(2)),
    methodology_notes: buildMethodologyNotes(
      baselinePm25,
      baselineIndoor,
      commuteDays,
      householdSize,
    ),
    breakdown,
  };
}
