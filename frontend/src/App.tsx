import { useCallback, useMemo } from 'react';
import { ActionPlanPanel } from './components/ActionPlanPanel';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LocationIntake } from './components/LocationIntake';
import { ProfileForm } from './components/ProfileForm';
import { SecondaryPanels } from './components/SecondaryPanels';
import { SmogDashboard } from './components/SmogDashboard';
import { useAccessibility } from './hooks/useAccessibility';
import { useSmogAssistant, type UseSmogAssistantReturn } from './hooks/useSmogAssistant';
import { buildPlanSpeechText } from './utils/speech';

function PrimaryColumns({
  assistant,
  speechSupported,
  onRefreshAqi,
  onGeneratePlan,
  onReadAloud,
}: {
  assistant: UseSmogAssistantReturn;
  speechSupported: boolean;
  onRefreshAqi: () => void;
  onGeneratePlan: () => void;
  onReadAloud: () => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-5">
        <LocationIntake
          location={assistant.location}
          onSelectLocation={assistant.setLocation}
          simulatedNaqi={assistant.simulatedNaqi}
          onChangeSimulatedNaqi={assistant.setSimulatedNaqi}
          onRefresh={onRefreshAqi}
          isLoading={assistant.aqiLoading}
        />
        <ProfileForm
          profile={assistant.profile}
          onChangeProfile={assistant.setProfile}
          onGeneratePlan={onGeneratePlan}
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
          onReadPlan={onReadAloud}
          speechSupported={speechSupported}
        />
      </div>
    </div>
  );
}

/** Root application shell composing inclusive navigation, smog dashboard, planner, simulator, and chat. */
export function App() {
  const {
    highContrast,
    setHighContrast,
    textScale,
    setTextScale,
    isSpeaking,
    speechSupported,
    toggleReadAloud,
  } = useAccessibility();
  const assistant = useSmogAssistant();
  const { planResponse, location, loadAirQuality, handleGeneratePlan: triggerPlan } = assistant;
  const speechText = useMemo(
    () => buildPlanSpeechText(planResponse, location.name),
    [planResponse, location.name],
  );
  const handleToggleHighContrast = useCallback(
    () => setHighContrast((prev) => !prev),
    [setHighContrast],
  );
  const handleReadAloud = useCallback(
    () => toggleReadAloud(speechText),
    [toggleReadAloud, speechText],
  );
  const handleRefreshAqi = useCallback(() => void loadAirQuality(), [loadAirQuality]);
  const handleGeneratePlan = useCallback(() => void triggerPlan(), [triggerPlan]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        highContrast={highContrast}
        onToggleHighContrast={handleToggleHighContrast}
        textScale={textScale}
        onChangeTextScale={setTextScale}
        isSpeaking={isSpeaking}
        speechSupported={speechSupported}
        onReadAloud={handleReadAloud}
      />
      <main id="main-content" className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <PrimaryColumns
          assistant={assistant}
          speechSupported={speechSupported}
          onRefreshAqi={handleRefreshAqi}
          onGeneratePlan={handleGeneratePlan}
          onReadAloud={handleReadAloud}
        />
        <SecondaryPanels assistant={assistant} />
      </main>
      <Footer />
    </div>
  );
}

export default App;
