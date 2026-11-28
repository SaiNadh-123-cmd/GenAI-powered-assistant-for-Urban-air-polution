import { useCallback, useEffect, useRef, useState } from 'react';
import { calculateImpact, fetchImpactCatalog } from '../services/api';
import type { AirQualityResponse, ImpactActionCatalogItem, ImpactResponse } from '../types';
import { DEFAULT_SELECTED_ACTION_IDS } from '../utils/constants';

/** Return contract for deterministic Direct-Impact Simulator state. */
export interface UseImpactStateReturn {
  catalog: ImpactActionCatalogItem[];
  selectedActionIds: string[];
  setSelectedActionIds: (ids: string[]) => void;
  toggleImpactAction: (id: string) => void;
  commuteDays: number;
  setCommuteDays: (days: number) => void;
  householdSize: number;
  setHouseholdSize: (size: number) => void;
  impact: ImpactResponse | null;
  impactLoading: boolean;
}

function useImpactCatalog(): ImpactActionCatalogItem[] {
  const [catalog, setCatalog] = useState<ImpactActionCatalogItem[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    fetchImpactCatalog(controller.signal)
      .then((items) => setCatalog(items))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') setCatalog([]);
      });
    return () => controller.abort();
  }, []);
  return catalog;
}

/** Manage Direct-Impact Simulator selections, catalog loading, and live recalculation. */
export function useImpactState(airQuality: AirQualityResponse | null): UseImpactStateReturn {
  const catalog = useImpactCatalog();
  const [selectedActionIds, setSelectedActionIds] = useState<string[]>([
    ...DEFAULT_SELECTED_ACTION_IDS,
  ]);
  const [commuteDays, setCommuteDays] = useState(5);
  const [householdSize, setHouseholdSize] = useState(4);
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [impactLoading, setImpactLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!airQuality) return undefined;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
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
      .then((calculated) => {
        if (!controller.signal.aborted) setImpact(calculated);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) setImpact(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setImpactLoading(false);
      });
    return () => controller.abort();
  }, [airQuality, selectedActionIds, commuteDays, householdSize]);

  const toggleImpactAction = useCallback((id: string): void => {
    setSelectedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  return {
    catalog,
    selectedActionIds,
    setSelectedActionIds,
    toggleImpactAction,
    commuteDays,
    setCommuteDays,
    householdSize,
    setHouseholdSize,
    impact,
    impactLoading,
  };
}
