import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type {
  ActionPlanResponse,
  AirQualityResponse,
  ImpactActionCatalogItem,
  ImpactResponse,
} from '../types';

const mockAirQuality: AirQualityResponse = {
  location_name: 'New Delhi, Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  is_simulated: true,
  current_naqi: 455,
  current_category: 'Severe',
  dominant_pollutant: 'PM2.5',
  us_aqi: 418,
  current_pollutants: {
    pm2_5: 320.5,
    pm10: 460.0,
    nitrogen_dioxide: 92.0,
    ozone: 38.0,
    carbon_monoxide_ug: 2800.0,
  },
  safe_window: {
    start_time: '2026-11-28T14:00',
    end_time: '2026-11-28T16:00',
    avg_pm2_5: 148.0,
    avg_naqi: 322,
    naqi_category: 'Very Poor',
    advisory: 'Keep ventilation brief and run filtration right after.',
  },
  inversion_peak: {
    peak_time: '2026-11-28T07:00',
    peak_pm2_5: 350.0,
    peak_naqi: 477,
    reason: 'Morning thermal inversion traps ground-level emissions.',
  },
  hourly_forecast: Array.from({ length: 24 }, (_, idx) => ({
    time: `2026-11-28T${String(idx).padStart(2, '0')}:00`,
    pm2_5: idx >= 13 && idx <= 15 ? 148 : 300,
    pm10: 400,
    nitrogen_dioxide: 80,
    ozone: 35,
    carbon_monoxide_ug: 2000,
    us_aqi: 350,
    naqi: idx >= 13 && idx <= 15 ? 322 : 440,
    naqi_category: idx >= 13 && idx <= 15 ? 'Very Poor' : 'Severe',
  })),
  cached: false,
};

const mockCatalog: ImpactActionCatalogItem[] = [
  {
    id: 'wet_mopping_draft_seal',
    title: 'Wet Mopping & Window/Door Draft Sealing',
    category: 'indoor',
    description: 'Damp mop and seal door gaps.',
    budget_tier: 'zero_cost',
    formula_summary: '18% indoor PM2.5 reduction',
    source_citation: 'CPCB Guidelines',
  },
  {
    id: 'diy_corsi_rosenthal',
    title: 'DIY MERV-13 Corsi-Rosenthal Box Purifier',
    category: 'indoor',
    description: 'MERV-13 filter taped to box fan.',
    budget_tier: 'low_cost',
    formula_summary: '45% indoor PM2.5 reduction',
    source_citation: 'UC Davis CADR study',
  },
];

const mockImpact: ImpactResponse = {
  co2_avoided_kg_week: 14.2,
  co2_avoided_kg_month: 61.49,
  baseline_indoor_pm25: 208.33,
  reduced_indoor_pm25: 93.95,
  indoor_pm25_reduction_ug: 114.38,
  indoor_pm25_reduction_pct: 54.9,
  cigarettes_avoided_per_day: 5.2,
  cigarettes_avoided_per_month: 156.0,
  monthly_savings_inr: 2750,
  methodology_notes: ['Baseline Indoor PM2.5 = Outdoor PM2.5 × 0.65'],
  breakdown: [],
};

function makePlanResponse(persona: 'family' | 'community'): ActionPlanResponse {
  return {
    plan: {
      summary: `${persona === 'community' ? 'RWA Community' : 'Family'} Severe Smog Plan.`,
      daily_routine: [
        {
          period: 'Morning',
          time_window: '06:00–10:30',
          title: 'Stay Indoors',
          action: 'Keep windows sealed.',
          why_it_helps: 'Avoids peak thermal inversion.',
        },
        {
          period: 'Afternoon',
          time_window: '14:00–16:00',
          title: 'Safe Window Airing',
          action: 'Brief 15-minute cross-ventilation.',
          why_it_helps: 'Lowest PM2.5 window.',
        },
        {
          period: 'Evening',
          time_window: '17:30–21:00',
          title: 'Clean Cooking',
          action: 'Use kitchen exhaust.',
          why_it_helps: 'Prevents indoor combustion spikes.',
        },
        {
          period: 'Night',
          time_window: '21:00–06:00',
          title: 'Filtered Sleep',
          action: 'Run bedroom purifier overnight.',
          why_it_helps: 'Lowers 8-hour sleep exposure.',
        },
      ],
      iaq_hacks: [
        {
          title: 'Wet Mopping',
          description: 'Replace dry sweeping.',
          estimated_cost_inr: '₹0',
          budget_tier: 'zero_cost',
          why_it_works: 'Stops dust resuspension.',
        },
        {
          title: 'DIY Corsi-Rosenthal Box',
          description: 'MERV-13 + box fan.',
          estimated_cost_inr: '₹1,600',
          budget_tier: 'low_cost',
          why_it_works: 'Cuts bedroom PM2.5 by ~45%.',
        },
      ],
      sustainable_alternatives: [
        {
          habit_area: 'Commute',
          current_habit: 'Petrol car',
          recommended_swap: 'Take Metro',
          impact_note: 'Saves 14.2 kg CO2/wk.',
        },
        {
          habit_area: 'Household',
          current_habit: 'Incense burning',
          recommended_swap: 'Pause incense',
          impact_note: 'Eliminates indoor spikes.',
        },
      ],
      community_action_card:
        persona === 'community'
          ? {
              carpool_plan: 'Organize 3-family school carpool.',
              school_recess_advisory: 'Move recess indoors above NAQI 300.',
              dust_suppression_notice: 'RWA NOTICE: Wet-sweep lanes daily.',
            }
          : null,
      recommended_action_ids: ['wet_mopping_draft_seal', 'diy_corsi_rosenthal'],
    },
    source: 'deterministic_fallback',
    model_used: 'vayumitra-deterministic-v1',
    cached: false,
    medical_disclaimer: 'Environmental guidance only — consult a doctor if symptoms occur.',
    air_quality: mockAirQuality,
  };
}

function resolvePlanResponse(init?: RequestInit): Response {
  const rawBody = init?.body ? String(init.body) : '';
  const persona = rawBody.includes('"community"') ? 'community' : 'family';
  return new Response(JSON.stringify(makePlanResponse(persona)), { status: 200 });
}

function resolveMockRoute(url: string, init?: RequestInit): Response {
  if (url.includes('/air-quality'))
    return new Response(JSON.stringify(mockAirQuality), { status: 200 });
  if (url.includes('/impact/catalog'))
    return new Response(JSON.stringify(mockCatalog), { status: 200 });
  if (url.includes('/impact')) return new Response(JSON.stringify(mockImpact), { status: 200 });
  if (url.includes('/plan')) return resolvePlanResponse(init);
  if (url.includes('/chat')) {
    return new Response(
      JSON.stringify({
        answer: 'Ventilate briefly between 14:00 and 16:00.',
        why_it_matters: ['Afternoon solar warming lowers ground-level PM2.5.'],
        source: 'deterministic_fallback',
        medical_disclaimer: 'Environmental guidance only.',
      }),
      { status: 200 },
    );
  }
  return new Response('[]', { status: 200 });
}

describe('VayuMitra App integration', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        resolveMockRoute(String(input), init),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders telemetry badge, switches persona to Community, and toggles inclusive controls', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByText('[SEVERE · 455]')).toBeInTheDocument();
    expect(await screen.findByText(/Family Severe Smog Plan\./i)).toBeInTheDocument();
    expect(screen.queryByText(/Community \/ RWA Action Toolkit/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Community \/ RWA Lead/i }));
    await user.click(screen.getByRole('button', { name: /Generate Clean-Air Plan/i }));

    expect(await screen.findByText(/Community \/ RWA Action Toolkit/i)).toBeInTheDocument();
    expect(screen.getByText(/RWA NOTICE: Wet-sweep lanes daily\./i)).toBeInTheDocument();

    const contrastBtn = screen.getByRole('button', { name: /High Contrast/i });
    await user.click(contrastBtn);
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);

    await user.click(screen.getByRole('button', { name: /Large text size/i }));
    expect(document.documentElement.classList.contains('text-scale-lg')).toBe(true);

    const simBtn = screen.getByRole('button', { name: /Simulate Severe Smog \(AQI 450\+\)/i });
    await user.click(simBtn);
    expect(
      screen.getByRole('button', { name: /Exit Severe Smog Simulation/i }),
    ).toBeInTheDocument();

    const chatInput = await screen.findByLabelText(
      /Ask VayuMitra a smog or clean-air question/i,
      {},
      { timeout: 5000 },
    );
    await user.type(chatInput, 'When should I open windows?');
    await user.click(screen.getByRole('button', { name: /Send question/i }));
    expect(
      await screen.findByText(/Ventilate briefly between 14:00 and 16:00\./i),
    ).toBeInTheDocument();

    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn() });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        lang = '';
        rate = 1;
      },
    );
    await user.click(screen.getByRole('button', { name: /Read Aloud/i }));
    await user.click(screen.getByRole('button', { name: /Listen to Plan/i }));
    await user.click(screen.getByRole('button', { name: /Refresh Live AQI/i }));
    expect(await screen.findByText('[SEVERE · 455]')).toBeInTheDocument();
  });
});
