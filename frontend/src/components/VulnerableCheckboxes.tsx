import type { VulnerableMember } from '../types';
import { VULNERABLE_OPTIONS } from '../utils/constants';

/** Props for the vulnerable household member multi-select checkboxes. */
export interface VulnerableCheckboxesProps {
  selected: VulnerableMember[];
  onToggle: (member: VulnerableMember) => void;
}

/** Render accessible checkboxes for children, elderly, and respiratory sensitivity. */
export function VulnerableCheckboxes({ selected, onToggle }: VulnerableCheckboxesProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-slate-800 hc-muted">
        Vulnerable Members
      </legend>
      <div className="flex flex-wrap gap-2">
        {VULNERABLE_OPTIONS.map((opt) => {
          const checked = selected.includes(opt.value);
          const inputId = `vuln-${opt.value}`;
          return (
            <label
              key={opt.value}
              htmlFor={inputId}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                checked
                  ? 'border-teal-700 bg-teal-50 font-medium text-teal-950 hc-selected'
                  : 'border-slate-300 bg-white text-slate-800 hc-surface'
              }`}
            >
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(opt.value)}
                className="h-4 w-4 rounded border-slate-400 text-teal-700"
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
