import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onClose,
  busy = false,
}) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, busy]);

  if (!isOpen) return null;

  return (
    <div
      className="chamber-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="chamber-modal-dialog" style={{ maxWidth: '440px' }}>
        <div className="chamber-modal-header">
          <h2 id="confirm-modal-title" className="h5 mb-0 font-display">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close confirmation dialog"
            onClick={onClose}
            className="btn-icon-square"
            style={{ width: '32px', height: '32px' }}
          >
            <X size={15} />
          </button>
        </div>
        <div className="p-4">
          <p className="mb-4" style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {message}
          </p>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn-chamber-ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn-chamber-danger" onClick={onConfirm} disabled={busy}>
              {busy ? 'Removing...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
