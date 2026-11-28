import { Sparkles, Volume2 } from 'lucide-react';
import type { ActionPlanResponse } from '../types';
import { AlertBanner } from './AlertBanner';
import { AlternativesList } from './AlternativesList';
import { CommunityToolkitCard } from './CommunityToolkitCard';
import { IaqHacksList } from './IaqHacksList';
import { RoutineGrid } from './RoutineGrid';

/** Props for the personalized clean-air action plan panel. */
export interface ActionPlanPanelProps {
  planResponse: ActionPlanResponse | null;
  isLoading: boolean;
  error: string | null;
  onReadPlan: () => void;
  speechSupported: boolean;
}

function ActionPlanHeader({
  source,
  modelUsed,
  cached,
  speechSupported,
  onReadPlan,
}: {
  source: 'gemini' | 'deterministic_fallback';
  modelUsed: string;
  cached: boolean;
  speechSupported: boolean;
  onReadPlan: () => void;
}) {
  const engineLabel = source === 'gemini' ? `Gemini (${modelUsed})` : 'Deterministic Expert Engine';

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-teal-700" aria-hidden="true" />
          <h2 id="plan-heading" className="text-lg font-semibold text-slate-900 hc-muted">
            3. Personalized Clean-Air Action Plan
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-600 hc-muted">
          Engine: <strong>{engineLabel}</strong>
          {cached ? ' · Cached (30m)' : ''}
        </p>
      </div>
      <button
        type="button"
        onClick={onReadPlan}
        disabled={!speechSupported}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 hc-surface"
      >
        <Volume2 className="h-4 w-4" aria-hidden="true" />
        <span>Listen to Plan</span>
      </button>
    </div>
  );
}

function ActionPlanEmptyState({ isLoading }: { isLoading: boolean }) {
  return (
    <section
      id="action-plan"
      aria-labelledby="plan-heading"
      aria-busy={isLoading}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <h2 id="plan-heading" className="text-lg font-semibold text-slate-900 hc-muted">
        3. Personalized Clean-Air Action Plan
      </h2>
      <p className="mt-2 text-sm text-slate-600 hc-muted">
        {isLoading
          ? 'Generating your tailored routine and budget-filtered indoor air hacks...'
          : 'Select your household profile and click "Generate Clean-Air Plan" to begin.'}
      </p>
    </section>
  );
}

/** Render daily routine, budget-filtered IAQ hacks, sustainable swaps, and optional RWA card. */
export function ActionPlanPanel({
  planResponse,
  isLoading,
  error,
  onReadPlan,
  speechSupported,
}: ActionPlanPanelProps) {
  if (error) {
    return (
      <AlertBanner
        id="action-plan"
        headingId="plan-heading"
        title="3. Personalized Clean-Air Action Plan"
        message={error}
        variant="error"
      />
    );
  }
  if (!planResponse) return <ActionPlanEmptyState isLoading={isLoading} />;

  const { plan, source, model_used, cached, medical_disclaimer } = planResponse;
  return (
    <section
      id="action-plan"
      aria-labelledby="plan-heading"
      aria-busy={isLoading}
      aria-live="polite"
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <ActionPlanHeader
        source={source}
        modelUsed={model_used}
        cached={cached}
        speechSupported={speechSupported}
        onReadPlan={onReadPlan}
      />
      <p className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm font-medium text-teal-950 hc-surface hc-muted">
        {plan.summary}
      </p>
      <AlertBanner title="Medical disclaimer" message={medical_disclaimer} variant="warning" />
      <RoutineGrid routine={plan.daily_routine} />
      <div className="grid gap-5 lg:grid-cols-2">
        <IaqHacksList hacks={plan.iaq_hacks} />
        <AlternativesList alternatives={plan.sustainable_alternatives} />
      </div>
      {plan.community_action_card && <CommunityToolkitCard card={plan.community_action_card} />}
    </section>
  );
}
