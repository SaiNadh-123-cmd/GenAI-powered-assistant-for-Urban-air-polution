import { useCallback, useEffect, useRef, useState } from 'react';
import {
  calculateImpact,
  fetchAirQuality,
  fetchImpactCatalog,
  generateActionPlan,
  sendChatQuestion,
} from '../services/api';
import type {
  ActionPlanResponse,
  AirQualityResponse,
  ChatMessage,
  ImpactActionCatalogItem,
  ImpactResponse,
  SelectedLocation,
  UserProfile,
} from '../types';
import {
  DEFAULT_LOCATION,
  DEFAULT_PROFILE,
  DEFAULT_SELECTED_ACTION_IDS,
} from '../utils/constants';

/** Return contract for the top-level VayuMitra orchestration hook. */
export interface UseSmogAssistantReturn {
  location: SelectedLocation;
  setLocation: (location: SelectedLocation) => void;
  simulatedNaqi: number | null;
  setSimulatedNaqi: (value: number | null) => void;
  profile: UserProfile;
  setProfile: (profile: UserProfile) => void;
  airQuality: AirQualityResponse | null;
  aqiLoading: boolean;
  aqiError: string | null;
  planResponse: ActionPlanResponse | null;
  planLoading: boolean;
  planError: string | null;
  catalog: ImpactActionCatalogItem[];
  selectedActionIds: string[];
  toggleImpactAction: (id: string) => void;
  commuteDays: number;
  setCommuteDays: (days: number) => void;
  householdSize: number;
  setHouseholdSize: (size: number) => void;
  impact: ImpactResponse | null;
  impactLoading: boolean;
  chatMessages: ChatMessage[];
  chatSending: boolean;
  chatError: string | null;
  loadAirQuality: () => Promise<void>;
  handleGeneratePlan: () => Promise<void>;
  handleSendChat: (question: string) => Promise<void>;
}

/**
 * Manage live/simulated AQI telemetry, structured action plans, deterministic
 * impact recalculation, and grounded Q&A state with stale-request cancellation.
 */
export function useSmogAssistant(): UseSmogAssistantReturn {
  const [location, setLocation] = useState<SelectedLocation>(DEFAULT_LOCATION);
  const [simulatedNaqi, setSimulatedNaqi] = useState<number | null>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  const [airQuality, setAirQuality] = useState<AirQualityResponse | null>(null);
  const [aqiLoading, setAqiLoading] = useState(true);
  const [aqiError, setAqiError] = useState<string | null>(null);

  const [planResponse, setPlanResponse] = useState<ActionPlanResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [catalog, setCatalog] = useState<ImpactActionCatalogItem[]>([]);
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([
    ...DEFAULT_SELECTED_ACTION_IDS,
  ]);
  const [commuteDays, setCommuteDays] = useState(5);
  const [householdSize, setHouseholdSize] = useState(4);
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [impactLoading, setImpactLoading] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const latestProfileRef = useRef<UserProfile>(profile);
  latestProfileRef.current = profile;

  const aqiAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);
  const impactAbortRef = useRef<AbortController | null>(null);

  const loadAirQuality = useCallback(async (): Promise<void> => {
    aqiAbortRef.current?.abort();
    const controller = new AbortController();
    aqiAbortRef.current = controller;

    setAqiLoading(true);
    setAqiError(null);
    try {
      const snapshot = await fetchAirQuality(
        {
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
        },
        controller.signal,
      );
      setAirQuality(snapshot);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setAqiError((err as Error).message || 'Could not load air quality data.');
      }
    } finally {
      setAqiLoading(false);
    }
  }, [location, simulatedNaqi]);

  const requestPlan = useCallback(
    async (activeProfile: UserProfile): Promise<void> => {
      planAbortRef.current?.abort();
      const controller = new AbortController();
      planAbortRef.current = controller;

      setPlanLoading(true);
      setPlanError(null);
      try {
        const planResult = await generateActionPlan(
          {
            locationName: location.name,
            latitude: location.latitude,
            longitude: location.longitude,
            simulatedNaqi,
            profile: activeProfile,
          },
          controller.signal,
        );
        setPlanResponse(planResult);
        setAirQuality(planResult.air_quality);
        if (planResult.plan.recommended_action_ids.length > 0) {
          setSelectedActionIds(planResult.plan.recommended_action_ids);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setPlanError((err as Error).message || 'Could not generate clean-air action plan.');
        }
      } finally {
        setPlanLoading(false);
      }
    },
    [location, simulatedNaqi],
  );

  const handleGeneratePlan = useCallback(
    () => requestPlan(latestProfileRef.current),
    [requestPlan],
  );

  useEffect(() => {
    void loadAirQuality();
    return () => aqiAbortRef.current?.abort();
  }, [loadAirQuality]);

  useEffect(() => {
    void requestPlan(latestProfileRef.current);
    return () => planAbortRef.current?.abort();
  }, [requestPlan]);

  useEffect(() => {
    const controller = new AbortController();
    fetchImpactCatalog(controller.signal)
      .then((items) => setCatalog(items))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setCatalog([]);
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!airQuality) return undefined;
    impactAbortRef.current?.abort();
    const controller = new AbortController();
    impactAbortRef.current = controller;

    setImpactLoading(true);
    calculateImpact(
      {
        selectedActionIds,
        baselinePm25: airQuality.current_pollutants.pm2_5,
        commuteDaysPerWeek: commuteDays,
        householdSize,
      },
      controller.signal,
    )
      .then((calculated) => setImpact(calculated))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setImpact(null);
        }
      })
      .finally(() => setImpactLoading(false));

    return () => controller.abort();
  }, [airQuality, selectedActionIds, commuteDays, householdSize]);

  const toggleImpactAction = useCallback((id: string): void => {
    setSelectedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const handleSendChat = useCallback(
    async (question: string): Promise<void> => {
      setChatError(null);
      const nextHistory: ChatMessage[] = [...chatMessages, { role: 'user', content: question }];
      setChatMessages(nextHistory);
      setChatSending(true);
      try {
        const reply = await sendChatQuestion({
          question,
          history: chatMessages,
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
          profile: latestProfileRef.current,
        });
        setChatMessages([
          ...nextHistory,
          {
            role: 'assistant',
            content: reply.answer,
            whyItMatters: reply.why_it_matters,
            source: reply.source,
          },
        ]);
      } catch (err) {
        setChatError((err as Error).message || 'Could not reach VayuMitra assistant.');
      } finally {
        setChatSending(false);
      }
    },
    [chatMessages, location, simulatedNaqi],
  );

  return {
    location,
    setLocation,
    simulatedNaqi,
    setSimulatedNaqi,
    profile,
    setProfile,
    airQuality,
    aqiLoading,
    aqiError,
    planResponse,
    planLoading,
    planError,
    catalog,
    selectedActionIds,
    toggleImpactAction,
    commuteDays,
    setCommuteDays,
    householdSize,
    setHouseholdSize,
    impact,
    impactLoading,
    chatMessages,
    chatSending,
    chatError,
    loadAirQuality,
    handleGeneratePlan,
    handleSendChat,
  };
}
