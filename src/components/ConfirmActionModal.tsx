import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmTone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  confirmTone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isPrimary = confirmTone === 'primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030303]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cuyara-confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#0D0D12] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                isPrimary
                  ? 'border-[#9333EA]/40 bg-[#9333EA]/15 text-[#C084FC]'
                  : 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FB7185]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3
                id="cuyara-confirm-modal-title"
                className="font-display text-base font-bold text-[#F8FAFC]"
              >
                {title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label={cancelLabel}
            className="rounded-lg p-1 text-[#A1A1AA] hover:bg-[#13121A] hover:text-[#F8FAFC] disabled:opacity-45"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.08] pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-[36px] rounded-lg border border-white/[0.08] bg-[#030303] px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-white/[0.14] disabled:opacity-45"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-45 ${
              isPrimary
                ? 'bg-[#9333EA] text-[#F8FAFC] hover:bg-[#A855F7]'
                : 'bg-[#F43F5E] text-white hover:bg-[#E11D48]'
            }`}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
