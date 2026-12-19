import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Feather, Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { JOURNAL_TYPES, formatShortDate } from '../utils/bookHelpers';
import { extractErrorMessage } from '../services/api';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import ConfirmModal from '../components/ConfirmModal';

export default function JournalPage() {
  const {
    books,
    journalEntries,
    loading,
    globalSearch,
    createJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
  } = useLibrary();

  const [typeFilter, setTypeFilter] = useState('All');
  const [bookFilter, setBookFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState(globalSearch || '');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formBookId, setFormBookId] = useState('');
  const [formType, setFormType] = useState('Note');
  const [formPage, setFormPage] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deletingEntry, setDeletingEntry] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    if (!modalOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) setModalOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, saving]);

  const filteredEntries = useMemo(() => {
    const q = (searchQuery || globalSearch).trim().toLowerCase();
    return journalEntries.filter((entry) => {
      if (typeFilter !== 'All' && entry.type !== typeFilter) return false;
      const entryBookId = typeof entry.bookId === 'object' ? entry.bookId?._id : entry.bookId;
      if (bookFilter !== 'All' && entryBookId !== bookFilter) return false;
      if (q) {
        const title = entry.bookId?.title || '';
        const author = entry.bookId?.author || '';
        if (!`${entry.content} ${entry.type} ${title} ${author}`.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [journalEntries, typeFilter, bookFilter, searchQuery, globalSearch]);

  function openCreateModal() {
    setEditingEntry(null);
    setFormBookId(books[0]?._id || '');
    setFormType('Note');
    setFormPage('');
    setFormContent('');
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(entry) {
    setEditingEntry(entry);
    setFormBookId(typeof entry.bookId === 'object' ? entry.bookId?._id : entry.bookId);
    setFormType(entry.type);
    setFormPage(entry.pageNumber !== null && entry.pageNumber !== undefined ? String(entry.pageNumber) : '');
    setFormContent(entry.content);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!formBookId) {
      setFormError('Please select an associated book.');
      return;
    }
    if (!formContent.trim()) {
      setFormError('Journal content cannot be empty.');
      return;
    }
    const associatedBook = books.find((b) => b._id === formBookId);
    if (formPage !== '') {
      const p = Number(formPage);
      if (!Number.isInteger(p) || p < 0) {
        setFormError('Page number must be 0 or greater.');
        return;
      }
      if (associatedBook && p > associatedBook.totalPages) {
        setFormError(`Page number cannot exceed ${associatedBook.totalPages} pages.`);
        return;
      }
    }

    const payload = {
      bookId: formBookId,
      type: formType,
      content: formContent.trim(),
      pageNumber: formPage === '' ? null : Number(formPage),
    };

    setSaving(true);
    try {
      if (editingEntry) {
        await updateJournalEntry(editingEntry._id, payload);
      } else {
        await createJournalEntry(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Could not save journal entry.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingEntry) return;
    setDeletingBusy(true);
    try {
      await deleteJournalEntry(deletingEntry._id);
      setDeletingEntry(null);
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Marginalia & Reflections</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            Reading Journal
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            Preserve reading notes, critical reviews, and verbatim passages from your volumes.
          </p>
        </div>

        <button type="button" className="btn-gold" onClick={openCreateModal} disabled={!books.length}>
          <Plus size={16} />
          New Entry
        </button>
      </div>

      {/* Filters & Type Tabs */}
      <div className="chamber-card py-3 px-3">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
          <div className="chamber-segmented" role="tablist" aria-label="Filter journal entries by type">
            {['All', ...JOURNAL_TYPES].map((type) => (
              <button
                key={type}
                type="button"
                role="tab"
                aria-selected={typeFilter === type}
                className={`chamber-seg-btn ${typeFilter === type ? 'active' : ''}`}
                onClick={() => setTypeFilter(type)}
              >
                {type === 'All' ? 'All Entries' : `${type}s`}
              </button>
            ))}
          </div>

          <div className="d-flex flex-wrap gap-2 flex-grow-1 justify-content-md-end">
            <div className="position-relative" style={{ minWidth: '220px' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '11px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                aria-label="Search journal entries"
                className="form-control chamber-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Search notes or quotes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter journal by book"
              className="form-select chamber-input"
              style={{ width: 'auto', minWidth: '200px' }}
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
            >
              <option value="All">All Books</option>
              {books.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading && journalEntries.length === 0 ? (
        <LoadingState variant="cards" count={4} label="Loading reading journal" />
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={Feather}
          title="No journal entries found"
          description="Begin recording notes, reviews, or memorable quotes linked to any book in your library."
          actionLabel={books.length ? 'Write First Entry' : undefined}
          onAction={books.length ? openCreateModal : undefined}
        />
      ) : (
        <div className="row g-3">
          {filteredEntries.map((entry) => {
            const bookTitle = entry.bookId?.title || 'Volume';
            const bookAuthor = entry.bookId?.author || '';
            const bookId = entry.bookId?._id || entry.bookId;
            return (
              <div key={entry._id} className="col-md-6">
                <article className="chamber-card chamber-card-interactive h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
                        {entry.type}
                        {entry.pageNumber !== null && entry.pageNumber !== undefined
                          ? ` · p. ${entry.pageNumber}`
                          : ''}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                          {' · '}
                          {formatShortDate(entry.createdAt)}
                        </span>
                      </div>
                      <div className="d-flex gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${entry.type.toLowerCase()} for ${bookTitle}`}
                          className="btn-icon-square"
                          style={{ width: '30px', height: '30px' }}
                          onClick={() => openEditModal(entry)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.type.toLowerCase()} for ${bookTitle}`}
                          className="btn-icon-square"
                          style={{ width: '30px', height: '30px', color: 'var(--status-danger)' }}
                          onClick={() => setDeletingEntry(entry)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <p
                      className={entry.type === 'Quote' ? 'font-display mb-3' : 'mb-3'}
                      style={{
                        fontStyle: entry.type === 'Quote' ? 'italic' : 'normal',
                        fontSize: entry.type === 'Quote' ? '1.12rem' : '0.94rem',
                        lineHeight: 1.65,
                      }}
                    >
                      {entry.type === 'Quote' ? `“${entry.content}”` : entry.content}
                    </p>
                  </div>

                  <div className="pt-2" style={{ borderTop: '1px solid var(--border-hairline)', fontSize: '0.82rem' }}>
                    <Link
                      to={`/books/${bookId}`}
                      className="text-decoration-none fw-semibold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {bookTitle}
                    </Link>
                    {bookAuthor && (
                      <span style={{ color: 'var(--text-secondary)' }}> · {bookAuthor}</span>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Entry Modal */}
      {modalOpen && (
        <div
          className="chamber-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="journal-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="chamber-modal-dialog" style={{ maxWidth: '580px' }}>
            <div className="chamber-modal-header">
              <h2 id="journal-modal-title" className="h5 mb-0 font-display">
                {editingEntry ? 'Edit Journal Entry' : 'New Reading Journal Entry'}
              </h2>
              <button
                type="button"
                aria-label="Close journal modal"
                onClick={() => setModalOpen(false)}
                className="btn-icon-square"
                style={{ width: '34px', height: '34px' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4">
              {formError && (
                <div
                  role="alert"
                  className="mb-3 px-3 py-2 rounded"
                  style={{
                    backgroundColor: 'rgba(201, 106, 99, 0.14)',
                    border: '1px solid var(--status-danger)',
                    fontSize: '0.86rem',
                  }}
                >
                  {formError}
                </div>
              )}

              <div className="row g-3 mb-3">
                <div className="col-12">
                  <label htmlFor="journal-book" className="chamber-label">Associated Book *</label>
                  <select
                    id="journal-book"
                    className="form-select chamber-input"
                    value={formBookId}
                    onChange={(e) => setFormBookId(e.target.value)}
                    required
                  >
                    {books.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.title} — {b.author}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-sm-6">
                  <label htmlFor="journal-type" className="chamber-label">Entry Type *</label>
                  <select
                    id="journal-type"
                    className="form-select chamber-input"
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                  >
                    {JOURNAL_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div className="col-sm-6">
                  <label htmlFor="journal-page" className="chamber-label">Page Number (optional)</label>
                  <input
                    id="journal-page"
                    type="number"
                    min={0}
                    className="form-control chamber-input font-mono-tabular"
                    value={formPage}
                    onChange={(e) => setFormPage(e.target.value)}
                    placeholder="e.g. 42"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label htmlFor="journal-content" className="chamber-label">Content *</label>
                <textarea
                  id="journal-content"
                  rows={5}
                  className="form-control chamber-input"
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Write your note, critical review, or favourite quote..."
                  required
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn-chamber-ghost" onClick={() => setModalOpen(false)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn-gold" disabled={saving}>
                  {saving ? 'Saving...' : editingEntry ? 'Save Changes' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deletingEntry)}
        title="Delete Journal Entry"
        message="Permanently delete this entry from your Reading Journal?"
        confirmLabel="Delete Entry"
        busy={deletingBusy}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingEntry(null)}
      />
    </div>
  );
}
