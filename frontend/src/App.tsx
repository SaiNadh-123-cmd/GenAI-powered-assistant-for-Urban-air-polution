import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ActionPlanPanel } from './components/ActionPlanPanel';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { LocationIntake } from './components/LocationIntake';
import { ProfileForm } from './components/ProfileForm';
import { SmogDashboard } from './components/SmogDashboard';
import { useAccessibility } from './hooks/useAccessibility';
import {
  calculateImpact,
  fetchAirQuality,
  fetchImpactCatalog,
  generateActionPlan,
  sendChatQuestion,
} from './services/api';
import type {
  ActionPlanResponse,
  AirQualityResponse,
  ChatMessage,
  ImpactActionCatalogItem,
  ImpactResponse,
  UserProfile,
} from './types';

const ImpactSimulator = lazy(() =>
  import('./components/ImpactSimulator').then((m) => ({ default: m.ImpactSimulator })),
);
const SmogChat = lazy(() =>
  import('./components/SmogChat').then((m) => ({ default: m.SmogChat })),
);

const DEFAULT_LOCATION = {
  name: 'New Delhi, Delhi',
  latitude: 28.6139,
  longitude: 77.209,
};

const DEFAULT_PROFILE: UserProfile = {
  persona: 'family',
  vulnerable_members: ['children'],
  home_type: 'apartment',
  commute_mode: 'petrol_car',
  budget_tier: 'low_cost',
  language: 'standard_english',
  household_notes: '',
};

export function App() {
  const accessibility = useAccessibility();

  const [location, setLocation] = useState(DEFAULT_LOCATION);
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
    'wet_mopping_draft_seal',
    'safe_window_ventilation',
    'diy_corsi_rosenthal',
    'shift_to_metro_bus',
  ]);
  const [commuteDays, setCommuteDays] = useState(5);
  const [householdSize, setHouseholdSize] = useState(4);
  const [impact, setImpact] = useState<ImpactResponse | null>(null);
  const [impactLoading, setImpactLoading] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const aqiAbortRef = useRef<AbortController | null>(null);
  const planAbortRef = useRef<AbortController | null>(null);
  const impactAbortRef = useRef<AbortController | null>(null);

  const loadAirQuality = useCallback(async () => {
    aqiAbortRef.current?.abort();
    const controller = new AbortController();
    aqiAbortRef.current = controller;

    setAqiLoading(true);
    setAqiError(null);
    try {
      const data = await fetchAirQuality(
        {
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
        },
        controller.signal,
      );
      setAirQuality(data);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setAqiError((err as Error).message || 'Could not load air quality data.');
      }
    } finally {
      setAqiLoading(false);
    }
  }, [location, simulatedNaqi]);

  const handleGeneratePlan = useCallback(async () => {
    planAbortRef.current?.abort();
    const controller = new AbortController();
    planAbortRef.current = controller;

    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await generateActionPlan(
        {
          locationName: location.name,
          latitude: location.latitude,
          longitude: location.longitude,
          simulatedNaqi,
          profile,
        },
        controller.signal,
      );
      setPlanResponse(res);
      setAirQuality(res.air_quality);
      if (res.plan.recommended_action_ids.length > 0) {
        setSelectedActionIds(res.plan.recommended_action_ids);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setPlanError((err as Error).message || 'Could not generate clean-air action plan.');
      }
    } finally {
      setPlanLoading(false);
    }
  }, [location, simulatedNaqi, profile]);

  useEffect(() => {
    void loadAirQuality();
    return () => aqiAbortRef.current?.abort();
  }, [loadAirQuality]);

  useEffect(() => {
    const controller = new AbortController();
    fetchImpactCatalog(controller.signal)
      .then((items) => setCatalog(items))
      .catch(() => {
        // Catalog loads cleanly when backend is reachable
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    void handleGeneratePlan();
    return () => planAbortRef.current?.abort();
    // Initial auto-plan on mount or location/simulation change; manual profile edits trigger via button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, simulatedNaqi]);

  useEffect(() => {
    if (!airQuality) return;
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
      .then((data) => setImpact(data))
      .catch(() => {
        // Ignore aborted impact updates
      })
      .finally(() => setImpactLoading(false));

    return () => controller.abort();
  }, [airQuality, selectedActionIds, commuteDays, householdSize]);

  const handleToggleImpactAction = (id: string) => {
    setSelectedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSendChat = async (question: string) => {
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
        profile,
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
  };

  const buildSpeechText = (): string => {
    if (!planResponse) {
      return `VayuMitra air quality update for ${location.name}.`;
    }
    const routineText = planResponse.plan.daily_routine
      .map((r) => `${r.period}: ${r.title}. ${r.action}`)
      .join(' ');
    return `${planResponse.plan.summary} Daily routine: ${routineText}`;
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
              location={location}
              onSelectLocation={setLocation}
              simulatedNaqi={simulatedNaqi}
              onChangeSimulatedNaqi={setSimulatedNaqi}
              onRefresh={() => void loadAirQuality()}
              isLoading={aqiLoading}
            />
            <ProfileForm
              profile={profile}
              onChangeProfile={setProfile}
              onGeneratePlan={() => void handleGeneratePlan()}
              isGenerating={planLoading}
            />
          </div>

          <div className="space-y-6 lg:col-span-7">
            <SmogDashboard airQuality={airQuality} isLoading={aqiLoading} error={aqiError} />
            <ActionPlanPanel
              planResponse={planResponse}
              isLoading={planLoading}
              error={planError}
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
            catalog={catalog}
            selectedActionIds={selectedActionIds}
            onToggleAction={handleToggleImpactAction}
            commuteDaysPerWeek={commuteDays}
            onChangeCommuteDays={setCommuteDays}
            householdSize={householdSize}
            onChangeHouseholdSize={setHouseholdSize}
            impact={impact}
            isCalculating={impactLoading}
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
            messages={chatMessages}
            onSendQuestion={handleSendChat}
            isSending={chatSending}
            error={chatError}
            locationName={location.name}
            currentNaqi={airQuality ? airQuality.current_naqi : null}
          />
        </Suspense>
      </main>

      <Footer />
    </div>
  );
}

export default App;
