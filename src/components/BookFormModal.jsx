import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BOOK_STATUSES, GENRE_OPTIONS, toDateInputValue } from '../utils/bookHelpers';
import { useLibrary } from '../context/LibraryContext';
import { extractErrorMessage } from '../services/api';
import StarRating from './StarRating';
import BookCover from './BookCover';

const EMPTY_FORM = {
  title: '',
  author: '',
  description: '',
  isbn: '',
  genre: 'Literary Fiction',
  publisher: '',
  publicationYear: '',
  totalPages: '',
  currentPage: '0',
  coverImage: '',
  rating: 0,
  status: 'Want to Read',
  startedAt: '',
  completedAt: '',
};

function toFormState(book) {
  return {
    title: book.title || '',
    author: book.author || '',
    description: book.description || '',
    isbn: book.isbn || '',
    genre: book.genre || 'Literary Fiction',
    publisher: book.publisher || '',
    publicationYear: book.publicationYear ? String(book.publicationYear) : '',
    totalPages: book.totalPages ? String(book.totalPages) : '',
    currentPage: String(book.currentPage ?? 0),
    coverImage: book.coverImage || '',
    rating: Number(book.rating || 0),
    status: book.status || 'Want to Read',
    startedAt: toDateInputValue(book.startedAt),
    completedAt: toDateInputValue(book.completedAt),
  };
}

export default function BookFormModal({
  isOpen,
  onClose,
  initialBook = null,
  prefillBook = null,
  prefillNotice = '',
}) {
  const { createBook, updateBook } = useLibrary();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setSubmitError('');

    if (initialBook) {
      setForm(toFormState(initialBook));
    } else if (prefillBook) {
      setForm(toFormState(prefillBook));
    } else {
      setForm(EMPTY_FORM);
    }

    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, initialBook, prefillBook, onClose, saving]);

  if (!isOpen) return null;

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function validateForm() {
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Title is required.';
    if (!form.author.trim()) nextErrors.author = 'Author is required.';
    if (!form.genre.trim()) nextErrors.genre = 'Genre is required.';

    const total = Number(form.totalPages);
    if (!form.totalPages || !Number.isInteger(total) || total < 1) {
      nextErrors.totalPages = 'Total pages must be a whole number of at least 1.';
    }

    const curr = form.currentPage === '' ? 0 : Number(form.currentPage);
    if (!Number.isInteger(curr) || curr < 0) {
      nextErrors.currentPage = 'Current page cannot be negative.';
    } else if (Number.isInteger(total) && total > 0 && curr > total) {
      nextErrors.currentPage = `Current page cannot exceed ${total}.`;
    }

    if (form.publicationYear !== '') {
      const yr = Number(form.publicationYear);
      if (!Number.isInteger(yr) || yr < 1000 || yr > 2100) {
        nextErrors.publicationYear = 'Enter a valid year between 1000 and 2100.';
      }
    }

    if (form.coverImage.trim()) {
      const val = form.coverImage.trim();
      const validRelative = val.startsWith('/') && !val.startsWith('//');
      let validHttp = false;
      try {
        const parsed = new URL(val);
        validHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        validHttp = false;
      }
      if (!validRelative && !validHttp) {
        nextErrors.coverImage = 'Cover URL must start with http://, https://, or /.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    if (!validateForm()) return;

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      description: form.description.trim(),
      isbn: form.isbn.trim(),
      genre: form.genre.trim(),
      publisher: form.publisher.trim(),
      publicationYear: form.publicationYear === '' ? null : Number(form.publicationYear),
      totalPages: Number(form.totalPages),
      currentPage: form.currentPage === '' ? 0 : Number(form.currentPage),
      coverImage: form.coverImage.trim(),
      rating: Number(form.rating || 0),
      status: form.status,
      startedAt: form.startedAt || null,
      completedAt: form.completedAt || null,
    };

    setSaving(true);
    try {
      if (initialBook?._id) {
        await updateBook(initialBook._id, payload);
      } else {
        await createBook(payload);
      }
      onClose();
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Unable to save book.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="chamber-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="chamber-modal-dialog" style={{ maxWidth: '760px' }}>
        <div className="chamber-modal-header">
          <div>
            <h2 id="book-form-title" className="h5 mb-0 font-display">
              {initialBook ? 'Edit Volume' : prefillBook ? 'Add Online Volume' : 'Catalog New Volume'}
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {initialBook ? 'Update bibliographic details and reading state' : 'Add a book to The Ink Chamber'}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close book modal"
            onClick={onClose}
            className="btn-icon-square"
            style={{ width: '34px', height: '34px' }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ overflowY: 'auto', padding: '1.5rem' }}>
          {prefillNotice && (
            <div
              className="mb-3 px-3 py-2 rounded"
              style={{
                backgroundColor: 'var(--accent-gold-subtle)',
                border: '1px solid var(--accent-gold-border)',
                fontSize: '0.84rem',
                color: 'var(--text-primary)',
              }}
            >
              {prefillNotice}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mb-3 px-3 py-2 rounded"
              style={{
                backgroundColor: 'rgba(204, 114, 107, 0.14)',
                border: '1px solid var(--status-danger)',
                fontSize: '0.86rem',
              }}
            >
              {submitError}
            </div>
          )}

          <div className="chamber-form-section-title">Bibliographic Details</div>
          <div className="row g-3 mb-4">
            <div className="col-md-7">
              <label htmlFor="book-title" className="chamber-label">
                Title *
              </label>
              <input
                id="book-title"
                type="text"
                className="form-control chamber-input"
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder="e.g. The Secret History"
              />
              {errors.title && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.title}
                </div>
              )}
            </div>

            <div className="col-md-5">
              <label htmlFor="book-author" className="chamber-label">
                Author *
              </label>
              <input
                id="book-author"
                type="text"
                className="form-control chamber-input"
                value={form.author}
                onChange={(e) => setField('author', e.target.value)}
                placeholder="e.g. Donna Tartt"
              />
              {errors.author && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.author}
                </div>
              )}
            </div>

            <div className="col-md-4">
              <label htmlFor="book-genre" className="chamber-label">
                Genre *
              </label>
              <select
                id="book-genre"
                className="form-select chamber-input"
                value={form.genre}
                onChange={(e) => setField('genre', e.target.value)}
              >
                {GENRE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
                {!GENRE_OPTIONS.includes(form.genre) && form.genre && (
                  <option value={form.genre}>{form.genre}</option>
                )}
              </select>
              {errors.genre && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.genre}
                </div>
              )}
            </div>

            <div className="col-md-3">
              <label htmlFor="book-publisher" className="chamber-label">
                Publisher
              </label>
              <input
                id="book-publisher"
                type="text"
                className="form-control chamber-input"
                value={form.publisher}
                onChange={(e) => setField('publisher', e.target.value)}
                placeholder="e.g. Alfred A. Knopf"
              />
            </div>

            <div className="col-5 col-md-2">
              <label htmlFor="book-year" className="chamber-label">
                Year
              </label>
              <input
                id="book-year"
                type="number"
                min={1000}
                max={2100}
                className="form-control chamber-input font-mono-tabular"
                value={form.publicationYear}
                onChange={(e) => setField('publicationYear', e.target.value)}
                placeholder="1992"
              />
              {errors.publicationYear && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.publicationYear}
                </div>
              )}
            </div>

            <div className="col-7 col-md-3">
              <label htmlFor="book-isbn" className="chamber-label">
                ISBN
              </label>
              <input
                id="book-isbn"
                type="text"
                className="form-control chamber-input font-mono-tabular"
                value={form.isbn}
                onChange={(e) => setField('isbn', e.target.value)}
                placeholder="978..."
              />
            </div>
          </div>

          <div className="chamber-form-section-title">Reading Progress & Dates</div>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <label htmlFor="book-status" className="chamber-label">
                Reading Status
              </label>
              <select
                id="book-status"
                className="form-select chamber-input"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
              >
                {BOOK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-6 col-md-4">
              <label htmlFor="book-total-pages" className="chamber-label">
                Total Pages *
              </label>
              <input
                id="book-total-pages"
                type="number"
                min={1}
                className="form-control chamber-input font-mono-tabular"
                value={form.totalPages}
                onChange={(e) => setField('totalPages', e.target.value)}
                placeholder="320"
              />
              {errors.totalPages && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.totalPages}
                </div>
              )}
            </div>

            <div className="col-6 col-md-4">
              <label htmlFor="book-current-page" className="chamber-label">
                Current Page
              </label>
              <input
                id="book-current-page"
                type="number"
                min={0}
                className="form-control chamber-input font-mono-tabular"
                value={form.currentPage}
                onChange={(e) => setField('currentPage', e.target.value)}
                placeholder="0"
              />
              {errors.currentPage && (
                <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                  {errors.currentPage}
                </div>
              )}
            </div>

            <div className="col-md-4">
              <span className="chamber-label">Rating</span>
              <div className="d-flex align-items-center" style={{ minHeight: '38px' }}>
                <StarRating
                  value={form.rating}
                  onChange={(val) => setField('rating', val)}
                  size={18}
                  showNumeric
                />
              </div>
            </div>

            <div className="col-6 col-md-4">
              <label htmlFor="book-started" className="chamber-label">
                Started Date
              </label>
              <input
                id="book-started"
                type="date"
                className="form-control chamber-input font-mono-tabular"
                value={form.startedAt}
                onChange={(e) => setField('startedAt', e.target.value)}
              />
            </div>

            <div className="col-6 col-md-4">
              <label htmlFor="book-completed" className="chamber-label">
                Completed Date
              </label>
              <input
                id="book-completed"
                type="date"
                className="form-control chamber-input font-mono-tabular"
                value={form.completedAt}
                onChange={(e) => setField('completedAt', e.target.value)}
              />
            </div>
          </div>

          <div className="chamber-form-section-title">Edition & Synopsis</div>
          <div className="row g-3">
            <div className="col-12">
              <div className="d-flex gap-3 align-items-start">
                {form.coverImage.trim() && (
                  <div style={{ width: '58px', flexShrink: 0 }}>
                    <BookCover src={form.coverImage} title={form.title || 'Preview'} compact />
                  </div>
                )}
                <div className="flex-grow-1 min-w-0">
                  <label htmlFor="book-cover-url" className="chamber-label">
                    Cover Image URL (optional — leave blank for embossed cloth cover)
                  </label>
                  <input
                    id="book-cover-url"
                    type="url"
                    className="form-control chamber-input"
                    value={form.coverImage}
                    onChange={(e) => setField('coverImage', e.target.value)}
                    placeholder="https://..."
                  />
                  {errors.coverImage && (
                    <div className="mt-1" style={{ fontSize: '0.78rem', color: 'var(--status-danger)' }}>
                      {errors.coverImage}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12">
              <label htmlFor="book-description" className="chamber-label">
                Synopsis & Edition Notes
              </label>
              <textarea
                id="book-description"
                rows={3}
                className="form-control chamber-input"
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="A brief synopsis or archival note about this edition..."
              />
            </div>
          </div>

          <div
            className="d-flex justify-content-end gap-2 mt-4 pt-3"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            <button type="button" className="btn-chamber-ghost" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn-gold" disabled={saving}>
              {saving ? 'Saving...' : initialBook ? 'Save Changes' : 'Add to Library'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
