/** Props for the Direct-Impact Simulator commute & household sliders. */
export interface ImpactControlsProps {
  commuteDaysPerWeek: number;
  onChangeCommuteDays: (days: number) => void;
  householdSize: number;
  onChangeHouseholdSize: (size: number) => void;
}

/** Range controls adjusting deterministic CO2 and INR impact scaling. */
export function ImpactControls({
  commuteDaysPerWeek,
  onChangeCommuteDays,
  householdSize,
  onChangeHouseholdSize,
}: ImpactControlsProps) {
  return (
    <div className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2 hc-surface">
      <div>
        <label
          htmlFor="commute-days-input"
          className="mb-1 block text-xs font-semibold text-slate-800 hc-muted"
        >
          Commute days per week: <strong>{commuteDaysPerWeek}</strong>
        </label>
        <input
          id="commute-days-input"
          type="range"
          min={1}
          max={7}
          value={commuteDaysPerWeek}
          onChange={(e) => onChangeCommuteDays(Number(e.target.value))}
          className="w-full accent-teal-700"
        />
      </div>
      <div>
        <label
          htmlFor="household-size-input"
          className="mb-1 block text-xs font-semibold text-slate-800 hc-muted"
        >
          Household size: <strong>{householdSize} members</strong>
        </label>
        <input
          id="household-size-input"
          type="range"
          min={1}
          max={12}
          value={householdSize}
          onChange={(e) => onChangeHouseholdSize(Number(e.target.value))}
          className="w-full accent-teal-700"
        />
      </div>
    </div>
  );
}
