import { useEffect, useState } from 'react';
import { X, BookCheck } from 'lucide-react';
import { calculateProgress } from '../utils/bookHelpers';
import { useLibrary } from '../context/LibraryContext';
import { extractErrorMessage } from '../services/api';

export default function ProgressModal({ book, onClose }) {
  const { updateBook } = useLibrary();
  const [pageInput, setPageInput] = useState(String(book?.currentPage ?? 0));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPageInput(String(book?.currentPage ?? 0));
    setError('');
  }, [book]);

  useEffect(() => {
    if (!book) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose, saving]);

  if (!book) return null;

  const parsedPage = pageInput === '' ? 0 : Number(pageInput);
  const progress = calculateProgress(
    Number.isFinite(parsedPage) ? parsedPage : book.currentPage,
    book.totalPages
  );

  async function submitPage(targetPage) {
    setError('');
    if (!Number.isInteger(targetPage) || targetPage < 0) {
      setError('Current page must be a whole number of 0 or greater.');
      return;
    }
    if (targetPage > book.totalPages) {
      setError(`Current page cannot exceed total pages (${book.totalPages}).`);
      return;
    }

    setSaving(true);
    try {
      await updateBook(book._id, { currentPage: targetPage });
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not update reading progress.'));
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitPage(Number(pageInput));
  }

  return (
    <div
      className="chamber-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="progress-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="chamber-modal-dialog" style={{ maxWidth: '480px' }}>
        <div className="chamber-modal-header">
          <div>
            <h2 id="progress-modal-title" className="h5 mb-0 font-display">
              Update Reading Progress
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {book.title}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close progress modal"
            onClick={onClose}
            className="btn-icon-square"
            style={{ width: '34px', height: '34px' }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-4">
          {error && (
            <div
              role="alert"
              className="mb-3 px-3 py-2 rounded"
              style={{
                backgroundColor: 'rgba(204, 114, 107, 0.14)',
                border: '1px solid var(--status-danger)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            >
              {error}
            </div>
          )}

          <div className="mb-3">
            <div className="d-flex justify-content-between align-items-baseline mb-2">
              <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Completion
              </span>
              <span className="font-mono-tabular fw-semibold" style={{ color: 'var(--accent-gold)' }}>
                {progress.percentage}% · {progress.remainingPages} pages left
              </span>
            </div>
            <div className="chamber-progress-track" style={{ height: '9px' }}>
              <div
                className="chamber-progress-fill"
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor="quick-current-page" className="chamber-label">
              Current Page (out of {book.totalPages})
            </label>
            <input
              id="quick-current-page"
              type="number"
              min={0}
              max={book.totalPages}
              className="form-control chamber-input font-mono-tabular"
              value={pageInput}
              onChange={(e) => {
                setPageInput(e.target.value);
                setError('');
              }}
              required
            />
          </div>

          <div className="d-flex flex-wrap gap-2 mb-4">
            <button
              type="button"
              className="btn-chamber-ghost"
              disabled={saving}
              onClick={() => setPageInput(String(Math.min(book.totalPages, (Number(pageInput) || 0) + 10)))}
            >
              +10 pages
            </button>
            <button
              type="button"
              className="btn-chamber-ghost"
              disabled={saving}
              onClick={() => setPageInput(String(Math.min(book.totalPages, (Number(pageInput) || 0) + 25)))}
            >
              +25 pages
            </button>
            <button
              type="button"
              className="btn-chamber-ghost"
              disabled={saving}
              onClick={() => submitPage(book.totalPages)}
            >
              <BookCheck size={15} />
              Mark Finished ({book.totalPages})
            </button>
          </div>

          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn-chamber-ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn-gold" disabled={saving}>
              {saving ? 'Saving...' : 'Save Progress'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
