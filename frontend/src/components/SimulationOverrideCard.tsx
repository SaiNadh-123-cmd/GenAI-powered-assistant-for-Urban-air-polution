import { Sliders } from 'lucide-react';
import { SEVERE_SMOG_SIMULATION_NAQI, SIMULATION_PRESETS } from '../utils/constants';

/** Props for the manual severe-smog simulation override control card. */
export interface SimulationOverrideCardProps {
  simulatedNaqi: number | null;
  onChangeSimulatedNaqi: (value: number | null) => void;
}

function SimulationRangeControls({
  simulatedNaqi,
  onChangeSimulatedNaqi,
}: {
  simulatedNaqi: number;
  onChangeSimulatedNaqi: (value: number | null) => void;
}) {
  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor="simulated-naqi-range"
          className="text-xs font-semibold text-slate-800 hc-muted"
        >
          Simulated Indian NAQI: <span className="font-bold">{simulatedNaqi}</span>
        </label>
        <div className="flex gap-1.5">
          {SIMULATION_PRESETS.map((presetValue) => (
            <button
              key={presetValue}
              type="button"
              onClick={() => onChangeSimulatedNaqi(presetValue)}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-800 hover:bg-slate-100 hc-surface"
            >
              {presetValue}
            </button>
          ))}
        </div>
      </div>
      <input
        id="simulated-naqi-range"
        type="range"
        min={30}
        max={600}
        step={5}
        value={simulatedNaqi}
        onChange={(e) => onChangeSimulatedNaqi(Number(e.target.value))}
        className="w-full accent-teal-700"
      />
    </div>
  );
}

/** Allow instant severe winter smog simulation (e.g. NAQI 450+) for scenario testing. */
export function SimulationOverrideCard({
  simulatedNaqi,
  onChangeSimulatedNaqi,
}: SimulationOverrideCardProps) {
  const isSevereActive = simulatedNaqi !== null && simulatedNaqi >= 450;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 hc-surface">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <label
            htmlFor="simulate-aqi-toggle"
            className="text-sm font-semibold text-slate-900 hc-muted"
          >
            Manual Severe Smog Simulation Override
          </label>
        </div>
        <input
          id="simulate-aqi-toggle"
          type="checkbox"
          checked={simulatedNaqi !== null}
          onChange={(e) =>
            onChangeSimulatedNaqi(e.target.checked ? SEVERE_SMOG_SIMULATION_NAQI : null)
          }
          className="h-4 w-4 rounded border-slate-400 text-teal-700"
        />
      </div>

      <p className="mt-1 text-xs text-slate-600 hc-muted">
        Test winter smog emergencies (e.g. Delhi NCR NAQI 450+) without waiting for a live spike.
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onChangeSimulatedNaqi(isSevereActive ? null : SEVERE_SMOG_SIMULATION_NAQI)}
          aria-pressed={isSevereActive}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            isSevereActive
              ? 'border-rose-800 bg-rose-900 text-white'
              : 'border-rose-300 bg-white text-rose-900 hover:bg-rose-50 hc-surface'
          }`}
        >
          {isSevereActive ? 'Exit Severe Smog Simulation' : 'Simulate Severe Smog (AQI 450+)'}
        </button>
      </div>

      {simulatedNaqi !== null && (
        <SimulationRangeControls
          simulatedNaqi={simulatedNaqi}
          onChangeSimulatedNaqi={onChangeSimulatedNaqi}
        />
      )}
    </div>
  );
}
