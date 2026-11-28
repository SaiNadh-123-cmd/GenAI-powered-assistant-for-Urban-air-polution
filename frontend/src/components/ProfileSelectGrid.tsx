import type { BudgetTier, CommuteMode, HomeType, LanguagePreference, UserProfile } from '../types';
import {
  BUDGET_TIER_OPTIONS,
  COMMUTE_MODE_OPTIONS,
  HOME_TYPE_OPTIONS,
  LANGUAGE_OPTIONS,
} from '../utils/constants';

/** Props for the 4 profile context dropdowns. */
export interface ProfileSelectGridProps {
  profile: UserProfile;
  onChangeProfile: (updated: UserProfile) => void;
}

interface SelectFieldProps<T extends string> {
  id: string;
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

function ProfileSelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-800 hc-muted">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hc-input"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Render home type, commute mode, budget tier, and reading-level selects. */
export function ProfileSelectGrid({ profile, onChangeProfile }: ProfileSelectGridProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ProfileSelectField<HomeType>
        id="home-type"
        label="Home Type"
        value={profile.home_type}
        options={HOME_TYPE_OPTIONS}
        onChange={(home_type) => onChangeProfile({ ...profile, home_type })}
      />
      <ProfileSelectField<CommuteMode>
        id="commute-mode"
        label="Daily Commute Mode"
        value={profile.commute_mode}
        options={COMMUTE_MODE_OPTIONS}
        onChange={(commute_mode) => onChangeProfile({ ...profile, commute_mode })}
      />
      <ProfileSelectField<BudgetTier>
        id="budget-tier"
        label="IAQ Budget Tier"
        value={profile.budget_tier}
        options={BUDGET_TIER_OPTIONS}
        onChange={(budget_tier) => onChangeProfile({ ...profile, budget_tier })}
      />
      <ProfileSelectField<LanguagePreference>
        id="language-pref"
        label="Language & Reading Level"
        value={profile.language}
        options={LANGUAGE_OPTIONS}
        onChange={(language) => onChangeProfile({ ...profile, language })}
      />
    </div>
  );
}
