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

interface ProfileFormProps {
  profile: UserProfile;
  onChangeProfile: (updated: UserProfile) => void;
  onGeneratePlan: () => void;
  isGenerating: boolean;
}

const VULNERABLE_OPTIONS: { value: VulnerableMember; label: string }[] = [
  { value: 'children', label: 'Children' },
  { value: 'elderly', label: 'Elderly (60+)' },
  { value: 'respiratory_sensitivity', label: 'Asthma / Respiratory sensitivity' },
];

export function ProfileForm({
  profile,
  onChangeProfile,
  onGeneratePlan,
  isGenerating,
}: ProfileFormProps) {
  const toggleVulnerable = (member: VulnerableMember) => {
    const exists = profile.vulnerable_members.includes(member);
    const next = exists
      ? profile.vulnerable_members.filter((m) => m !== member)
      : [...profile.vulnerable_members, member];
    onChangeProfile({ ...profile, vulnerable_members: next });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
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
          <div>
            <label
              htmlFor="home-type"
              className="mb-1 block text-sm font-medium text-slate-800 hc-muted"
            >
              Home Type
            </label>
            <select
              id="home-type"
              value={profile.home_type}
              onChange={(e) =>
                onChangeProfile({ ...profile, home_type: e.target.value as HomeType })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hc-input"
            >
              <option value="apartment">Apartment / High-rise</option>
              <option value="independent_house">Independent House</option>
              <option value="hostel_pg">Hostel / PG Room</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="commute-mode"
              className="mb-1 block text-sm font-medium text-slate-800 hc-muted"
            >
              Daily Commute Mode
            </label>
            <select
              id="commute-mode"
              value={profile.commute_mode}
              onChange={(e) =>
                onChangeProfile({ ...profile, commute_mode: e.target.value as CommuteMode })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hc-input"
            >
              <option value="petrol_car">Petrol / Diesel Car</option>
              <option value="two_wheeler">Two-Wheeler</option>
              <option value="metro_bus">Metro / Electric Bus</option>
              <option value="wfh">Work / Study From Home</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="budget-tier"
              className="mb-1 block text-sm font-medium text-slate-800 hc-muted"
            >
              IAQ Budget Tier
            </label>
            <select
              id="budget-tier"
              value={profile.budget_tier}
              onChange={(e) =>
                onChangeProfile({ ...profile, budget_tier: e.target.value as BudgetTier })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hc-input"
            >
              <option value="zero_cost">Zero-Cost (₹0 habits only)</option>
              <option value="low_cost">Low-Cost (&lt;₹2,000 DIY CR Box)</option>
              <option value="purifier_enabled">Purifier-Enabled (HEPA H13)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="language-pref"
              className="mb-1 block text-sm font-medium text-slate-800 hc-muted"
            >
              Language &amp; Reading Level
            </label>
            <select
              id="language-pref"
              value={profile.language}
              onChange={(e) =>
                onChangeProfile({
                  ...profile,
                  language: e.target.value as LanguagePreference,
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 hc-input"
            >
              <option value="standard_english">Standard English</option>
              <option value="simple_plain">Simple Plain Language</option>
              <option value="hinglish">Hinglish / Hindi-English</option>
            </select>
          </div>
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
            onChange={(e) =>
              onChangeProfile({ ...profile, household_notes: e.target.value })
            }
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
