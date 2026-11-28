import { lazy, Suspense } from 'react';
import { ActionPlanPanel } from './components/ActionPlanPanel';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LocationIntake } from './components/LocationIntake';
import { ProfileForm } from './components/ProfileForm';
import { SmogDashboard } from './components/SmogDashboard';
import { useAccessibility } from './hooks/useAccessibility';
import { useSmogAssistant } from './hooks/useSmogAssistant';

const ImpactSimulator = lazy(() =>
  import('./components/ImpactSimulator').then((module) => ({ default: module.ImpactSimulator })),
);
const SmogChat = lazy(() =>
  import('./components/SmogChat').then((module) => ({ default: module.SmogChat })),
);

/** Root application shell composing inclusive navigation, smog dashboard, planner, simulator, and chat. */
export function App() {
  const accessibility = useAccessibility();
  const assistant = useSmogAssistant();

  const buildSpeechText = (): string => {
    if (!assistant.planResponse) {
      return `VayuMitra air quality update for ${assistant.location.name}.`;
    }
    const routineText = assistant.planResponse.plan.daily_routine
      .map((block) => `${block.period}: ${block.title}. ${block.action}`)
      .join(' ');
    return `${assistant.planResponse.plan.summary} Daily routine: ${routineText}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        highContrast={accessibility.highContrast}
        onToggleHighContrast={() => accessibility.setHighContrast((prev) => !prev)}
        textScale={accessibility.textScale}
        onChangeTextScale={accessibility.setTextScale}
        isSpeaking={accessibility.isSpeaking}
        speechSupported={accessibility.speechSupported}
        onReadAloud={() => accessibility.toggleReadAloud(buildSpeechText())}
      />

      <main id="main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <LocationIntake
              location={assistant.location}
              onSelectLocation={assistant.setLocation}
              simulatedNaqi={assistant.simulatedNaqi}
              onChangeSimulatedNaqi={assistant.setSimulatedNaqi}
              onRefresh={() => void assistant.loadAirQuality()}
              isLoading={assistant.aqiLoading}
            />
            <ProfileForm
              profile={assistant.profile}
              onChangeProfile={assistant.setProfile}
              onGeneratePlan={() => void assistant.handleGeneratePlan()}
              isGenerating={assistant.planLoading}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            <SmogDashboard
              airQuality={assistant.airQuality}
              isLoading={assistant.aqiLoading}
              error={assistant.aqiError}
            />
            <ActionPlanPanel
              planResponse={assistant.planResponse}
              isLoading={assistant.planLoading}
              error={assistant.planError}
              onReadPlan={() => accessibility.toggleReadAloud(buildSpeechText())}
              speechSupported={accessibility.speechSupported}
            />
          </div>
        </div>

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
      </main>

      <Footer />
    </div>
  );
}

export default App;
