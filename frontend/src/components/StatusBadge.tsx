import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { NAQICategory } from '../types';
import { NAQI_STYLE_MAP } from '../utils/naqi';

/** Props for the multi-modal colorblind-safe NAQI status badge. */
export interface StatusBadgeProps {
  category: NAQICategory;
  naqi: number;
}

function CategoryIcon({ category }: { category: NAQICategory }) {
  switch (category) {
    case 'Good':
      return <ShieldCheck className="h-5 w-5" aria-hidden="true" />;
    case 'Satisfactory':
      return <CheckCircle2 className="h-5 w-5" aria-hidden="true" />;
    case 'Moderate':
      return <Info className="h-5 w-5" aria-hidden="true" />;
    case 'Poor':
      return <AlertTriangle className="h-5 w-5" aria-hidden="true" />;
    case 'Very Poor':
      return <AlertOctagon className="h-5 w-5" aria-hidden="true" />;
    case 'Severe':
      return <ShieldAlert className="h-5 w-5" aria-hidden="true" />;
  }
}

/** Render colorblind-safe NAQI badge pairing color, icon, score, and category label. */
export function StatusBadge({ category, naqi }: StatusBadgeProps) {
  const style = NAQI_STYLE_MAP[category];
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold shadow-sm ${style.badgeClasses}`}
      aria-label={`Indian National Air Quality Index ${naqi}, category ${category}`}
    >
      <CategoryIcon category={category} />
      <span>
        [{style.shortCode} · {naqi}]
      </span>
    </div>
  );
}
