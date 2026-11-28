/**
 * Route-table dispatcher for VayuMitra Netlify serverless API endpoints.
 */

import { calculateDirectImpact, getImpactCatalog } from '../../shared/impact';
import type { ImpactRequest } from '../../shared/types';
import { PromptInjectionError, validateProfile, validateSafeInput } from '../../shared/validation';
import { getAirQuality, resetAqiCache, searchCities } from './aqiService';
import {
  generateActionPlan,
  generateChatReply,
  hasValidGeminiKey,
  resetPlanCache,
} from './genaiService';
import {
  BadRequestError,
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

/** Reset all serverless in-memory caches and rate buckets for clean tests. */
export function resetAllServerlessState(): void {
  resetAqiCache();
  resetPlanCache();
  resetRateLimits();
}

function parseCoordinates(source: Record<string, unknown>): {
  locationName: string;
  latitude: number;
  longitude: number;
  simulatedNaqi: number | null;
} {
  const rawName = typeof source.location_name === 'string' ? source.location_name : 'New Delhi';
  const locationName = validateSafeInput(rawName, 120) || 'New Delhi';
  const latitude = Math.max(-90, Math.min(90, Number(source.latitude ?? 28.6139)));
  const longitude = Math.max(-180, Math.min(180, Number(source.longitude ?? 77.209)));
  const rawSim = source.simulated_naqi;
  const hasSim = rawSim !== undefined && rawSim !== null && rawSim !== '';
  return { locationName, latitude, longitude, simulatedNaqi: hasSim ? Number(rawSim) : null };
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
    selected_action_ids: Array.isArray(body.selected_action_ids)
      ? body.selected_action_ids.map(String)
      : [],
    baseline_pm2_5: Number(body.baseline_pm2_5 ?? 0),
    commute_days_per_week: Number(body.commute_days_per_week ?? 5),
    household_size: Number(body.household_size ?? 4),
  };
  return jsonResponse(200, calculateDirectImpact(request));
}

async function handlePlan(event: NetlifyEvent): Promise<NetlifyResponse> {
  const blocked = guardAiRateLimit(event);
  if (blocked) return blocked;
  const body = parseJsonBody(event.body);
  const coords = parseCoordinates(body);
  const profile = validateProfile(body.profile);
  const airQuality = await getAirQuality(
    coords.locationName,
    coords.latitude,
    coords.longitude,
    coords.simulatedNaqi,
  );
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
  const coords = parseCoordinates(body);
  const profile = validateProfile(body.profile);
  const airQuality = await getAirQuality(
    coords.locationName,
    coords.latitude,
    coords.longitude,
    coords.simulatedNaqi,
  );
  return jsonResponse(200, await generateChatReply(question, profile, airQuality));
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
