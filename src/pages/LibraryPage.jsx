import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Globe,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useDebounce } from '../hooks/useDebounce';
import { BOOK_STATUSES, calculateProgress, getStatusAccent } from '../utils/bookHelpers';
import BookCard from '../components/BookCard';
import BookCover from '../components/BookCover';
import StarRating from '../components/StarRating';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import BookFormModal from '../components/BookFormModal';
import ProgressModal from '../components/ProgressModal';
import ConfirmModal from '../components/ConfirmModal';

const PAGE_SIZE = 9;
const VIEW_STORAGE_KEY = 'ink_chamber_library_view';

export default function LibraryPage({ fixedStatus = null, pageTitle = 'My Library', pageSubtitle }) {
  const { books, journalEntries, loading, globalSearch, updateBook, deleteBook } = useLibrary();

  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [localSearch, setLocalSearch] = useState(globalSearch || '');
  const [statusFilter, setStatusFilter] = useState(fixedStatus || 'All');
  const [genreFilter, setGenreFilter] = useState('All');
  const [minRating, setMinRating] = useState('0');
  const [lengthFilter, setLengthFilter] = useState('All');
  const [progressFilter, setProgressFilter] = useState('All');
  const [yearFrom, setYearFrom] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [progressBook, setProgressBook] = useState(null);
  const [deletingBook, setDeletingBook] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {
      // ignore storage failure
    }
  }, [viewMode]);

  useEffect(() => {
    setStatusFilter(fixedStatus || 'All');
    setPage(1);
  }, [fixedStatus]);

  useEffect(() => {
    setLocalSearch(globalSearch);
    setPage(1);
  }, [globalSearch]);

  const debouncedSearch = useDebounce(localSearch, 180);

  const availableGenres = useMemo(() => {
    const set = new Set(books.map((b) => b.genre).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [books]);

  const journalTextByBook = useMemo(() => {
    const map = new Map();
    for (const entry of journalEntries) {
      const id = typeof entry.bookId === 'object' ? entry.bookId?._id : entry.bookId;
      if (!id) continue;
      map.set(id, `${map.get(id) || ''} ${entry.content || ''}`);
    }
    return map;
  }, [journalEntries]);

  const filteredBooks = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const minR = Number(minRating) || 0;
    const minYear = yearFrom !== '' ? Number(yearFrom) : null;

    const list = books.filter((b) => {
      if (q) {
        const journalNotes = journalTextByBook.get(b._id) || '';
        const hay = `${b.title} ${b.author} ${b.genre} ${b.isbn || ''} ${b.publisher || ''} ${b.description || ''} ${journalNotes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const targetStatus = fixedStatus || statusFilter;
      if (targetStatus && targetStatus !== 'All' && b.status !== targetStatus) {
        return false;
      }
      if (genreFilter !== 'All' && b.genre !== genreFilter) {
        return false;
      }
      if (minR > 0 && Number(b.rating || 0) < minR) {
        return false;
      }
      if (lengthFilter === 'short' && Number(b.totalPages || 0) > 250) {
        return false;
      }
      if (lengthFilter === 'medium' && (Number(b.totalPages || 0) <= 250 || Number(b.totalPages || 0) > 450)) {
        return false;
      }
      if (lengthFilter === 'long' && Number(b.totalPages || 0) <= 450) {
        return false;
      }
      if (progressFilter !== 'All') {
        const pct = calculateProgress(b.currentPage, b.totalPages).percentage;
        if (progressFilter === 'unstarted' && pct > 0) return false;
        if (progressFilter === 'in-progress' && (pct <= 0 || pct >= 100)) return false;
        if (progressFilter === 'completed' && pct < 100) return false;
      }
      if (Number.isFinite(minYear) && (!b.publicationYear || Number(b.publicationYear) < minYear)) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.createdAt) - new Date(b.createdAt);
        case 'title':
          return (a.title || '').localeCompare(b.title || '');
        case 'author':
          return (a.author || '').localeCompare(b.author || '');
        case 'rating':
          return Number(b.rating || 0) - Number(a.rating || 0);
        case 'pages-desc':
          return Number(b.totalPages || 0) - Number(a.totalPages || 0);
        case 'pages-asc':
          return Number(a.totalPages || 0) - Number(b.totalPages || 0);
        case 'year-desc':
          return Number(b.publicationYear || 0) - Number(a.publicationYear || 0);
        case 'progress': {
          const pa = calculateProgress(a.currentPage, a.totalPages).percentage;
          const pb = calculateProgress(b.currentPage, b.totalPages).percentage;
          return pb - pa;
        }
        case 'newest':
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });
    return sorted;
  }, [
    books,
    journalTextByBook,
    debouncedSearch,
    fixedStatus,
    statusFilter,
    genreFilter,
    minRating,
    lengthFilter,
    progressFilter,
    yearFrom,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedBooks = filteredBooks.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  async function handleQuickTenPages(book) {
    if (quickBusyId) return;
    const nextPage = Math.min(book.totalPages, (Number(book.currentPage) || 0) + 10);
    setQuickBusyId(book._id);
    try {
      await updateBook(book._id, { currentPage: nextPage });
    } finally {
      setQuickBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingBook) return;
    setDeletingBusy(true);
    try {
      await deleteBook(deletingBook._id, deletingBook.title);
      setDeletingBook(null);
    } finally {
      setDeletingBusy(false);
    }
  }

  const hasActiveFilters =
    localSearch.trim() !== '' ||
    (!fixedStatus && statusFilter !== 'All') ||
    genreFilter !== 'All' ||
    minRating !== '0' ||
    lengthFilter !== 'All' ||
    progressFilter !== 'All' ||
    yearFrom !== '';

  function resetFilters() {
    setLocalSearch('');
    if (!fixedStatus) setStatusFilter('All');
    setGenreFilter('All');
    setMinRating('0');
    setLengthFilter('All');
    setProgressFilter('All');
    setYearFrom('');
    setPage(1);
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Archival Catalogue</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            {pageTitle}
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            {pageSubtitle || `${filteredBooks.length} volume${filteredBooks.length === 1 ? '' : 's'} matching your collection filters`}
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="chamber-segmented" role="group" aria-label="Library view mode">
            <button
              type="button"
              className={`chamber-seg-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={14} />
              Grid
            </button>
            <button
              type="button"
              className={`chamber-seg-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={14} />
              List
            </button>
          </div>

          <Link to="/explore" className="btn-chamber-ghost">
            <Globe size={15} style={{ color: 'var(--accent-gold)' }} />
            Explore Online
          </Link>

          <button
            type="button"
            className="btn-gold"
            onClick={() => {
              setEditingBook(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} />
            Add Book
          </button>
        </div>
      </div>

      {/* Search, Filter, Sort Toolbar */}
      <div className="chamber-card py-3 px-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <label htmlFor="library-search" className="chamber-label">
              Search Collection
            </label>
            <div className="position-relative">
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
                id="library-search"
                type="search"
                className="form-control chamber-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Title, author, ISBN..."
                value={localSearch}
                onChange={(e) => {
                  setLocalSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {!fixedStatus && (
            <div className="col-6 col-md-2">
              <label htmlFor="library-status-filter" className="chamber-label">
                Status
              </label>
              <select
                id="library-status-filter"
                className="form-select chamber-input"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">All Statuses</option>
                {BOOK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="col-6 col-md-2">
            <label htmlFor="library-genre-filter" className="chamber-label">
              Genre
            </label>
            <select
              id="library-genre-filter"
              className="form-select chamber-input"
              value={genreFilter}
              onChange={(e) => {
                setGenreFilter(e.target.value);
                setPage(1);
              }}
            >
              {availableGenres.map((g) => (
                <option key={g} value={g}>
                  {g === 'All' ? 'All Genres' : g}
                </option>
              ))}
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="library-rating-filter" className="chamber-label">
              Min Rating
            </label>
            <select
              id="library-rating-filter"
              className="form-select chamber-input"
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setPage(1);
              }}
            >
              <option value="0">Any Rating</option>
              <option value="3">3+ Stars</option>
              <option value="4">4+ Stars</option>
              <option value="4.5">4.5+ Stars</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <label htmlFor="library-sort" className="chamber-label">
              Sort By
            </label>
            <select
              id="library-sort"
              className="form-select chamber-input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Recently Added</option>
              <option value="oldest">Oldest Added</option>
              <option value="title">Title (A–Z)</option>
              <option value="author">Author (A–Z)</option>
              <option value="rating">Highest Rated</option>
              <option value="progress">Reading Progress</option>
              <option value="pages-desc">Longest First</option>
              <option value="pages-asc">Shortest First</option>
              <option value="year-desc">Publication Year</option>
            </select>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-2" style={{ borderTop: '1px solid var(--border-hairline)' }}>
          <button
            type="button"
            className="btn-chamber-ghost py-1 px-2"
            style={{ fontSize: '0.79rem' }}
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <SlidersHorizontal size={13} />
            {showAdvanced ? 'Hide Advanced Filters' : 'Advanced Filters'}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn-chamber-ghost py-1 px-2"
              style={{ fontSize: '0.79rem', color: 'var(--accent-gold)' }}
              onClick={resetFilters}
            >
              <RotateCcw size={13} />
              Reset All Filters
            </button>
          )}
        </div>

        {showAdvanced && (
          <div className="row g-2 mt-2">
            <div className="col-sm-4">
              <label htmlFor="library-length-filter" className="chamber-label">Volume Length</label>
              <select
                id="library-length-filter"
                className="form-select chamber-input"
                value={lengthFilter}
                onChange={(e) => {
                  setLengthFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">Any Page Count</option>
                <option value="short">Short (≤ 250 pages)</option>
                <option value="medium">Medium (251–450 pages)</option>
                <option value="long">Long (450+ pages)</option>
              </select>
            </div>
            <div className="col-sm-4">
              <label htmlFor="library-progress-filter" className="chamber-label">Progress State</label>
              <select
                id="library-progress-filter"
                className="form-select chamber-input"
                value={progressFilter}
                onChange={(e) => {
                  setProgressFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="All">Any Progress</option>
                <option value="unstarted">Not Started (0%)</option>
                <option value="in-progress">In Progress (1–99%)</option>
                <option value="completed">Finished (100%)</option>
              </select>
            </div>
            <div className="col-sm-4">
              <label htmlFor="library-year-from" className="chamber-label">Published Since Year</label>
              <input
                id="library-year-from"
                type="number"
                min={1000}
                max={2100}
                placeholder="e.g. 1980"
                className="form-control chamber-input font-mono-tabular"
                value={yearFrom}
                onChange={(e) => {
                  setYearFrom(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState variant="cards" count={6} label="Loading library volumes" />
      ) : paginatedBooks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={hasActiveFilters ? 'No volumes match these criteria' : 'This shelf is currently empty'}
          description={
            hasActiveFilters
              ? 'Try clearing or broadening your active search and filter criteria, or catalog a new volume.'
              : 'Begin building your literary archive by cataloging your first volume.'
          }
          actionLabel="Catalog Book"
          onAction={() => {
            setEditingBook(null);
            setFormOpen(true);
          }}
          secondaryAction={
            hasActiveFilters ? (
              <button type="button" className="btn-chamber-ghost" onClick={resetFilters}>
                <RotateCcw size={15} />
                Clear Filters
              </button>
            ) : null
          }
        />
      ) : (
        <>
          {viewMode === 'grid' ? (
            <div className="row g-3">
              {paginatedBooks.map((book) => (
                <div key={book._id} className="col-md-6 col-xl-4">
                  <BookCard
                    book={book}
                    onEdit={(b) => {
                      setEditingBook(b);
                      setFormOpen(true);
                    }}
                    onDelete={(b) => setDeletingBook(b)}
                    onProgress={(b) => setProgressBook(b)}
                    onQuickProgress={handleQuickTenPages}
                    quickBusy={quickBusyId === book._id}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="chamber-card p-0 overflow-hidden">
              <div className="table-responsive">
                <table className="chamber-table">
                  <thead>
                    <tr>
                      <th>Volume</th>
                      <th>Genre</th>
                      <th>Status</th>
                      <th>Rating</th>
                      <th>Progress</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBooks.map((book) => {
                      const prog = book.progress || calculateProgress(book.currentPage, book.totalPages);
                      return (
                        <tr key={book._id}>
                          <td>
                            <div className="d-flex align-items-center gap-3">
                              <Link to={`/books/${book._id}`} className="text-decoration-none" style={{ width: '40px', flexShrink: 0 }}>
                                <BookCover src={book.coverImage} title={book.title} compact />
                              </Link>
                              <div className="min-w-0">
                                <Link
                                  to={`/books/${book._id}`}
                                  className="fw-semibold text-decoration-none font-display d-block text-truncate"
                                  style={{ color: 'var(--text-primary)', maxWidth: '240px' }}
                                >
                                  {book.title}
                                </Link>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                                  {book.author}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td style={{ color: 'var(--text-secondary)' }}>{book.genre}</td>
                          <td style={{ color: getStatusAccent(book.status), fontWeight: 600 }}>{book.status}</td>
                          <td>
                            <StarRating value={book.rating} readOnly size={13} />
                          </td>
                          <td style={{ minWidth: '150px' }}>
                            <div className="d-flex justify-content-between font-mono-tabular mb-1" style={{ fontSize: '0.76rem' }}>
                              <span>{prog.currentPage}/{prog.totalPages}</span>
                              <span style={{ color: 'var(--accent-gold)' }}>{prog.percentage}%</span>
                            </div>
                            <div className="chamber-progress-track">
                              <div className="chamber-progress-fill" style={{ width: `${prog.percentage}%` }} />
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div className="d-inline-flex align-items-center gap-1">
                              {prog.percentage < 100 && (
                                <button
                                  type="button"
                                  className="btn-chamber-ghost py-1 px-2 font-mono-tabular"
                                  style={{ fontSize: '0.75rem' }}
                                  disabled={quickBusyId === book._id}
                                  onClick={() => handleQuickTenPages(book)}
                                  aria-label={`Add 10 pages to ${book.title}`}
                                >
                                  +10p
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn-icon-square"
                                style={{ width: '32px', height: '32px' }}
                                onClick={() => setProgressBook(book)}
                                aria-label={`Update progress for ${book.title}`}
                                title="Update progress"
                              >
                                <TrendingUp size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-square"
                                style={{ width: '32px', height: '32px' }}
                                onClick={() => {
                                  setEditingBook(book);
                                  setFormOpen(true);
                                }}
                                aria-label={`Edit ${book.title}`}
                                title="Edit book"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-square"
                                style={{ width: '32px', height: '32px', color: 'var(--status-danger)' }}
                                onClick={() => setDeletingBook(book)}
                                aria-label={`Delete ${book.title}`}
                                title="Delete book"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {totalPages > 1 && (
            <nav aria-label="Library pagination" className="d-flex justify-content-center align-items-center gap-2 pt-2">
              <button
                type="button"
                className="btn-chamber-ghost py-1 px-3"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="font-mono-tabular px-2" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-chamber-ghost py-1 px-3"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}

      <BookFormModal
        isOpen={formOpen}
        initialBook={editingBook}
        onClose={() => {
          setFormOpen(false);
          setEditingBook(null);
        }}
      />
      <ProgressModal book={progressBook} onClose={() => setProgressBook(null)} />
      <ConfirmModal
        isOpen={Boolean(deletingBook)}
        title="Remove Volume"
        message={
          deletingBook
            ? `Remove "${deletingBook.title}" and all of its associated journal entries from your archive?`
            : ''
        }
        confirmLabel="Remove Book"
        busy={deletingBusy}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingBook(null)}
      />
    </div>
  );
}
