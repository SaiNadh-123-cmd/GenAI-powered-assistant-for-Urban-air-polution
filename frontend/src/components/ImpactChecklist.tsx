import type { ImpactActionCatalogItem } from '../types';

/** Props for the toggleable clean-air actions checklist. */
export interface ImpactChecklistProps {
  catalog: ImpactActionCatalogItem[];
  selectedActionIds: string[];
  onToggleAction: (id: string) => void;
}

/** Accessible checkbox grid allowing users to toggle verified clean-air actions. */
export function ImpactChecklist({
  catalog,
  selectedActionIds,
  onToggleAction,
}: ImpactChecklistProps) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-semibold text-slate-900 hc-muted">
        Toggle Recommended Clean-Air Actions
      </legend>
      <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
        {catalog.map((actionItem) => {
          const checked = selectedActionIds.includes(actionItem.id);
          const checkboxId = `impact-action-${actionItem.id}`;
          return (
            <div
              key={actionItem.id}
              className={`flex items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                checked
                  ? 'border-teal-700 bg-teal-50 hc-selected'
                  : 'border-slate-200 bg-white hover:bg-slate-50 hc-surface'
              }`}
            >
              <input
                id={checkboxId}
                type="checkbox"
                checked={checked}
                onChange={() => onToggleAction(actionItem.id)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-teal-700"
              />
              <label htmlFor={checkboxId} className="min-w-0 cursor-pointer">
                <span className="block text-sm font-semibold text-slate-900 hc-muted">
                  {actionItem.title}
                </span>
                <span className="mt-0.5 block text-xs text-slate-600 hc-muted">
                  {actionItem.description}
                </span>
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
