import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Home,
  Leaf,
  Megaphone,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import type { ActionPlanResponse } from '../types';

interface ActionPlanPanelProps {
  planResponse: ActionPlanResponse | null;
  isLoading: boolean;
  error: string | null;
  onReadPlan: () => void;
  speechSupported: boolean;
}

export function ActionPlanPanel({
  planResponse,
  isLoading,
  error,
  onReadPlan,
  speechSupported,
}: ActionPlanPanelProps) {
  const [copiedNotice, setCopiedNotice] = useState(false);

  const handleCopyNotice = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  if (error) {
    return (
      <section
        id="action-plan"
        aria-labelledby="plan-heading"
        role="alert"
        className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-900 hc-surface"
      >
        <h2 id="plan-heading" className="text-lg font-semibold">
          Personalized Clean-Air Action Plan
        </h2>
        <p className="mt-1 text-sm">{error}</p>
      </section>
    );
  }

  if (!planResponse) {
    return (
      <section
        id="action-plan"
        aria-labelledby="plan-heading"
        aria-busy={isLoading}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
      >
        <h2 id="plan-heading" className="text-lg font-semibold text-slate-900 hc-muted">
          Personalized Clean-Air Action Plan
        </h2>
        <p className="mt-2 text-sm text-slate-600 hc-muted">
          {isLoading
            ? 'Generating your tailored routine and budget-filtered indoor air hacks...'
            : 'Select your household profile and click "Generate Clean-Air Plan" to begin.'}
        </p>
      </section>
    );
  }

  const { plan, source, model_used, cached, medical_disclaimer } = planResponse;

  return (
    <section
      id="action-plan"
      aria-labelledby="plan-heading"
      aria-busy={isLoading}
      aria-live="polite"
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 id="plan-heading" className="text-lg font-semibold text-slate-900 hc-muted">
              3. Personalized Clean-Air Action Plan
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 hc-muted">
            Engine:{' '}
            <strong>
              {source === 'gemini' ? `Gemini (${model_used})` : 'Deterministic Expert Engine'}
            </strong>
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

      <p className="rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-sm font-medium text-teal-950 hc-surface hc-muted">
        {plan.summary}
      </p>

      <div
        role="note"
        aria-label="Medical disclaimer"
        className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 hc-surface hc-muted"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <p>{medical_disclaimer}</p>
      </div>

      <div>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
          <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>Low-Emission Daily Routine</span>
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {plan.daily_routine.map((block) => (
            <article
              key={block.period}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-teal-700 px-2 py-0.5 text-xs font-bold text-white">
                  {block.period}
                </span>
                <span className="text-xs font-medium text-slate-600 hc-muted">
                  {block.time_window}
                </span>
              </div>
              <h4 className="mt-2 text-sm font-bold text-slate-900 hc-muted">{block.title}</h4>
              <p className="mt-1 text-sm text-slate-800 hc-muted">{block.action}</p>
              <p className="mt-2 text-xs text-teal-900 hc-muted">
                <strong>Why it helps:</strong> {block.why_it_helps}
              </p>
            </article>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
            <Home className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Indoor Air Quality (IAQ) Hacks</span>
          </h3>
          <div className="space-y-3">
            {plan.iaq_hacks.map((hack) => (
              <article
                key={hack.title}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 hc-muted">{hack.title}</h4>
                  <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-800 hc-surface">
                    {hack.estimated_cost_inr}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-800 hc-muted">{hack.description}</p>
                <p className="mt-2 text-xs text-teal-900 hc-muted">
                  <strong>Why it works:</strong> {hack.why_it_works}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900 hc-muted">
            <Leaf className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <span>Sustainable Alternatives</span>
          </h3>
          <div className="space-y-3">
            {plan.sustainable_alternatives.map((alt) => (
              <article
                key={alt.habit_area}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface"
              >
                <div className="text-xs font-bold uppercase tracking-wide text-teal-800 hc-muted">
                  {alt.habit_area}
                </div>
                <p className="mt-1 text-xs text-slate-600 hc-muted">
                  Current: {alt.current_habit}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 hc-muted">
                  Swap: {alt.recommended_swap}
                </p>
                <p className="mt-1.5 text-xs text-teal-900 hc-muted">
                  <strong>Impact:</strong> {alt.impact_note}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>

      {plan.community_action_card && (
        <div className="rounded-2xl border-2 border-teal-700 bg-teal-50 p-4 hc-surface">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-teal-800" aria-hidden="true" />
              <h3 className="text-base font-bold text-teal-950 hc-muted">
                Community / RWA Action Toolkit
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyNotice(plan.community_action_card?.dust_suppression_notice ?? '')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-white px-3 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100 hc-surface"
            >
              {copiedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Notice Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy RWA Notice</span>
                </>
              )}
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
              <h4 className="font-bold text-slate-900 hc-muted">Neighbourhood Carpool</h4>
              <p className="mt-1 text-xs">{plan.community_action_card.carpool_plan}</p>
            </div>
            <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
              <h4 className="font-bold text-slate-900 hc-muted">School Recess Advisory</h4>
              <p className="mt-1 text-xs">{plan.community_action_card.school_recess_advisory}</p>
            </div>
            <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
              <h4 className="font-bold text-slate-900 hc-muted">Dust-Suppression Notice</h4>
              <p className="mt-1 text-xs">{plan.community_action_card.dust_suppression_notice}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
