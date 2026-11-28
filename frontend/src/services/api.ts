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
  error?: string;
}

async function handleJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as ApiErrorPayload;
      if (payload.detail) {
        message = payload.detail;
      }
    } catch {
      // Ignore JSON parse error on non-JSON error responses
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<CitySearchResult[]> {
  const url = `${API_BASE}/locations/search?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal });
  return handleJsonResponse<CitySearchResult[]>(res);
}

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
  const res = await fetch(`${API_BASE}/air-quality?${search.toString()}`, { signal });
  return handleJsonResponse<AirQualityResponse>(res);
}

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
  const res = await fetch(`${API_BASE}/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      location_name: params.locationName,
      latitude: params.latitude,
      longitude: params.longitude,
      simulated_naqi: params.simulatedNaqi,
      profile: params.profile,
    }),
  });
  return handleJsonResponse<ActionPlanResponse>(res);
}

export async function fetchImpactCatalog(
  signal?: AbortSignal,
): Promise<ImpactActionCatalogItem[]> {
  const res = await fetch(`${API_BASE}/impact/catalog`, { signal });
  return handleJsonResponse<ImpactActionCatalogItem[]>(res);
}

export async function calculateImpact(
  params: {
    selectedActionIds: string[];
    baselinePm25: number;
    commuteDaysPerWeek: number;
    householdSize: number;
  },
  signal?: AbortSignal,
): Promise<ImpactResponse> {
  const res = await fetch(`${API_BASE}/impact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      selected_action_ids: params.selectedActionIds,
      baseline_pm2_5: params.baselinePm25,
      commute_days_per_week: params.commuteDaysPerWeek,
      household_size: params.householdSize,
    }),
  });
  return handleJsonResponse<ImpactResponse>(res);
}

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
  const res = await fetch(`${API_BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      question: params.question,
      history: params.history.map((m) => ({ role: m.role, content: m.content })),
      location_name: params.locationName,
      latitude: params.latitude,
      longitude: params.longitude,
      simulated_naqi: params.simulatedNaqi,
      profile: params.profile,
    }),
  });
  return handleJsonResponse<ChatResponse>(res);
}
