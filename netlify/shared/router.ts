/**
 * Route-table dispatcher for VayuMitra Netlify serverless API endpoints.
 */

import { calculateDirectImpact, getImpactCatalog } from '../../shared/impact';
import type { AirQualityResponse, ImpactRequest, UserProfile } from '../../shared/types';
import {
  PromptInjectionError,
  sanitizeChatHistory,
  validateProfile,
  validateSafeInput,
} from '../../shared/validation';
import { getAirQuality, resetAqiCache, searchCities } from './aqiService';
import {
  generateActionPlan,
  generateChatReply,
  hasValidGeminiKey,
  resetPlanCache,
} from './genaiService';
import {
  BadRequestError,
  PayloadTooLargeError,
  SECURITY_HEADERS,
  checkRateLimit,
  errorResponse,
  extractClientIp,
  jsonResponse,
  parseJsonBody,
  resetRateLimits,
  type NetlifyEvent,
  type NetlifyResponse,
} from './security';

type RouteHandler = (event: NetlifyEvent) => Promise<NetlifyResponse>;

const MAX_SELECTED_ACTIONS = 30;
const MAX_ACTION_ID_LENGTH = 64;

/** Reset all serverless in-memory caches and rate buckets for clean tests. */
export function resetAllServerlessState(): void {
  resetAqiCache();
  resetPlanCache();
  resetRateLimits();
}

function parseBoundedNumber(
  raw: unknown,
  fallback: number,
  min: number,
  max: number,
  label: string,
): number {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const parsed = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new BadRequestError(`${label} must be a finite number between ${min} and ${max}.`);
  }
  return parsed;
}

function parseCoordinates(source: Record<string, unknown>): {
  locationName: string;
  latitude: number;
  longitude: number;
  simulatedNaqi: number | null;
} {
  const rawName = typeof source.location_name === 'string' ? source.location_name : 'New Delhi';
  const locationName = validateSafeInput(rawName, 120) || 'New Delhi';
  const latitude = parseBoundedNumber(source.latitude, 28.6139, -90, 90, 'latitude');
  const longitude = parseBoundedNumber(source.longitude, 77.209, -180, 180, 'longitude');
  const hasSim =
    source.simulated_naqi !== undefined &&
    source.simulated_naqi !== null &&
    source.simulated_naqi !== '';
  const simulatedNaqi = hasSim
    ? parseBoundedNumber(source.simulated_naqi, 0, 0, 999, 'simulated_naqi')
    : null;
  return { locationName, latitude, longitude, simulatedNaqi };
}

function parseSelectedActionIds(raw: unknown): string[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_SELECTED_ACTIONS) {
    throw new BadRequestError(
      `selected_action_ids must be an array of at most ${MAX_SELECTED_ACTIONS} items.`,
    );
  }
  const uniqueIds = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || !item.trim() || item.length > MAX_ACTION_ID_LENGTH) {
      throw new BadRequestError('Each selected_action_ids entry must be a short non-empty string.');
    }
    uniqueIds.add(item.trim());
  }
  return [...uniqueIds];
}

async function resolveContextAndAqi(body: Record<string, unknown>): Promise<{
  profile: UserProfile;
  airQuality: AirQualityResponse;
}> {
  const coords = parseCoordinates(body);
  const profile = validateProfile(body.profile);
  const airQuality = await getAirQuality(
    coords.locationName,
    coords.latitude,
    coords.longitude,
    coords.simulatedNaqi,
  );
  return { profile, airQuality };
}

function guardAiRateLimit(event: NetlifyEvent): NetlifyResponse | null {
  const rateCheck = checkRateLimit(extractClientIp(event));
  if (rateCheck.allowed) return null;
  return errorResponse(
    429,
    'request_rejected',
    'Too many AI requests. Please wait before retrying.',
    'HTTP_429',
    { 'Retry-After': String(rateCheck.retryAfter) },
  );
}

async function handleHealth(): Promise<NetlifyResponse> {
  return jsonResponse(200, {
    status: 'ok',
    service: 'vayumitra',
    version: '1.0.0',
    gemini_configured: hasValidGeminiKey(),
  });
}

async function handleSearchLocations(event: NetlifyEvent): Promise<NetlifyResponse> {
  const query = validateSafeInput(event.queryStringParameters?.q ?? '', 80);
  return jsonResponse(200, query.length < 2 ? [] : await searchCities(query));
}

async function handleAirQuality(event: NetlifyEvent): Promise<NetlifyResponse> {
  const coords = parseCoordinates(event.queryStringParameters ?? {});
  return jsonResponse(
    200,
    await getAirQuality(
      coords.locationName,
      coords.latitude,
      coords.longitude,
      coords.simulatedNaqi,
    ),
  );
}

async function handleImpactCatalog(): Promise<NetlifyResponse> {
  return jsonResponse(200, getImpactCatalog());
}

async function handleImpactSimulation(event: NetlifyEvent): Promise<NetlifyResponse> {
  const body = parseJsonBody(event.body);
  const request: ImpactRequest = {
    selected_action_ids: parseSelectedActionIds(body.selected_action_ids),
    baseline_pm2_5: parseBoundedNumber(body.baseline_pm2_5, 0, 0, 1000, 'baseline_pm2_5'),
    commute_days_per_week: parseBoundedNumber(
      body.commute_days_per_week,
      5,
      1,
      7,
      'commute_days_per_week',
    ),
    household_size: parseBoundedNumber(body.household_size, 4, 1, 20, 'household_size'),
  };
  return jsonResponse(200, calculateDirectImpact(request));
}

async function handlePlan(event: NetlifyEvent): Promise<NetlifyResponse> {
  const blocked = guardAiRateLimit(event);
  if (blocked) return blocked;
  const body = parseJsonBody(event.body);
  const { profile, airQuality } = await resolveContextAndAqi(body);
  return jsonResponse(200, await generateActionPlan(profile, airQuality));
}

async function handleChat(event: NetlifyEvent): Promise<NetlifyResponse> {
  const blocked = guardAiRateLimit(event);
  if (blocked) return blocked;
  const body = parseJsonBody(event.body);
  const question = validateSafeInput(typeof body.question === 'string' ? body.question : '', 500);
  if (!question) {
    return errorResponse(422, 'validation_error', 'Question cannot be empty.', 'VALIDATION_FAILED');
  }
  const history = sanitizeChatHistory(body.history);
  const { profile, airQuality } = await resolveContextAndAqi(body);
  return jsonResponse(200, await generateChatReply(question, profile, airQuality, history));
}

const ROUTE_TABLE = new Map<string, RouteHandler>([
  ['GET /health', handleHealth],
  ['GET /v1/health', handleHealth],
  ['GET /v1/locations/search', handleSearchLocations],
  ['GET /v1/air-quality', handleAirQuality],
  ['GET /v1/impact/catalog', handleImpactCatalog],
  ['POST /v1/impact', handleImpactSimulation],
  ['POST /v1/plan', handlePlan],
  ['POST /v1/chat', handleChat],
]);

function mapRouteError(err: unknown): NetlifyResponse {
  if (err instanceof PayloadTooLargeError) {
    return errorResponse(413, 'payload_too_large', err.message, 'PAYLOAD_TOO_LARGE');
  }
  if (err instanceof PromptInjectionError) {
    return errorResponse(400, 'invalid_input', err.message, 'PROMPT_INJECTION_BLOCKED');
  }
  if (err instanceof BadRequestError) {
    return errorResponse(400, 'bad_request', err.message, 'BAD_REQUEST');
  }
  return errorResponse(500, 'internal_error', 'Unexpected server error.', 'INTERNAL_ERROR');
}

function resolveNotFoundResponse(routePath: string): NetlifyResponse {
  const pathExists = [...ROUTE_TABLE.keys()].some((key) => key.endsWith(` ${routePath}`));
  return pathExists
    ? errorResponse(405, 'method_not_allowed', 'Method not allowed.', 'HTTP_405')
    : errorResponse(404, 'not_found', 'Route not found.', 'HTTP_404');
}

/** Dispatch incoming Netlify Function HTTP events via route table with safe error envelopes. */
export async function handleApiRequest(event: NetlifyEvent): Promise<NetlifyResponse> {
  const method = (event.httpMethod ?? 'GET').toUpperCase();
  if (method === 'OPTIONS') return { statusCode: 204, headers: SECURITY_HEADERS, body: '' };

  const routePath = (event.path ?? '/').replace(/^\/(\.netlify\/functions\/api|api)/, '') || '/';
  const handler = ROUTE_TABLE.get(`${method} ${routePath}`);
  if (!handler) return resolveNotFoundResponse(routePath);

  try {
    return await handler(event);
  } catch (err) {
    return mapRouteError(err);
  }
}
