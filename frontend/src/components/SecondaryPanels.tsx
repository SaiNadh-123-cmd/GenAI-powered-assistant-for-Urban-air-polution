import { lazy, Suspense } from 'react';
import type { UseSmogAssistantReturn } from '../hooks/useSmogAssistant';

const ImpactSimulator = lazy(() =>
  import('./ImpactSimulator').then((module) => ({ default: module.ImpactSimulator })),
);
const SmogChat = lazy(() => import('./SmogChat').then((module) => ({ default: module.SmogChat })));

/** Props for the lazy-loaded Impact Simulator and Grounded Chat panels. */
export interface SecondaryPanelsProps {
  assistant: UseSmogAssistantReturn;
}

/** Lazy-load secondary interactive panels with accessible Suspense fallbacks. */
export function SecondaryPanels({ assistant }: SecondaryPanelsProps) {
  return (
    <>
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            Loading Direct-Impact Simulator...
          </div>
        }
      >
        <ImpactSimulator
          catalog={assistant.catalog}
          selectedActionIds={assistant.selectedActionIds}
          onToggleAction={assistant.toggleImpactAction}
          commuteDaysPerWeek={assistant.commuteDays}
          onChangeCommuteDays={assistant.setCommuteDays}
          householdSize={assistant.householdSize}
          onChangeHouseholdSize={assistant.setHouseholdSize}
          impact={assistant.impact}
          isCalculating={assistant.impactLoading}
        />
      </Suspense>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
            Loading Grounded Smog Q&amp;A Assistant...
          </div>
        }
      >
        <SmogChat
          messages={assistant.chatMessages}
          onSendQuestion={assistant.handleSendChat}
          isSending={assistant.chatSending}
          error={assistant.chatError}
          locationName={assistant.location.name}
          currentNaqi={assistant.airQuality ? assistant.airQuality.current_naqi : null}
        />
      </Suspense>
    </>
  );
}
