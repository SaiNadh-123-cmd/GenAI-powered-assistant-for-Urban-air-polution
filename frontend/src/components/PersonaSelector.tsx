import { Building2, Users } from 'lucide-react';
import type { PersonaType } from '../types';

/** Props for the Family vs Community persona switcher. */
export interface PersonaSelectorProps {
  persona: PersonaType;
  onChangePersona: (persona: PersonaType) => void;
}

const PERSONA_CARDS = [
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
] as const;

/** Select between Family Household and Community / RWA Lead personas. */
export function PersonaSelector({ persona, onChangePersona }: PersonaSelectorProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
        Select Persona Mode
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {PERSONA_CARDS.map(({ id, title, desc, Icon }) => {
          const selected = persona === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangePersona(id)}
              aria-pressed={selected}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                selected
                  ? 'border-teal-700 bg-teal-50 text-slate-950 ring-1 ring-teal-700 hc-selected'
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
  );
}
