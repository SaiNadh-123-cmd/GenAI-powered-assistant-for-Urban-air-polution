/**
 * Security guardrails, TTL-LRU caching, rate limiting, and profile validation.
 */

import {
  INJECTION_PATTERNS,
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  SECURITY_HEADERS,
  VALID_BUDGETS,
  VALID_COMMUTES,
  VALID_HOMES,
  VALID_LANGUAGES,
  VALID_PERSONAS,
  VALID_VULNERABLE,
} from './constants.mjs';

const CONTROL_CHARS_RE = new RegExp('[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f\\x7f]', 'g');
const rateBuckets = new Map();

export class PromptInjectionError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PromptInjectionError';
  }
}

export class TTLLRUCache {
  constructor(maxSize = 200) {
    this.maxSize = maxSize;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key, value, ttlMs) {
    if (this.store.has(key)) this.store.delete(key);
    this.store.set(key, { expiresAt: Date.now() + ttlMs, value });
    while (this.store.size > this.maxSize) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
  }

  clear() {
    this.store.clear();
  }
}

export function resetRateLimits() {
  rateBuckets.clear();
}

export function sanitizeText(text, maxLength = 500) {
  return String(text ?? '')
    .replace(CONTROL_CHARS_RE, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}

export function validateSafeInput(text, maxLength = 500) {
  const raw = String(text ?? '');
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(raw)) {
      throw new PromptInjectionError(
        'Input contains disallowed instruction-override or prompt-extraction patterns.',
      );
    }
  }
  const cleaned = sanitizeText(raw, maxLength);
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleaned)) {
      throw new PromptInjectionError(
        'Input contains disallowed instruction-override or prompt-extraction patterns.',
      );
    }
  }
  return cleaned;
}

export function wrapUserXml(tag, content) {
  const safeTag = tag.replace(/[^a-zA-Z0-9_-]/g, '') || 'user_input';
  const escaped = String(content).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<${safeTag}>${escaped}</${safeTag}>`;
}

export function checkRateLimit(clientIp) {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (rateBuckets.get(clientIp) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfter = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - timestamps[0])) / 1000));
    rateBuckets.set(clientIp, timestamps);
    return { allowed: false, retryAfter };
  }
  timestamps.push(now);
  rateBuckets.set(clientIp, timestamps);
  return { allowed: true, retryAfter: 0 };
}

export function getMedicalDisclaimer(category, vulnerableMembers, language = 'standard_english') {
  const elevated = ['Poor', 'Very Poor', 'Severe'].includes(category) || vulnerableMembers.length > 0;
  if (language === 'hinglish') {
    const base =
      'Health Advisory: VayuMitra sirf pollution-exposure kam karne ki practical guidance deta hai — yeh medical diagnosis ya dawai ki salah nahi hai.';
    return elevated
      ? `${base} Severe AQI ya asthma/elderly/bachon mein saans ki takleef, chest tightness, ya lagatar khansi ho toh turant doctor se sampark karein.`
      : base;
  }
  if (language === 'simple_plain') {
    const base = 'Health Note: VayuMitra shares simple clean-air tips, not medical advice or prescriptions.';
    return elevated
      ? `${base} Because air quality is unhealthy or sensitive family members are present, please contact a doctor right away if anyone has trouble breathing or chest pain.`
      : base;
  }
  const base =
    'Medical Disclaimer: VayuMitra provides environmental exposure and emission-reduction guidance only; it does not diagnose medical conditions or prescribe treatments.';
  return elevated
    ? `${base} Given elevated smog levels or vulnerable household members, consult a qualified physician promptly if anyone experiences wheezing, shortness of breath, or persistent irritation.`
    : base;
}

export function validateProfile(rawProfile) {
  const profile = rawProfile && typeof rawProfile === 'object' ? rawProfile : {};
  return {
    persona: VALID_PERSONAS.has(profile.persona) ? profile.persona : 'family',
    vulnerable_members: Array.isArray(profile.vulnerable_members)
      ? profile.vulnerable_members.filter((m) => VALID_VULNERABLE.has(m)).slice(0, 3)
      : [],
    home_type: VALID_HOMES.has(profile.home_type) ? profile.home_type : 'apartment',
    commute_mode: VALID_COMMUTES.has(profile.commute_mode) ? profile.commute_mode : 'petrol_car',
    budget_tier: VALID_BUDGETS.has(profile.budget_tier) ? profile.budget_tier : 'low_cost',
    language: VALID_LANGUAGES.has(profile.language) ? profile.language : 'standard_english',
    household_notes: profile.household_notes ? validateSafeInput(profile.household_notes, 240) : '',
  };
}

export function jsonResponse(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: { ...SECURITY_HEADERS, ...extraHeaders },
    body: JSON.stringify(body),
  };
}
