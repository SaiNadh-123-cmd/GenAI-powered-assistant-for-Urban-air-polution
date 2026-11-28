import { ActionPlanPanel } from './components/ActionPlanPanel';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LocationIntake } from './components/LocationIntake';
import { ProfileForm } from './components/ProfileForm';
import { SecondaryPanels } from './components/SecondaryPanels';
import { SmogDashboard } from './components/SmogDashboard';
import { useAccessibility } from './hooks/useAccessibility';
import { useSmogAssistant } from './hooks/useSmogAssistant';
import { buildPlanSpeechText } from './utils/speech';

/** Root application shell composing inclusive navigation, smog dashboard, planner, simulator, and chat. */
export function App() {
  const accessibility = useAccessibility();
  const assistant = useSmogAssistant();
  const speechText = buildPlanSpeechText(assistant.planResponse, assistant.location.name);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        highContrast={accessibility.highContrast}
        onToggleHighContrast={() => accessibility.setHighContrast((prev) => !prev)}
        textScale={accessibility.textScale}
        onChangeTextScale={accessibility.setTextScale}
        isSpeaking={accessibility.isSpeaking}
        speechSupported={accessibility.speechSupported}
        onReadAloud={() => accessibility.toggleReadAloud(speechText)}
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
              onReadPlan={() => accessibility.toggleReadAloud(speechText)}
              speechSupported={accessibility.speechSupported}
            />
          </div>
        </div>

        <SecondaryPanels assistant={assistant} />
      </main>

      <Footer />
    </div>
  );
}

export default App;
