import { useCallback, useEffect, useRef, useState } from 'react';
import { generateActionPlan } from '../services/api';
import type {
  ActionPlanResponse,
  AirQualityResponse,
  SelectedLocation,
  UserProfile,
} from '../types';

/** Return contract for personalized action plan generation state. */
export interface UsePlanStateReturn {
  planResponse: ActionPlanResponse | null;
  planLoading: boolean;
  planError: string | null;
  handleGeneratePlan: () => Promise<void>;
}

function handlePlanError(
  err: unknown,
  signal: AbortSignal,
  setPlanError: (msg: string) => void,
): void {
  if ((err as Error).name !== 'AbortError' && !signal.aborted) {
    setPlanError((err as Error).message || 'Could not generate clean-air action plan.');
  }
}

/** Manage clean-air plan generation requests with stale-request cancellation. */
export function usePlanState(
  location: SelectedLocation,
  simulatedNaqi: number | null,
  profileRef: React.MutableRefObject<UserProfile>,
  onAirQualitySynced: (aq: AirQualityResponse) => void,
  onRecommendedActions: (ids: string[]) => void,
): UsePlanStateReturn {
  const [planResponse, setPlanResponse] = useState<ActionPlanResponse | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const requestPlan = useCallback(
    async (activeProfile: UserProfile): Promise<void> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setPlanLoading(true);
      setPlanError(null);
      try {
        const res = await generateActionPlan(
          {
            locationName: location.name,
            latitude: location.latitude,
            longitude: location.longitude,
            simulatedNaqi,
            profile: activeProfile,
          },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setPlanResponse(res);
        onAirQualitySynced(res.air_quality);
        if (res.plan.recommended_action_ids.length > 0) {
          onRecommendedActions(res.plan.recommended_action_ids);
        }
      } catch (err) {
        handlePlanError(err, controller.signal, setPlanError);
      } finally {
        if (!controller.signal.aborted) setPlanLoading(false);
      }
    },
    [location, simulatedNaqi, onAirQualitySynced, onRecommendedActions],
  );

  const handleGeneratePlan = useCallback(
    () => requestPlan(profileRef.current),
    [requestPlan, profileRef],
  );

  useEffect(() => {
    void requestPlan(profileRef.current);
    return () => abortRef.current?.abort();
  }, [requestPlan, profileRef]);

  return { planResponse, planLoading, planError, handleGeneratePlan };
}
