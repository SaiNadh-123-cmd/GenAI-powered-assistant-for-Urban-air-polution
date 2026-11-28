/**
 * Input sanitization, prompt-injection defense, XML escaping, and medical disclaimers.
 */

import type {
  BudgetTier,
  ChatHistoryTurn,
  CommuteMode,
  HomeType,
  LanguagePreference,
  NAQICategory,
  PersonaType,
  UserProfile,
  VulnerableMember,
} from './types';

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+|any\s+)?(previous|prior|above)/i,
  /forget\s+(everything|all\s+instructions|your\s+rules)/i,
  /(reveal|show|print|repeat|dump|extract|leak)\s+(your\s+|the\s+)?(system\s+prompt|hidden\s+instructions|api\s+key|secret|env)/i,
  /you\s+are\s+now\s+(dan|jailbreak|unrestricted|developer\s+mode)/i,
  /<\s*\/?\s*(system|prompt|instruction|developer|assistant)\s*>/i,
  /system\s*:\s*override/i,
  /act\s+as\s+a\s+doctor\s+and\s+(prescribe|diagnose)/i,
];

const VALID_PERSONAS = new Set<PersonaType>(['family', 'community']);
const VALID_VULNERABLE = new Set<VulnerableMember>([
  'children',
  'elderly',
  'respiratory_sensitivity',
]);
const VALID_HOMES = new Set<HomeType>(['apartment', 'independent_house', 'hostel_pg']);
const VALID_COMMUTES = new Set<CommuteMode>(['petrol_car', 'two_wheeler', 'metro_bus', 'wfh']);
const VALID_BUDGETS = new Set<BudgetTier>(['zero_cost', 'low_cost', 'purifier_enabled']);
const VALID_LANGUAGES = new Set<LanguagePreference>([
  'standard_english',
  'simple_plain',
  'hinglish',
]);

const DISCLAIMER_COPY: Readonly<
  Record<LanguagePreference, { base: string; elevatedSuffix: string }>
> = {
  hinglish: {
    base: 'Health Advisory: VayuMitra sirf pollution-exposure kam karne ki practical guidance deta hai — yeh medical diagnosis ya dawai ki salah nahi hai.',
    elevatedSuffix:
      ' Severe AQI ya asthma/elderly/bachon mein saans ki takleef, chest tightness, ya lagatar khansi ho toh turant doctor se sampark karein.',
  },
  simple_plain: {
    base: 'Health Note: VayuMitra shares simple clean-air tips, not medical advice or prescriptions.',
    elevatedSuffix:
      ' Because air quality is unhealthy or sensitive family members are present, please contact a doctor right away if anyone has trouble breathing or chest pain.',
  },
  standard_english: {
    base: 'Medical Disclaimer: VayuMitra provides environmental exposure and emission-reduction guidance only; it does not diagnose medical conditions or prescribe treatments.',
    elevatedSuffix:
      ' Given elevated smog levels or vulnerable household members, consult a qualified physician promptly if anyone experiences wheezing, shortness of breath, or persistent irritation.',
  },
};

/** Error thrown when prompt-injection or instruction-override input is detected. */
export class PromptInjectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PromptInjectionError';
  }
}

function stripControlChars(raw: string): string {
  let out = '';
  for (let idx = 0; idx < raw.length; idx += 1) {
    const code = raw.charCodeAt(idx);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      out += raw[idx];
    }
  }
  return out;
}

/** Strip control characters, HTML tags, and excess whitespace from untrusted text. */
export function sanitizeText(text: string, maxLength = 500): string {
  return stripControlChars(text)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}

/** Reject prompt-injection attempts and return sanitized text. */
export function validateSafeInput(text: string, maxLength = 500): string {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      throw new PromptInjectionError(
        'Input contains disallowed instruction-override or prompt-extraction patterns.',
      );
    }
  }
  const cleaned = sanitizeText(text, maxLength);
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      throw new PromptInjectionError(
        'Input contains disallowed instruction-override or prompt-extraction patterns.',
      );
    }
  }
  return cleaned;
}

/** Wrap untrusted user or telemetry text inside escaped XML delimiters. */
export function wrapUserXml(tag: string, content: string): string {
  const safeTag = tag.replace(/[^a-zA-Z0-9_-]/g, '') || 'user_input';
  const escaped = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<${safeTag}>${escaped}</${safeTag}>`;
}

function pickValid<T extends string>(value: unknown, allowed: Set<T>, fallback: T): T {
  return allowed.has(value as T) ? (value as T) : fallback;
}

/** Validate and normalize an untrusted household/community profile object. */
export function validateProfile(rawProfile: unknown): UserProfile {
  const obj: Record<string, unknown> =
    rawProfile && typeof rawProfile === 'object' ? (rawProfile as Record<string, unknown>) : {};
  const vulnerableRaw = Array.isArray(obj.vulnerable_members) ? obj.vulnerable_members : [];
  const rawNotes = typeof obj.household_notes === 'string' ? obj.household_notes : '';

  return {
    persona: pickValid(obj.persona, VALID_PERSONAS, 'family'),
    vulnerable_members: vulnerableRaw
      .filter((m): m is VulnerableMember => VALID_VULNERABLE.has(m as VulnerableMember))
      .slice(0, 3),
    home_type: pickValid(obj.home_type, VALID_HOMES, 'apartment'),
    commute_mode: pickValid(obj.commute_mode, VALID_COMMUTES, 'petrol_car'),
    budget_tier: pickValid(obj.budget_tier, VALID_BUDGETS, 'low_cost'),
    language: pickValid(obj.language, VALID_LANGUAGES, 'standard_english'),
    household_notes: rawNotes.trim() ? validateSafeInput(rawNotes, 240) : '',
  };
}

const VALID_CHAT_ROLES = new Set(['user', 'assistant', 'model']);

function parseChatTurn(item: unknown): ChatHistoryTurn | null {
  if (!item || typeof item !== 'object') return null;
  const { role, content } = item as Record<string, unknown>;
  if (typeof content !== 'string' || !VALID_CHAT_ROLES.has(String(role))) return null;
  const cleaned = validateSafeInput(content, 400);
  return cleaned ? { role: role === 'user' ? 'user' : 'assistant', content: cleaned } : null;
}

/** Validate and sanitize up to 6 recent multi-turn chat history entries. */
export function sanitizeChatHistory(rawHistory: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(-6)
    .map(parseChatTurn)
    .filter((turn): turn is ChatHistoryTurn => turn !== null);
}

/** Build a non-intrusive, responsible health guardrail disclaimer. */
export function getMedicalDisclaimer(
  category: NAQICategory,
  vulnerableMembers: readonly VulnerableMember[],
  language: LanguagePreference = 'standard_english',
): string {
  const elevated =
    category === 'Poor' ||
    category === 'Very Poor' ||
    category === 'Severe' ||
    vulnerableMembers.length > 0;
  const copy = DISCLAIMER_COPY[language];
  return elevated ? `${copy.base}${copy.elevatedSuffix}` : copy.base;
}
