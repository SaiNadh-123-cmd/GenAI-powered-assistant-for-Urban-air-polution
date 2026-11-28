import { Sparkles, Users } from 'lucide-react';
import type { UserProfile, VulnerableMember } from '../types';
import { PersonaSelector } from './PersonaSelector';
import { ProfileSelectGrid } from './ProfileSelectGrid';
import { VulnerableCheckboxes } from './VulnerableCheckboxes';

/** Props for the household/community context intake form. */
export interface ProfileFormProps {
  profile: UserProfile;
  onChangeProfile: (updated: UserProfile) => void;
  onGeneratePlan: () => void;
  isGenerating: boolean;
}

function HouseholdNotesInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  return (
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
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g., School bus leaves at 07:45 AM; balcony faces main arterial road."
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 hc-input"
      />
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
        <PersonaSelector
          persona={profile.persona}
          onChangePersona={(persona) => onChangeProfile({ ...profile, persona })}
        />
        <VulnerableCheckboxes selected={profile.vulnerable_members} onToggle={toggleVulnerable} />
        <ProfileSelectGrid profile={profile} onChangeProfile={onChangeProfile} />
        <HouseholdNotesInput
          value={profile.household_notes}
          onChange={(household_notes) => onChangeProfile({ ...profile, household_notes })}
        />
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
