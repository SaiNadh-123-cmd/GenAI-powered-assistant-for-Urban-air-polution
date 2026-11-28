import { Check, Copy, Megaphone } from 'lucide-react';
import { useState } from 'react';
import type { CommunityActionCard } from '../types';

/** Props for the Community / RWA coordination card. */
export interface CommunityToolkitCardProps {
  card: CommunityActionCard;
}

function CopyNoticeButton({
  copyStatus,
  onCopy,
}: {
  copyStatus: 'idle' | 'copied' | 'failed';
  onCopy: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-white px-3 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100 hc-surface"
    >
      {copyStatus === 'copied' ? (
        <>
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Notice Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {copyStatus === 'failed' ? 'Clipboard Blocked — Select Text' : 'Copy RWA Notice'}
          </span>
        </>
      )}
    </button>
  );
}

/** Display RWA carpool, school recess advisory, and copyable dust-suppression notice. */
export function CommunityToolkitCard({ card }: CommunityToolkitCardProps) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const handleCopyNotice = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(card.dust_suppression_notice);
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2000);
    } catch {
      setCopyStatus('failed');
      window.setTimeout(() => setCopyStatus('idle'), 3000);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-teal-700 bg-teal-50 p-4 hc-surface">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-teal-800" aria-hidden="true" />
          <h3 className="text-base font-bold text-teal-950 hc-muted">
            Community / RWA Action Toolkit
          </h3>
        </div>
        <CopyNoticeButton copyStatus={copyStatus} onCopy={() => void handleCopyNotice()} />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
          <h4 className="font-bold text-slate-900 hc-muted">Neighbourhood Carpool</h4>
          <p className="mt-1 text-xs">{card.carpool_plan}</p>
        </div>
        <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
          <h4 className="font-bold text-slate-900 hc-muted">School Recess Advisory</h4>
          <p className="mt-1 text-xs">{card.school_recess_advisory}</p>
        </div>
        <div className="rounded-xl bg-white p-3 text-sm text-slate-800 hc-surface">
          <h4 className="font-bold text-slate-900 hc-muted">Dust-Suppression Notice</h4>
          <p className="mt-1 text-xs">{card.dust_suppression_notice}</p>
        </div>
      </div>
    </div>
  );
}
