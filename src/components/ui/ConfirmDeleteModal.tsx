import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import { PANEL_ORIGIN_ID } from '../../types/promptxo';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  itemLabel: string;
  collectionName: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  itemLabel,
  collectionName,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#141728] shadow-2xl shadow-black/60 animate-fade-in">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/15 border border-rose-500/25 text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2 id="confirm-delete-heading" className="text-base font-semibold text-slate-100">
                {title}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Collection: {collectionName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-slate-100 transition-colors disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-slate-300 leading-relaxed">
            This will permanently delete <span className="font-semibold text-white">{itemLabel}</span>{' '}
            from Firestore. Before deleting, the panel re-verifies live ownership on the server:
          </p>
          <div className="rounded-lg border border-white/[0.08] bg-[#090A12] px-3 py-2 font-mono text-xs text-violet-200 break-all">
            adminPanelSource == "{PANEL_ORIGIN_ID}"
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.08] px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-white/10 bg-transparent px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-sm font-medium text-white transition-colors disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {busy ? 'Verifying & Deleting...' : 'Delete Permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}
