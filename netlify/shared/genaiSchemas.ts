/**
 * Gemini OpenAPI 3.0 subset response schemas and strict runtime payload validators.
 */

import { ACTION_SPECS } from '../../shared/constants';
import type {
  ActionPlanContent,
  BudgetTier,
  CommunityActionCard,
  IAQHack,
  RoutineBlock,
  SustainableAlternative,
  UserProfile,
} from '../../shared/types';

export const PLAN_RESPONSE_SCHEMA: Readonly<Record<string, unknown>> = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    daily_routine: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          period: { type: 'STRING', enum: ['Morning', 'Afternoon', 'Evening', 'Night'] },
          time_window: { type: 'STRING' },
          title: { type: 'STRING' },
          action: { type: 'STRING' },
          why_it_helps: { type: 'STRING' },
        },
        required: ['period', 'time_window', 'title', 'action', 'why_it_helps'],
      },
    },
    iaq_hacks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          description: { type: 'STRING' },
          estimated_cost_inr: { type: 'STRING' },
          budget_tier: { type: 'STRING', enum: ['zero_cost', 'low_cost', 'purifier_enabled'] },
          why_it_works: { type: 'STRING' },
        },
        required: ['title', 'description', 'estimated_cost_inr', 'budget_tier', 'why_it_works'],
      },
    },
    sustainable_alternatives: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          habit_area: { type: 'STRING' },
          current_habit: { type: 'STRING' },
          recommended_swap: { type: 'STRING' },
          impact_note: { type: 'STRING' },
        },
        required: ['habit_area', 'current_habit', 'recommended_swap', 'impact_note'],
      },
    },
    community_action_card: {
      type: 'OBJECT',
      nullable: true,
      properties: {
        carpool_plan: { type: 'STRING' },
        school_recess_advisory: { type: 'STRING' },
        dust_suppression_notice: { type: 'STRING' },
      },
      required: ['carpool_plan', 'school_recess_advisory', 'dust_suppression_notice'],
    },
    recommended_action_ids: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: [
    'summary',
    'daily_routine',
    'iaq_hacks',
    'sustainable_alternatives',
    'recommended_action_ids',
  ],
};

export const CHAT_RESPONSE_SCHEMA: Readonly<Record<string, unknown>> = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    why_it_matters: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['answer', 'why_it_matters'],
};

const VALID_PERIODS = new Set<RoutineBlock['period']>(['Morning', 'Afternoon', 'Evening', 'Night']);
const VALID_BUDGETS = new Set<BudgetTier>(['zero_cost', 'low_cost', 'purifier_enabled']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function hasNonEmptyStrings(obj: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.every((key) => typeof obj[key] === 'string' && obj[key].trim().length > 0);
}

function parseRoutineBlock(item: unknown): RoutineBlock | null {
  if (!isRecord(item)) return null;
  if (!VALID_PERIODS.has(item.period as RoutineBlock['period'])) return null;
  if (!hasNonEmptyStrings(item, ['time_window', 'title', 'action', 'why_it_helps'])) return null;
  return {
    period: item.period as RoutineBlock['period'],
    time_window: String(item.time_window).trim(),
    title: String(item.title).trim(),
    action: String(item.action).trim(),
    why_it_helps: String(item.why_it_helps).trim(),
  };
}

function parseIaqHack(item: unknown): IAQHack | null {
  if (!isRecord(item)) return null;
  if (!VALID_BUDGETS.has(item.budget_tier as BudgetTier)) return null;
  if (!hasNonEmptyStrings(item, ['title', 'description', 'estimated_cost_inr', 'why_it_works'])) {
    return null;
  }
  return {
    title: String(item.title).trim(),
    description: String(item.description).trim(),
    estimated_cost_inr: String(item.estimated_cost_inr).trim(),
    budget_tier: item.budget_tier as BudgetTier,
    why_it_works: String(item.why_it_works).trim(),
  };
}

function parseAlternative(item: unknown): SustainableAlternative | null {
  if (!isRecord(item)) return null;
  if (
    !hasNonEmptyStrings(item, ['habit_area', 'current_habit', 'recommended_swap', 'impact_note'])
  ) {
    return null;
  }
  return {
    habit_area: String(item.habit_area).trim(),
    current_habit: String(item.current_habit).trim(),
    recommended_swap: String(item.recommended_swap).trim(),
    impact_note: String(item.impact_note).trim(),
  };
}

function parseCommunityCard(raw: unknown): CommunityActionCard | null {
  if (!isRecord(raw)) return null;
  if (
    !hasNonEmptyStrings(raw, ['carpool_plan', 'school_recess_advisory', 'dust_suppression_notice'])
  ) {
    return null;
  }
  return {
    carpool_plan: String(raw.carpool_plan).trim(),
    school_recess_advisory: String(raw.school_recess_advisory).trim(),
    dust_suppression_notice: String(raw.dust_suppression_notice).trim(),
  };
}

function parseArrayStrict<T>(raw: unknown, mapper: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(raw)) return null;
  const parsed = raw.map(mapper);
  if (parsed.some((entry) => entry === null)) return null;
  return parsed as T[];
}

function parseRecommendedIds(rawIds: unknown): string[] {
  if (!Array.isArray(rawIds)) return [];
  return rawIds.filter((id): id is string => typeof id === 'string' && Boolean(ACTION_SPECS[id]));
}

function parsePlanSections(raw: Record<string, unknown>): {
  daily_routine: RoutineBlock[];
  iaq_hacks: IAQHack[];
  sustainable_alternatives: SustainableAlternative[];
} | null {
  const routine = parseArrayStrict(raw.daily_routine, parseRoutineBlock);
  const hacks = parseArrayStrict(raw.iaq_hacks, parseIaqHack);
  const swaps = parseArrayStrict(raw.sustainable_alternatives, parseAlternative);
  if (!routine || routine.length !== 4 || !hacks || !swaps) return null;
  return { daily_routine: routine, iaq_hacks: hacks, sustainable_alternatives: swaps };
}

/** Strictly validate Gemini action plan JSON before allowing UI rendering. */
export function normalizeGeminiPlan(raw: unknown, profile: UserProfile): ActionPlanContent | null {
  if (!isRecord(raw) || typeof raw.summary !== 'string' || !raw.summary.trim()) return null;
  const sections = parsePlanSections(raw);
  if (!sections) return null;

  const isCommunity = profile.persona === 'community';
  const communityCard = isCommunity ? parseCommunityCard(raw.community_action_card) : null;
  if (isCommunity && !communityCard) return null;

  return {
    summary: raw.summary.trim(),
    ...sections,
    community_action_card: communityCard,
    recommended_action_ids: parseRecommendedIds(raw.recommended_action_ids),
  };
}

/** Strictly validate Gemini chat reply JSON payload. */
export function normalizeGeminiChat(
  raw: unknown,
): { answer: string; why_it_matters: string[] } | null {
  if (!isRecord(raw) || typeof raw.answer !== 'string' || !raw.answer.trim()) return null;
  if (!Array.isArray(raw.why_it_matters)) return null;
  const reasons = raw.why_it_matters
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  if (reasons.length === 0) return null;
  return { answer: raw.answer.trim(), why_it_matters: reasons };
}
