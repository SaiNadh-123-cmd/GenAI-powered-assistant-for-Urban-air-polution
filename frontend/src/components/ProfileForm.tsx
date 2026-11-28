import { Building2, Sparkles, Users } from 'lucide-react';
import type {
  BudgetTier,
  CommuteMode,
  HomeType,
  LanguagePreference,
  PersonaType,
  UserProfile,
  VulnerableMember,
} from '../types';
import {
  BUDGET_TIER_OPTIONS,
  COMMUTE_MODE_OPTIONS,
  HOME_TYPE_OPTIONS,
  LANGUAGE_OPTIONS,
  VULNERABLE_OPTIONS,
} from '../utils/constants';

/** Props for the household/community context intake form. */
export interface ProfileFormProps {
  profile: UserProfile;
  onChangeProfile: (updated: UserProfile) => void;
  onGeneratePlan: () => void;
  isGenerating: boolean;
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

/** Collect persona, vulnerable groups, home/commute context, budget tier, and reading level. */
export function ProfileForm({
  profile,
  onChangeProfile,
  onGeneratePlan,
  isGenerating,
}: ProfileFormProps) {
  const toggleVulnerable = (member: VulnerableMember): void => {
    const exists = profile.vulnerable_members.includes(member);
    const next = exists
      ? profile.vulnerable_members.filter((item) => item !== member)
      : [...profile.vulnerable_members, member];
    onChangeProfile({ ...profile, vulnerable_members: next });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onGeneratePlan();
  };

  return (
    <section
      aria-labelledby="profile-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hc-surface"
    >
      <div className="mb-4 flex items-center gap-2">
        <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
        <h2 id="profile-heading" className="text-lg font-semibold text-slate-900 hc-muted">
          2. Household / Community Context
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
            Select Persona Mode
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                {
                  id: 'family' as PersonaType,
                  title: 'Family Household',
                  desc: 'Daily routine, bedroom IAQ & commute swaps',
                  Icon: Users,
                },
                {
                  id: 'community' as PersonaType,
                  title: 'Community / RWA Lead',
                  desc: 'Includes carpool, school recess & dust notices',
                  Icon: Building2,
                },
              ] as const
            ).map(({ id, title, desc, Icon }) => {
              const selected = profile.persona === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeProfile({ ...profile, persona: id })}
                  aria-pressed={selected}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? 'border-teal-700 bg-teal-50 text-slate-950 ring-1 ring-teal-700'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 hc-surface'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      selected ? 'text-teal-800' : 'text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-sm font-semibold">{title}</div>
                    <div className="text-xs text-slate-600 hc-muted">{desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
            Vulnerable Members
          </legend>
          <div className="flex flex-wrap gap-2">
            {VULNERABLE_OPTIONS.map((opt) => {
              const checked = profile.vulnerable_members.includes(opt.value);
              const inputId = `vuln-${opt.value}`;
              return (
                <label
                  key={opt.value}
                  htmlFor={inputId}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                    checked
                      ? 'border-teal-700 bg-teal-50 font-medium text-teal-950'
                      : 'border-slate-300 bg-white text-slate-800 hc-surface'
                  }`}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleVulnerable(opt.value)}
                    className="h-4 w-4 rounded border-slate-400 text-teal-700"
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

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

        <div>
          <label
            htmlFor="household-notes"
            className="mb-1 block text-sm font-medium text-slate-800 hc-muted"
          >
            Optional Context Notes (max 240 chars)
          </label>
          <textarea
            id="household-notes"
            rows={2}
            maxLength={240}
            value={profile.household_notes}
            onChange={(e) => onChangeProfile({ ...profile, household_notes: e.target.value })}
            placeholder="e.g., School bus leaves at 07:45 AM; balcony faces main arterial road."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 hc-input"
          />
        </div>

        <button
          type="submit"
          disabled={isGenerating}
          aria-busy={isGenerating}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>{isGenerating ? 'Building Personalized Plan...' : 'Generate Clean-Air Plan'}</span>
        </button>
      </form>
    </section>
  );
}
