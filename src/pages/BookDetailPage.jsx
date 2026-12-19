import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookCheck,
  BookOpen,
  Feather,
  Pencil,
  Trash2,
} from 'lucide-react';
import { bookService, extractErrorMessage } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import {
  BOOK_STATUSES,
  JOURNAL_TYPES,
  calculateProgress,
  formatShortDate,
} from '../utils/bookHelpers';
import BookCover from '../components/BookCover';
import StarRating from '../components/StarRating';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import BookFormModal from '../components/BookFormModal';
import ConfirmModal from '../components/ConfirmModal';

export default function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    recordViewedBook,
    updateBook,
    deleteBook,
    createJournalEntry,
    deleteJournalEntry,
  } = useLibrary();

  const [book, setBook] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [pageInput, setPageInput] = useState('');
  const [progressError, setProgressError] = useState('');
  const [updatingProgress, setUpdatingProgress] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [entryType, setEntryType] = useState('Note');
  const [entryPage, setEntryPage] = useState('');
  const [entryContent, setEntryContent] = useState('');
  const [entryError, setEntryError] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await bookService.getById(id);
      setBook(data.book);
      setEntries(data.journalEntries || []);
      setPageInput(String(data.book.currentPage ?? 0));
      recordViewedBook(data.book._id);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load this volume.'));
    } finally {
      setLoading(false);
    }
  }, [id, recordViewedBook]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleQuickProgressSave(targetPage) {
    setProgressError('');
    if (!Number.isInteger(targetPage) || targetPage < 0) {
      setProgressError('Current page must be 0 or greater.');
      return;
    }
    if (targetPage > book.totalPages) {
      setProgressError(`Current page cannot exceed ${book.totalPages}.`);
      return;
    }
    setUpdatingProgress(true);
    try {
      const updated = await updateBook(book._id, { currentPage: targetPage });
      setBook(updated);
      setPageInput(String(updated.currentPage));
    } catch (err) {
      setProgressError(extractErrorMessage(err, 'Failed to update reading progress.'));
    } finally {
      setUpdatingProgress(false);
    }
  }

  async function handleStatusChange(nextStatus) {
    const updated = await updateBook(book._id, { status: nextStatus });
    setBook(updated);
    setPageInput(String(updated.currentPage));
  }

  async function handleRatingChange(nextRating) {
    const updated = await updateBook(book._id, { rating: nextRating });
    setBook(updated);
  }

  async function handleDeleteConfirm() {
    setDeleting(true);
    try {
      await deleteBook(book._id, book.title);
      navigate('/library');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete book.'), 'error');
      setDeleting(false);
    }
  }

  async function handleAddJournalEntry(e) {
    e.preventDefault();
    setEntryError('');
    if (!entryContent.trim()) {
      setEntryError('Please write your note, review, or quote before saving.');
      return;
    }
    if (entryPage !== '') {
      const num = Number(entryPage);
      if (!Number.isInteger(num) || num < 0 || num > book.totalPages) {
        setEntryError(`Page number must be between 0 and ${book.totalPages}.`);
        return;
      }
    }
    setSavingEntry(true);
    try {
      const created = await createJournalEntry({
        bookId: book._id,
        type: entryType,
        content: entryContent.trim(),
        pageNumber: entryPage === '' ? null : Number(entryPage),
      });
      setEntries((prev) => [created, ...prev]);
      setEntryContent('');
      setEntryPage('');
    } catch (err) {
      setEntryError(extractErrorMessage(err, 'Could not save journal entry.'));
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleDeleteEntry(entryId) {
    await deleteJournalEntry(entryId);
    setEntries((prev) => prev.filter((item) => item._id !== entryId));
  }

  if (loading) {
    return <LoadingState variant="detail" label="Loading volume dossier" />;
  }

  if (error || !book) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Volume Not Found"
        description={error || 'This book could not be located in your archival catalogue.'}
        secondaryAction={
          <Link to="/library" className="btn-gold">
            Return to My Library
          </Link>
        }
      />
    );
  }

  const prog = calculateProgress(book.currentPage, book.totalPages);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <Link to="/library" className="btn-chamber-ghost py-1 px-3">
          <ArrowLeft size={15} />
          Back to Library
        </Link>
        <div className="d-flex flex-wrap gap-2">
          <Link to={`/read/${book._id}`} className="btn-gold">
            <BookOpen size={15} />
            {book.readerSource?.lastPdfPage > 1 || book.currentPage > 0 ? 'Continue Reading' : 'Read Book'}
          </Link>
          <button type="button" className="btn-chamber-ghost" onClick={() => setEditOpen(true)}>
            <Pencil size={15} />
            Edit Volume
          </button>
          <button type="button" className="btn-chamber-danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} />
            Delete
          </button>
        </div>
      </div>

      {/* Main Volume Dossier */}
      <section className="chamber-card">
        <div className="row g-4 align-items-start">
          <div className="col-sm-4 col-md-3">
            <BookCover src={book.coverImage} title={book.title} author={book.author} />
          </div>

          <div className="col-sm-8 col-md-9">
            <div className="chamber-kicker mb-1">
              {book.genre}
              {book.publicationYear ? ` · ${book.publicationYear}` : ''}
              {book.publisher ? ` · ${book.publisher}` : ''}
            </div>

            <h2 className="display-6 font-display mt-1 mb-1" style={{ fontSize: '2.15rem' }}>
              {book.title}
            </h2>
            <div className="mb-3" style={{ fontSize: '1.05rem', color: 'var(--text-secondary)' }}>
              by {book.author}
            </div>

            <div className="d-flex flex-wrap align-items-center gap-4 mb-3">
              <div>
                <div className="chamber-label mb-1">Your Rating</div>
                <StarRating value={book.rating} onChange={handleRatingChange} size={18} showNumeric />
              </div>

              <div>
                <label htmlFor="detail-status" className="chamber-label mb-1">
                  Reading Status
                </label>
                <select
                  id="detail-status"
                  className="form-select chamber-input py-1"
                  style={{ minWidth: '175px' }}
                  value={book.status}
                  onChange={(e) => handleStatusChange(e.target.value)}
                >
                  {BOOK_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {book.description && (
              <p style={{ color: 'var(--text-secondary)', maxWidth: '68ch', lineHeight: 1.7 }}>
                {book.description}
              </p>
            )}

            <hr className="chamber-divider" />

            <div className="row g-3" style={{ fontSize: '0.84rem' }}>
              <div className="col-6 col-md-3">
                <div style={{ color: 'var(--text-muted)' }}>ISBN</div>
                <div className="font-mono-tabular">{book.isbn || '—'}</div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ color: 'var(--text-muted)' }}>Total Pages</div>
                <div className="font-mono-tabular">{book.totalPages}</div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ color: 'var(--text-muted)' }}>Started</div>
                <div className="font-mono-tabular">{formatShortDate(book.startedAt)}</div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ color: 'var(--text-muted)' }}>Completed</div>
                <div className="font-mono-tabular">{formatShortDate(book.completedAt)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Reading Progress Tracker */}
      <section className="chamber-card" aria-label="Reading Progress">
        <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-3">
          <div>
            <h3 className="h4 font-display mb-0">Reading Progress</h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Reaching page {book.totalPages} automatically marks this volume Completed
            </div>
          </div>
          <div className="font-mono-tabular fw-semibold" style={{ fontSize: '1.15rem', color: 'var(--accent-gold)' }}>
            {prog.percentage}% Complete
          </div>
        </div>

        <div className="chamber-progress-track mb-3" style={{ height: '10px' }}>
          <div className="chamber-progress-fill" style={{ width: `${prog.percentage}%` }} />
        </div>

        <div className="row g-3 align-items-end">
          <div className="col-md-4">
            <div className="d-flex gap-4 font-mono-tabular" style={{ fontSize: '0.88rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Current Page</div>
                <strong>{prog.currentPage}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Total Pages</div>
                <strong>{prog.totalPages}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Remaining</div>
                <strong>{prog.remainingPages}</strong>
              </div>
            </div>
          </div>

          <div className="col-md-8">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQuickProgressSave(Number(pageInput));
              }}
              className="d-flex flex-wrap align-items-end gap-2 justify-content-md-end"
            >
              <div>
                <label htmlFor="detail-page-input" className="chamber-label">
                  Log Current Page
                </label>
                <input
                  id="detail-page-input"
                  type="number"
                  min={0}
                  max={book.totalPages}
                  className="form-control chamber-input font-mono-tabular"
                  style={{ width: '130px' }}
                  value={pageInput}
                  onChange={(e) => {
                    setPageInput(e.target.value);
                    setProgressError('');
                  }}
                />
              </div>
              <button type="submit" className="btn-gold" disabled={updatingProgress}>
                {updatingProgress ? 'Saving...' : 'Update Page'}
              </button>
              <button
                type="button"
                className="btn-chamber-ghost"
                disabled={updatingProgress}
                onClick={() => handleQuickProgressSave(Math.min(book.totalPages, prog.currentPage + 15))}
              >
                +15 Pages
              </button>
              {book.status !== 'Completed' && (
                <button
                  type="button"
                  className="btn-chamber-ghost"
                  disabled={updatingProgress}
                  onClick={() => handleQuickProgressSave(book.totalPages)}
                >
                  <BookCheck size={15} />
                  Mark Complete
                </button>
              )}
            </form>
            {progressError && (
              <div className="mt-2 text-md-end" style={{ fontSize: '0.8rem', color: 'var(--status-danger)' }}>
                {progressError}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Book Reading Journal */}
      <section className="chamber-card" aria-label="Volume Journal">
        <div className="d-flex align-items-center gap-2 mb-3">
          <Feather size={17} style={{ color: 'var(--accent-gold)' }} />
          <h3 className="h4 font-display mb-0">Notes, Reviews & Quotes</h3>
        </div>

        <form onSubmit={handleAddJournalEntry} className="chamber-surface-muted p-3 mb-4">
          <div className="row g-2 mb-2">
            <div className="col-sm-4">
              <label htmlFor="detail-entry-type" className="chamber-label">Entry Type</label>
              <select
                id="detail-entry-type"
                className="form-select chamber-input"
                value={entryType}
                onChange={(e) => setEntryType(e.target.value)}
              >
                {JOURNAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="col-sm-4">
              <label htmlFor="detail-entry-page" className="chamber-label">Page Number (optional)</label>
              <input
                id="detail-entry-page"
                type="number"
                min={0}
                max={book.totalPages}
                className="form-control chamber-input font-mono-tabular"
                placeholder={`0 – ${book.totalPages}`}
                value={entryPage}
                onChange={(e) => setEntryPage(e.target.value)}
              />
            </div>
          </div>

          <label htmlFor="detail-entry-content" className="chamber-label">
            Entry Content
          </label>
          <textarea
            id="detail-entry-content"
            rows={3}
            className="form-control chamber-input mb-2"
            placeholder="Record a reflection, critical review, or verbatim passage..."
            value={entryContent}
            onChange={(e) => setEntryContent(e.target.value)}
          />
          {entryError && (
            <div className="mb-2" style={{ fontSize: '0.8rem', color: 'var(--status-danger)' }}>
              {entryError}
            </div>
          )}
          <div className="d-flex justify-content-end">
            <button type="submit" className="btn-gold" disabled={savingEntry}>
              {savingEntry ? 'Saving...' : `Save ${entryType}`}
            </button>
          </div>
        </form>

        {entries.length === 0 ? (
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            No notes, reviews, or quotes recorded for this volume yet.
          </p>
        ) : (
          <div className="d-flex flex-column gap-3">
            {entries.map((entry) => (
              <article
                key={entry._id}
                className="p-3 rounded"
                style={{
                  border: '1px solid var(--border-hairline)',
                  backgroundColor: 'var(--bg-secondary)',
                }}
              >
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
                    {entry.type}
                    {entry.pageNumber !== null && entry.pageNumber !== undefined
                      ? ` · p. ${entry.pageNumber}`
                      : ''}
                    {' · '}
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>
                      {formatShortDate(entry.createdAt)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete journal entry"
                    className="btn-icon-square"
                    style={{ width: '30px', height: '30px', color: 'var(--status-danger)' }}
                    onClick={() => handleDeleteEntry(entry._id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <p
                  className={entry.type === 'Quote' ? 'font-display mb-0' : 'mb-0'}
                  style={{
                    fontStyle: entry.type === 'Quote' ? 'italic' : 'normal',
                    fontSize: entry.type === 'Quote' ? '1.05rem' : '0.92rem',
                  }}
                >
                  {entry.type === 'Quote' ? `“${entry.content}”` : entry.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <BookFormModal
        isOpen={editOpen}
        initialBook={book}
        onClose={() => {
          setEditOpen(false);
          loadDetail();
        }}
      />

      <ConfirmModal
        isOpen={deleteOpen}
        title="Remove Volume"
        message={`Remove "${book.title}" and all associated journal entries from your archive?`}
        confirmLabel="Remove Book"
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
