import { useRef, useState } from 'react';
import type { SelectedLocation, UserProfile } from '../types';
import { DEFAULT_LOCATION, DEFAULT_PROFILE } from '../utils/constants';
import { useAqiState, type UseAqiStateReturn } from './useAqiState';
import { useChatState, type UseChatStateReturn } from './useChatState';
import { useImpactState, type UseImpactStateReturn } from './useImpactState';
import { usePlanState, type UsePlanStateReturn } from './usePlanState';

/** Return contract for the top-level VayuMitra orchestration hook. */
export interface UseSmogAssistantReturn
  extends UseAqiStateReturn, UsePlanStateReturn, UseImpactStateReturn, UseChatStateReturn {
  location: SelectedLocation;
  setLocation: (location: SelectedLocation) => void;
  simulatedNaqi: number | null;
  setSimulatedNaqi: (value: number | null) => void;
  profile: UserProfile;
  setProfile: (profile: UserProfile) => void;
}

/** Compose AQI telemetry, personalized planning, impact math, and Q&A state. */
export function useSmogAssistant(): UseSmogAssistantReturn {
  const [location, setLocation] = useState<SelectedLocation>(DEFAULT_LOCATION);
  const [simulatedNaqi, setSimulatedNaqi] = useState<number | null>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  const latestProfileRef = useRef<UserProfile>(profile);
  latestProfileRef.current = profile;

  const aqiState = useAqiState(location, simulatedNaqi);
  const impactState = useImpactState(aqiState.airQuality);
  const planState = usePlanState(
    location,
    simulatedNaqi,
    latestProfileRef,
    aqiState.setAirQuality,
    impactState.setSelectedActionIds,
  );
  const chatState = useChatState(location, simulatedNaqi, latestProfileRef);

  return {
    location,
    setLocation,
    simulatedNaqi,
    setSimulatedNaqi,
    profile,
    setProfile,
    ...aqiState,
    ...planState,
    ...impactState,
    ...chatState,
  };
}
