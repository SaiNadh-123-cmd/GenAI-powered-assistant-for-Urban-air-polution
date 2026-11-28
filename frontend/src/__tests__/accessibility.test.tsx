import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { App } from '../App';
import { ActionPlanPanel } from '../components/ActionPlanPanel';
import { SmogDashboard } from '../components/SmogDashboard';

describe('WCAG 2.1 AA Automated Accessibility Audit', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/air-quality')) {
          return new Response(
            JSON.stringify({
              location_name: 'New Delhi, Delhi',
              latitude: 28.6139,
              longitude: 77.209,
              timezone: 'Asia/Kolkata',
              is_simulated: false,
              current_naqi: 312,
              current_category: 'Very Poor',
              dominant_pollutant: 'PM2.5',
              us_aqi: 280,
              current_pollutants: {
                pm2_5: 135,
                pm10: 220,
                nitrogen_dioxide: 60,
                ozone: 32,
                carbon_monoxide_ug: 1400,
              },
              safe_window: {
                start_time: '2026-11-28T14:00',
                end_time: '2026-11-28T16:00',
                avg_pm2_5: 85,
                avg_naqi: 183,
                naqi_category: 'Moderate',
                advisory: 'Brief ventilation only.',
              },
              inversion_peak: {
                peak_time: '2026-11-28T07:00',
                peak_pm2_5: 190,
                peak_naqi: 354,
                reason: 'Morning thermal inversion.',
              },
              hourly_forecast: [
                {
                  time: '2026-11-28T07:00',
                  pm2_5: 190,
                  pm10: 250,
                  nitrogen_dioxide: 65,
                  ozone: 28,
                  carbon_monoxide_ug: 1500,
                  us_aqi: 240,
                  naqi: 354,
                  naqi_category: 'Very Poor',
                },
              ],
              cached: false,
            }),
            { status: 200 },
          );
        }
        if (url.includes('/impact/catalog')) {
          return new Response(
            JSON.stringify([
              {
                id: 'wet_mopping_draft_seal',
                title: 'Wet Mopping & Draft Sealing',
                category: 'indoor',
                description: 'Damp mop instead of sweeping.',
                budget_tier: 'zero_cost',
                formula_summary: '18% cut',
                source_citation: 'CPCB',
              },
            ]),
            { status: 200 },
          );
        }
        if (url.includes('/impact')) {
          return new Response(
            JSON.stringify({
              co2_avoided_kg_week: 0,
              co2_avoided_kg_month: 0,
              baseline_indoor_pm25: 87.75,
              reduced_indoor_pm25: 71.96,
              indoor_pm25_reduction_ug: 15.79,
              indoor_pm25_reduction_pct: 18,
              cigarettes_avoided_per_day: 0.72,
              cigarettes_avoided_per_month: 21.6,
              monthly_savings_inr: 0,
              methodology_notes: ['Indoor I/O = 0.65'],
              breakdown: [],
            }),
            { status: 200 },
          );
        }
        if (url.includes('/plan')) {
          return new Response(
            JSON.stringify({
              plan: {
                summary: 'Accessible smog plan ready.',
                daily_routine: [
                  {
                    period: 'Morning',
                    time_window: '06:00–10:00',
                    title: 'Seal Windows',
                    action: 'Stay indoors.',
                    why_it_helps: 'Avoids peak smog.',
                  },
                  {
                    period: 'Afternoon',
                    time_window: '14:00–16:00',
                    title: 'Ventilate',
                    action: 'Open briefly.',
                    why_it_helps: 'Safest slot.',
                  },
                  {
                    period: 'Evening',
                    time_window: '17:30–21:00',
                    title: 'Exhaust On',
                    action: 'Vent cooking.',
                    why_it_helps: 'Cuts indoor smoke.',
                  },
                  {
                    period: 'Night',
                    time_window: '21:00–06:00',
                    title: 'Bedroom Seal',
                    action: 'Close bedroom doors.',
                    why_it_helps: 'Protects sleep air.',
                  },
                ],
                iaq_hacks: [
                  {
                    title: 'Wet Mopping',
                    description: 'Damp mop daily.',
                    estimated_cost_inr: '₹0',
                    budget_tier: 'zero_cost',
                    why_it_works: 'Prevents dust rise.',
                  },
                  {
                    title: 'Draft Stopper',
                    description: 'Rolled towel under door.',
                    estimated_cost_inr: '₹0',
                    budget_tier: 'zero_cost',
                    why_it_works: 'Cuts smog ingress.',
                  },
                ],
                sustainable_alternatives: [
                  {
                    habit_area: 'Commute',
                    current_habit: 'Car',
                    recommended_swap: 'Metro',
                    impact_note: 'Lower CO2.',
                  },
                  {
                    habit_area: 'Home',
                    current_habit: 'Incense',
                    recommended_swap: 'Skip incense',
                    impact_note: 'Cleaner indoor air.',
                  },
                ],
                community_action_card: null,
                recommended_action_ids: ['wet_mopping_draft_seal'],
              },
              source: 'deterministic_fallback',
              model_used: 'vayumitra-deterministic-v1',
              cached: false,
              medical_disclaimer: 'Environmental guidance only.',
              air_quality: {
                location_name: 'New Delhi, Delhi',
                latitude: 28.6139,
                longitude: 77.209,
                timezone: 'Asia/Kolkata',
                is_simulated: false,
                current_naqi: 312,
                current_category: 'Very Poor',
                dominant_pollutant: 'PM2.5',
                us_aqi: 280,
                current_pollutants: {
                  pm2_5: 135,
                  pm10: 220,
                  nitrogen_dioxide: 60,
                  ozone: 32,
                  carbon_monoxide_ug: 1400,
                },
                safe_window: {
                  start_time: '2026-11-28T14:00',
                  end_time: '2026-11-28T16:00',
                  avg_pm2_5: 85,
                  avg_naqi: 183,
                  naqi_category: 'Moderate',
                  advisory: 'Brief ventilation only.',
                },
                inversion_peak: {
                  peak_time: '2026-11-28T07:00',
                  peak_pm2_5: 190,
                  peak_naqi: 354,
                  reason: 'Morning thermal inversion.',
                },
                hourly_forecast: [
                  {
                    time: '2026-11-28T07:00',
                    pm2_5: 190,
                    pm10: 250,
                    nitrogen_dioxide: 65,
                    ozone: 28,
                    carbon_monoxide_ug: 1500,
                    us_aqi: 240,
                    naqi: 354,
                    naqi_category: 'Very Poor',
                  },
                ],
                cached: false,
              },
            }),
            { status: 200 },
          );
        }
        return new Response('[]', { status: 200 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has zero WCAG 2.1 AA axe accessibility violations across full dashboard and expanded drawer', async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);

    expect(await screen.findByText('[VERY POOR · 312]', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(
      await screen.findByText(/Accessible smog plan ready\./i, {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/4\. Quantified Direct-Impact Simulator/i, {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/5\. Grounded Smog Q&A Assistant/i, {}, { timeout: 5000 }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /How this is calculated/i }));
    expect(screen.getByText(/Core Equations/i)).toBeInTheDocument();

    const defaultResults = await axe(container);
    expect(defaultResults).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: /High Contrast/i }));
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
    const hcResults = await axe(container);
    expect(hcResults).toHaveNoViolations();
  });

  it('has zero WCAG 2.1 AA violations in error alert states', async () => {
    const { container } = render(
      <main>
        <SmogDashboard airQuality={null} isLoading={false} error="Upstream timeout" />
        <ActionPlanPanel
          planResponse={null}
          isLoading={false}
          error="Plan service unavailable"
          onReadPlan={vi.fn()}
          speechSupported={false}
        />
      </main>,
    );
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
