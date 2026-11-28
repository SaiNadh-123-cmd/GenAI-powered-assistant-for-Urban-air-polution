import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ImpactSimulator } from '../components/ImpactSimulator';
import type { ImpactActionCatalogItem, ImpactResponse } from '../types';

const catalog: ImpactActionCatalogItem[] = [
  {
    id: 'wet_mopping_draft_seal',
    title: 'Wet Mopping & Window/Door Draft Sealing',
    category: 'indoor',
    description: 'Damp mop and seal gaps.',
    budget_tier: 'zero_cost',
    formula_summary: '18% indoor PM2.5 cut',
    source_citation: 'CPCB Guidelines',
  },
  {
    id: 'shift_to_metro_bus',
    title: 'Switch Solo Car/2W Commute to Metro or EV Bus',
    category: 'commute',
    description: 'Replace petrol car trips with Metro.',
    budget_tier: 'low_cost',
    formula_summary: '14.2 kg CO2/week avoided',
    source_citation: 'IPCC / MoRTH',
  },
];

const sampleImpact: ImpactResponse = {
  co2_avoided_kg_week: 14.2,
  co2_avoided_kg_month: 61.49,
  baseline_indoor_pm25: 130.0,
  reduced_indoor_pm25: 98.07,
  indoor_pm25_reduction_ug: 31.93,
  indoor_pm25_reduction_pct: 24.6,
  cigarettes_avoided_per_day: 1.45,
  cigarettes_avoided_per_month: 43.5,
  monthly_savings_inr: 2400,
  methodology_notes: ['Berkeley Earth: 22 µg/m³ PM2.5 ≈ 1 cigarette/day'],
  breakdown: [
    {
      action_id: 'shift_to_metro_bus',
      title: 'Switch Solo Car/2W Commute to Metro or EV Bus',
      co2_avoided_kg_week: 14.2,
      pm25_reduction_pct: 8.0,
      monthly_savings_inr: 2400,
      formula_used: '20 km/day × 0.142 kg CO2/km × 5 days',
      source_citation: 'IPCC / India MoRTH',
    },
  ],
};

describe('ImpactSimulator', () => {
  it('toggles actions and opens transparent methodology drawer', async () => {
    const user = userEvent.setup();
    const onToggleAction = vi.fn();

    render(
      <ImpactSimulator
        catalog={catalog}
        selectedActionIds={['shift_to_metro_bus']}
        onToggleAction={onToggleAction}
        commuteDaysPerWeek={5}
        onChangeCommuteDays={vi.fn()}
        householdSize={4}
        onChangeHouseholdSize={vi.fn()}
        impact={sampleImpact}
        isCalculating={false}
      />,
    );

    expect(screen.getByText('14.2 kg/wk')).toBeInTheDocument();
    expect(screen.getByText('1.45/day')).toBeInTheDocument();
    expect(screen.getByText('₹2,400')).toBeInTheDocument();

    const wetMopCheckbox = screen.getByLabelText(/Wet Mopping & Window\/Door Draft Sealing/i);
    await user.click(wetMopCheckbox);
    expect(onToggleAction).toHaveBeenCalledWith('wet_mopping_draft_seal');

    const drawerBtn = screen.getByRole('button', {
      name: /How this is calculated/i,
    });
    expect(drawerBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(drawerBtn);
    expect(drawerBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Berkeley Earth: 22 µg\/m³ PM2\.5/i)).toBeInTheDocument();
  });
});
