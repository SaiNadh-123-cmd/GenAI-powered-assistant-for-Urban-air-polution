import type {
  ActionPlanResponse,
  AirQualityResponse,
  ChatMessage,
  ChatResponse,
  CitySearchResult,
  ImpactActionCatalogItem,
  ImpactResponse,
  UserProfile,
} from '../types';

const API_BASE =
  (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    (import.meta.env.VITE_API_URL as string | undefined)
  )?.replace(/\/+$/, '') || '/api/v1';

interface ApiErrorPayload {
  detail?: string;
  code?: string;
}

/** Typed domain error raised when a backend or serverless API call fails. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function safeJsonParse(rawText: string): ApiErrorPayload | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    return parsed && typeof parsed === 'object' ? (parsed as ApiErrorPayload) : null;
  } catch {
    return null;
  }
}

function parseErrorPayload(rawText: string, status: number): { message: string; code: string } {
  const fallback = { message: `Request failed (${status})`, code: `HTTP_${status}` };
  if (!rawText.trim()) return fallback;
  const parsed = rawText.trimStart().startsWith('{') ? safeJsonParse(rawText) : null;
  if (!parsed) {
    return { message: `${fallback.message}: ${rawText.slice(0, 120)}`, code: fallback.code };
  }
  return {
    message: parsed.detail ?? fallback.message,
    code: parsed.code ?? fallback.code,
  };
}

async function handleJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const rawText = await response.text();
    const { message, code } = parseErrorPayload(rawText, response.status);
    throw new ApiError(message, response.status, code);
  }
  return (await response.json()) as T;
}

async function postJson<TResponse>(
  endpoint: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<TResponse> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(body),
  });
  return handleJsonResponse<TResponse>(response);
}

/** Search city candidates via Open-Meteo Geocoding proxy endpoint. */
export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<CitySearchResult[]> {
  const url = `${API_BASE}/locations/search?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { signal });
  return handleJsonResponse<CitySearchResult[]>(response);
}

/** Fetch live or simulated Indian CPCB NAQI telemetry and 24-hour forecast. */
export async function fetchAirQuality(
  params: {
    locationName: string;
    latitude: number;
    longitude: number;
    simulatedNaqi: number | null;
  },
  signal?: AbortSignal,
): Promise<AirQualityResponse> {
  const search = new URLSearchParams({
    location_name: params.locationName,
    latitude: String(params.latitude),
    longitude: String(params.longitude),
  });
  if (params.simulatedNaqi !== null) {
    search.set('simulated_naqi', String(params.simulatedNaqi));
  }
  const response = await fetch(`${API_BASE}/air-quality?${search.toString()}`, { signal });
  return handleJsonResponse<AirQualityResponse>(response);
}

/** Generate a personalized, schema-validated clean-air action plan. */
export async function generateActionPlan(
  params: {
    locationName: string;
    latitude: number;
    longitude: number;
    simulatedNaqi: number | null;
    profile: UserProfile;
  },
  signal?: AbortSignal,
): Promise<ActionPlanResponse> {
  return postJson<ActionPlanResponse>(
    '/plan',
    {
      location_name: params.locationName,
      latitude: params.latitude,
      longitude: params.longitude,
      simulated_naqi: params.simulatedNaqi,
      profile: params.profile,
    },
    signal,
  );
}

/** Fetch the catalog of deterministic Impact Simulator interventions. */
export async function fetchImpactCatalog(signal?: AbortSignal): Promise<ImpactActionCatalogItem[]> {
  const response = await fetch(`${API_BASE}/impact/catalog`, { signal });
  return handleJsonResponse<ImpactActionCatalogItem[]>(response);
}

/** Deterministically calculate CO2, PM2.5, cigarette-equivalent, and INR savings. */
export async function calculateImpact(
  params: {
    selectedActionIds: string[];
    baselinePm25: number;
    commuteDaysPerWeek: number;
    householdSize: number;
  },
  signal?: AbortSignal,
): Promise<ImpactResponse> {
  return postJson<ImpactResponse>(
    '/impact',
    {
      selected_action_ids: params.selectedActionIds,
      baseline_pm2_5: params.baselinePm25,
      commute_days_per_week: params.commuteDaysPerWeek,
      household_size: params.householdSize,
    },
    signal,
  );
}

/** Send a grounded smog Q&A message to the assistant endpoint. */
export async function sendChatQuestion(
  params: {
    question: string;
    history: ChatMessage[];
    locationName: string;
    latitude: number;
    longitude: number;
    simulatedNaqi: number | null;
    profile: UserProfile;
  },
  signal?: AbortSignal,
): Promise<ChatResponse> {
  return postJson<ChatResponse>(
    '/chat',
    {
      question: params.question,
      history: params.history.map((msg) => ({ role: msg.role, content: msg.content })),
      location_name: params.locationName,
      latitude: params.latitude,
      longitude: params.longitude,
      simulated_naqi: params.simulatedNaqi,
      profile: params.profile,
    },
    signal,
  );
}
