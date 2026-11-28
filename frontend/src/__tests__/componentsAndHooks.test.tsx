import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AccessibilityToolbar } from '../components/AccessibilityToolbar';
import { ActionPlanPanel } from '../components/ActionPlanPanel';
import { AlertBanner } from '../components/AlertBanner';
import { CitySearchInput } from '../components/CitySearchInput';
import { CommunityToolkitCard } from '../components/CommunityToolkitCard';
import { HourlyForecastChart } from '../components/HourlyForecastChart';
import { ImpactMetricsGrid } from '../components/ImpactMetricsGrid';
import { ImpactSimulator } from '../components/ImpactSimulator';
import { ProfileForm } from '../components/ProfileForm';
import { SimulationOverrideCard } from '../components/SimulationOverrideCard';
import { SmogChat } from '../components/SmogChat';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../hooks/useAccessibility';
import { useAqiState } from '../hooks/useAqiState';
import { useChatState } from '../hooks/useChatState';
import { useCitySearch } from '../hooks/useCitySearch';
import { useImpactState } from '../hooks/useImpactState';
import { usePlanState } from '../hooks/usePlanState';
import type { NAQICategory, UserProfile } from '../types';
import { DEFAULT_LOCATION, DEFAULT_PROFILE } from '../utils/constants';
import { buildPlanSpeechText, isSpeechSupported, speakText, stopSpeech } from '../utils/speech';

describe('Component interactions, speech utility, and visual state coverage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders all 6 colorblind-safe NAQI StatusBadge categories', () => {
    const categories: Array<[NAQICategory, number, string]> = [
      ['Good', 35, '[GOOD · 35]'],
      ['Satisfactory', 80, '[SATISFACTORY · 80]'],
      ['Moderate', 150, '[MODERATE · 150]'],
      ['Poor', 250, '[POOR · 250]'],
      ['Very Poor', 340, '[VERY POOR · 340]'],
      ['Severe', 460, '[SEVERE · 460]'],
    ];
    for (const [cat, score, expected] of categories) {
      const { unmount } = render(<StatusBadge category={cat} naqi={score} />);
      expect(screen.getByText(expected)).toBeInTheDocument();
      unmount();
    }
  });

  it('handles ImpactMetricsGrid null state and ImpactSimulator range sliders', () => {
    const { rerender } = render(<ImpactMetricsGrid impact={null} isCalculating={true} />);
    expect(screen.getByText('0 kg/wk')).toBeInTheDocument();
    expect(screen.getByText('22 µg/m³ = 1 cig')).toBeInTheDocument();

    const onDays = vi.fn();
    const onSize = vi.fn();
    rerender(
      <ImpactSimulator
        catalog={[]}
        selectedActionIds={[]}
        onToggleAction={vi.fn()}
        commuteDaysPerWeek={5}
        onChangeCommuteDays={onDays}
        householdSize={4}
        onChangeHouseholdSize={onSize}
        impact={null}
        isCalculating={false}
      />,
    );
    fireEvent.change(screen.getByLabelText(/Commute days per week/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Household size/i), { target: { value: '6' } });
    expect(onDays).toHaveBeenCalledWith(3);
    expect(onSize).toHaveBeenCalledWith(6);
  });

  it('handles CitySearchInput typing, dropdown selection, and preset click', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              {
                name: 'Mumbai',
                admin1: 'Maharashtra',
                country: 'India',
                latitude: 19.076,
                longitude: 72.8777,
                timezone: 'Asia/Kolkata',
              },
            ]),
            { status: 200 },
          ),
      ),
    );

    render(<CitySearchInput location={DEFAULT_LOCATION} onSelectLocation={onSelect} />);
    const input = screen.getByRole('combobox');
    await user.type(input, 'Mum');
    const option = await screen.findByRole('button', { name: /Mumbai, Maharashtra/i });
    await user.click(option);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Mumbai, Maharashtra', latitude: 19.076 }),
    );
  });

  it('updates ProfileForm checkboxes, dropdowns, and notes cleanly', async () => {
    const user = userEvent.setup();
    const updated: UserProfile[] = [];
    render(
      <ProfileForm
        profile={DEFAULT_PROFILE}
        onChangeProfile={(p) => updated.push(p)}
        onGeneratePlan={vi.fn()}
        isGenerating={false}
      />,
    );
    await user.click(screen.getByLabelText(/Elderly/i));
    await user.selectOptions(screen.getByLabelText(/Home Type/i), 'hostel_pg');
    await user.selectOptions(screen.getByLabelText(/Daily Commute Mode/i), 'metro_bus');
    await user.selectOptions(screen.getByLabelText(/IAQ Budget Tier/i), 'zero_cost');
    await user.selectOptions(screen.getByLabelText(/Language & Reading Level/i), 'hinglish');
    await user.type(screen.getByLabelText(/Optional Context Notes/i), 'A');
    expect(updated.length).toBeGreaterThanOrEqual(6);
  });

  it('handles CommunityToolkitCard clipboard success and blocked error branches', async () => {
    const user = userEvent.setup();
    const card = {
      carpool_plan: 'Carpool plan',
      school_recess_advisory: 'Recess advisory',
      dust_suppression_notice: 'RWA Notice text',
    };
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('Denied'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<CommunityToolkitCard card={card} />);
    await user.click(screen.getByRole('button', { name: /Copy RWA Notice/i }));
    expect(await screen.findByText(/Notice Copied/i)).toBeInTheDocument();

    render(<CommunityToolkitCard card={card} />);
    const buttons = screen.getAllByRole('button', { name: /Copy RWA Notice/i });
    await user.click(buttons[buttons.length - 1]);
    expect(await screen.findByText(/Clipboard Blocked/i)).toBeInTheDocument();
  });

  it('triggers starter chat prompts and displays error alerts in SmogChat', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(
      <SmogChat
        messages={[]}
        onSendQuestion={onSend}
        isSending={false}
        error="Assistant offline"
        locationName="New Delhi"
        currentNaqi={320}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Assistant offline');
    await user.click(screen.getByRole('button', { name: /When is the safest time/i }));
    expect(onSend).toHaveBeenCalledWith('When is the safest time to open windows today?');
  });

  it('exercises Web Speech API wrapper functions and buildPlanSpeechText safely', () => {
    const cancel = vi.fn();
    const speak = vi.fn((u: { onstart?: () => void; onend?: () => void }) => {
      u.onstart?.();
      u.onend?.();
    });
    vi.stubGlobal('speechSynthesis', { cancel, speak });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class MockUtterance {
        lang = '';
        rate = 1;
        onstart?: () => void;
        onend?: () => void;
        onerror?: () => void;
      },
    );

    expect(isSpeechSupported()).toBe(true);
    const onStart = vi.fn();
    const onEnd = vi.fn();
    expect(speakText('Clean air plan', onStart, onEnd)).toBe(true);
    expect(onStart).toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalled();
    expect(speakText('   ')).toBe(false);
    stopSpeech();
    expect(cancel).toHaveBeenCalled();
    expect(buildPlanSpeechText(null, 'New Delhi')).toContain('New Delhi');
  });

  it('covers SimulationOverrideCard checkbox/slider/presets, empty chart, and toolbar states', async () => {
    const user = userEvent.setup();
    const onChangeSim = vi.fn();
    const { rerender } = render(
      <SimulationOverrideCard simulatedNaqi={null} onChangeSimulatedNaqi={onChangeSim} />,
    );
    await user.click(screen.getByLabelText(/Manual Severe Smog Simulation Override/i));
    expect(onChangeSim).toHaveBeenCalledWith(455);

    rerender(<SimulationOverrideCard simulatedNaqi={380} onChangeSimulatedNaqi={onChangeSim} />);
    await user.click(screen.getByRole('button', { name: '260' }));
    expect(onChangeSim).toHaveBeenCalledWith(260);
    fireEvent.change(screen.getByLabelText(/Simulated Indian NAQI/i), { target: { value: '420' } });
    expect(onChangeSim).toHaveBeenCalledWith(420);

    render(<HourlyForecastChart hourlyForecast={[]} />);
    render(
      <AccessibilityToolbar
        highContrast={true}
        onToggleHighContrast={vi.fn()}
        textScale="sm"
        onChangeTextScale={vi.fn()}
        isSpeaking={true}
        speechSupported={false}
        onReadAloud={vi.fn()}
      />,
    );
    expect(screen.getByText('High Contrast: On')).toBeInTheDocument();
    expect(screen.getByText('Stop Reading')).toBeInTheDocument();
  });

  it('covers useAccessibility narration toggle and hook error branches', async () => {
    vi.stubGlobal('speechSynthesis', {
      cancel: vi.fn(),
      speak: vi.fn((u: { onstart?: () => void }) => u.onstart?.()),
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
        onstart?: () => void;
      },
    );

    const { result: acc } = renderHook(() => useAccessibility());
    act(() => acc.current.toggleReadAloud('Daily smog summary'));
    expect(acc.current.isSpeaking).toBe(true);
    act(() => acc.current.toggleReadAloud('Daily smog summary'));
    expect(acc.current.isSpeaking).toBe(false);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('fail', { status: 500 })),
    );
    const profileRef = { current: DEFAULT_PROFILE };
    const { result: aqiHook } = renderHook(() => useAqiState(DEFAULT_LOCATION, null));
    await waitFor(() => expect(aqiHook.current.aqiError).toContain('500'));

    const { result: planHook } = renderHook(() =>
      usePlanState(DEFAULT_LOCATION, null, profileRef, vi.fn(), vi.fn()),
    );
    await waitFor(() => expect(planHook.current.planError).toContain('500'));

    const { result: chatHook } = renderHook(() => useChatState(DEFAULT_LOCATION, null, profileRef));
    await act(async () => {
      await chatHook.current.handleSendChat('Any tips?');
    });
    expect(chatHook.current.chatError).toContain('500');

    const { result: impactHook } = renderHook(() =>
      useImpactState({
        location_name: 'New Delhi',
        latitude: 28.61,
        longitude: 77.2,
        timezone: 'Asia/Kolkata',
        is_simulated: false,
        current_naqi: 200,
        current_category: 'Moderate',
        dominant_pollutant: 'PM2.5',
        us_aqi: 180,
        current_pollutants: {
          pm2_5: 90,
          pm10: 140,
          nitrogen_dioxide: 45,
          ozone: 40,
          carbon_monoxide_ug: 800,
        },
        safe_window: {
          start_time: '14:00',
          end_time: '16:00',
          avg_pm2_5: 60,
          avg_naqi: 100,
          naqi_category: 'Satisfactory',
          advisory: 'Brief airing.',
        },
        inversion_peak: {
          peak_time: '07:00',
          peak_pm2_5: 130,
          peak_naqi: 308,
          reason: 'Morning inversion.',
        },
        hourly_forecast: [],
        cached: false,
      }),
    );
    await waitFor(() => expect(impactHook.current.impact).toBeNull());

    vi.useFakeTimers();
    const { result: searchHook } = renderHook(() => useCitySearch('Delhi'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(360);
    });
    expect(searchHook.current.results).toEqual([]);
    vi.useRealTimers();
  });

  it('covers remaining AlertBanner, ActionPlanPanel idle, CitySearchInput preset/no-admin1, and api empty-error branches', async () => {
    const user = userEvent.setup();
    render(
      <>
        <AlertBanner message="Titleless error" variant="error" />
        <AlertBanner message="Titleless note" variant="warning" />
        <ActionPlanPanel
          planResponse={null}
          isLoading={false}
          error={null}
          onReadPlan={vi.fn()}
          speechSupported={false}
        />
      </>,
    );
    expect(screen.getByText('Titleless error')).toBeInTheDocument();
    expect(screen.getByText(/Select your household profile/i)).toBeInTheDocument();

    const onSelect = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify([
              {
                name: 'Singapore',
                admin1: null,
                country: 'Singapore',
                latitude: 1.35,
                longitude: 103.82,
                timezone: 'Asia/Singapore',
              },
            ]),
            { status: 200 },
          ),
      ),
    );
    render(<CitySearchInput location={DEFAULT_LOCATION} onSelectLocation={onSelect} />);
    await user.click(screen.getByRole('button', { name: 'Mumbai' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mumbai, Maharashtra' }));
    await user.type(screen.getByRole('combobox'), 'Sing');
    await user.click(await screen.findByRole('button', { name: /Singapore/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Singapore, Singapore' }),
    );

    const { fetchAirQuality } = await import('../services/api');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 500 })),
    );
    await expect(
      fetchAirQuality({
        locationName: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
        simulatedNaqi: 300,
      }),
    ).rejects.toMatchObject({ status: 500, code: 'HTTP_500' });
  });
});
