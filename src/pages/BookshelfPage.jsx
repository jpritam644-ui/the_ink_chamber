import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, List, Library, Plus, RotateCcw, Search, TrendingUp } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { BOOK_STATUSES, calculateProgress, getStatusAccent } from '../utils/bookHelpers';
import BookCover from '../components/BookCover';
import StarRating from '../components/StarRating';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ProgressModal from '../components/ProgressModal';

const SHELF_VIEW_KEY = 'ink_chamber_bookshelf_view';

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

export default function BookshelfPage() {
  const { books, loading, globalSearch, updateBook } = useLibrary();
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(SHELF_VIEW_KEY);
      return ['shelf', 'grid', 'list'].includes(saved) ? saved : 'shelf';
    } catch {
      return 'shelf';
    }
  });
  const [localSearch, setLocalSearch] = useState(globalSearch || '');
  const [genreFilter, setGenreFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [minRating, setMinRating] = useState('0');
  const [lengthFilter, setLengthFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [progressBook, setProgressBook] = useState(null);
  const [quickBusyId, setQuickBusyId] = useState(null);

  useEffect(() => {
    setLocalSearch(globalSearch || '');
  }, [globalSearch]);

  useEffect(() => {
    try {
      localStorage.setItem(SHELF_VIEW_KEY, viewMode);
    } catch {
      // ignore storage error
    }
  }, [viewMode]);

  const genres = useMemo(() => {
    const s = new Set(books.map((b) => b.genre).filter(Boolean));
    return ['All', ...Array.from(s).sort()];
  }, [books]);

  const filtered = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    const minR = Number(minRating) || 0;
    const list = books.filter((b) => {
      if (q && !`${b.title} ${b.author} ${b.genre} ${b.isbn || ''}`.toLowerCase().includes(q)) return false;
      if (genreFilter !== 'All' && b.genre !== genreFilter) return false;
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (minR > 0 && Number(b.rating || 0) < minR) return false;
      if (lengthFilter === 'short' && Number(b.totalPages || 0) > 250) return false;
      if (lengthFilter === 'medium' && (Number(b.totalPages || 0) <= 250 || Number(b.totalPages || 0) > 450)) return false;
      if (lengthFilter === 'long' && Number(b.totalPages || 0) <= 450) return false;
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
  }, [books, localSearch, genreFilter, statusFilter, minRating, lengthFilter, sortBy]);

  const shelfRows = useMemo(() => chunkArray(filtered, 5), [filtered]);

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

  function resetAll() {
    setLocalSearch('');
    setGenreFilter('All');
    setStatusFilter('All');
    setMinRating('0');
    setLengthFilter('All');
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Curated Display</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            Bookshelf
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            Browse {filtered.length} curated volume{filtered.length === 1 ? '' : 's'} in Visual Shelf, Grid, or List mode.
          </p>
        </div>

        <div className="chamber-segmented" role="group" aria-label="Bookshelf view mode">
          <button
            type="button"
            className={`chamber-seg-btn ${viewMode === 'shelf' ? 'active' : ''}`}
            onClick={() => setViewMode('shelf')}
          >
            <Library size={14} />
            Visual Shelf
          </button>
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
      </div>

      {/* Filters & Sorting */}
      <div className="chamber-card py-3 px-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <label htmlFor="shelf-search" className="chamber-label">Search Shelves</label>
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
                id="shelf-search"
                type="search"
                className="form-control chamber-input"
                style={{ paddingLeft: '32px' }}
                placeholder="Title or author..."
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="shelf-genre" className="chamber-label">Genre</label>
            <select
              id="shelf-genre"
              className="form-select chamber-input"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
            >
              {genres.map((g) => (
                <option key={g} value={g}>{g === 'All' ? 'All Genres' : g}</option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label htmlFor="shelf-status" className="chamber-label">Reading Status</label>
            <select
              id="shelf-status"
              className="form-select chamber-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {BOOK_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="col-4 col-md-1">
            <label htmlFor="shelf-rating" className="chamber-label">Rating</label>
            <select
              id="shelf-rating"
              className="form-select chamber-input"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
            >
              <option value="0">All</option>
              <option value="3">3+ ★</option>
              <option value="4">4+ ★</option>
              <option value="4.5">4.5+</option>
            </select>
          </div>
          <div className="col-4 col-md-2">
            <label htmlFor="shelf-length" className="chamber-label">Length</label>
            <select
              id="shelf-length"
              className="form-select chamber-input"
              value={lengthFilter}
              onChange={(e) => setLengthFilter(e.target.value)}
            >
              <option value="All">Any Length</option>
              <option value="short">Short ≤ 250p</option>
              <option value="medium">Medium 251–450p</option>
              <option value="long">Long 450p+</option>
            </select>
          </div>
          <div className="col-4 col-md-2">
            <label htmlFor="shelf-sort" className="chamber-label">Sort By</label>
            <select
              id="shelf-sort"
              className="form-select chamber-input"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Recently Added</option>
              <option value="oldest">Oldest Added</option>
              <option value="title">Title (A–Z)</option>
              <option value="author">Author (A–Z)</option>
              <option value="rating">Highest Rated</option>
              <option value="progress">Progress</option>
              <option value="pages-desc">Longest First</option>
              <option value="pages-asc">Shortest First</option>
            </select>
          </div>
        </div>
      </div>

      {loading && books.length === 0 ? (
        <LoadingState variant="cards" count={6} label="Loading bookshelf" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Library}
          title="No volumes match these shelf filters"
          description="Reset your search, genre, status, rating, or length filter to display your full curated collection."
          secondaryAction={
            <button type="button" className="btn-chamber-ghost" onClick={resetAll}>
              <RotateCcw size={15} />
              Reset Shelf Filters
            </button>
          }
        />
      ) : viewMode === 'shelf' ? (
        <div>
          {shelfRows.map((row, idx) => (
            <div key={idx}>
              <div className="bookshelf-tier">
                <div className="row g-4 align-items-end pb-3">
                  {row.map((book) => {
                    const prog = calculateProgress(book.currentPage, book.totalPages);
                    return (
                      <div key={book._id} className="col-6 col-sm-4 col-md-3 col-lg" style={{ minWidth: 0 }}>
                        <Link
                          to={`/books/${book._id}`}
                          className="text-decoration-none d-block bookshelf-item"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <BookCover src={book.coverImage} title={book.title} author={book.author} />
                          <div className="mt-2">
                            <div className="fw-semibold text-truncate" style={{ fontSize: '0.86rem' }}>
                              {book.title}
                            </div>
                            <div className="d-flex justify-content-between align-items-center" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              <span className="text-truncate">{book.author}</span>
                              <span className="font-mono-tabular ms-2" style={{ color: 'var(--accent-gold)' }}>
                                {prog.percentage}%
                              </span>
                            </div>
                          </div>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="bookshelf-ledge" aria-hidden="true" />
            </div>
          ))}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="row g-3">
          {filtered.map((book) => {
            const prog = calculateProgress(book.currentPage, book.totalPages);
            return (
              <div key={book._id} className="col-6 col-md-4 col-lg-3">
                <article className="chamber-card chamber-card-interactive h-100 d-flex flex-column">
                  <Link to={`/books/${book._id}`} className="d-block mb-3 text-decoration-none bookshelf-item">
                    <BookCover src={book.coverImage} title={book.title} author={book.author} />
                  </Link>
                  <div style={{ fontSize: '0.74rem', color: getStatusAccent(book.status), fontWeight: 600 }}>
                    {book.status} · <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>{book.genre}</span>
                  </div>
                  <h3 className="h6 font-display mt-1 mb-1">
                    <Link to={`/books/${book._id}`} className="text-decoration-none" style={{ color: 'var(--text-primary)' }}>
                      {book.title}
                    </Link>
                  </h3>
                  <div className="mb-2" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {book.author}
                  </div>
                  <div className="mt-auto">
                    <StarRating value={book.rating} readOnly size={13} />
                    <div className="chamber-progress-track mt-2 mb-2">
                      <div className="chamber-progress-fill" style={{ width: `${prog.percentage}%` }} />
                    </div>
                    <div className="d-flex justify-content-between align-items-center gap-1">
                      <button
                        type="button"
                        className="btn-chamber-ghost py-1 px-2"
                        style={{ fontSize: '0.74rem' }}
                        onClick={() => setProgressBook(book)}
                      >
                        <TrendingUp size={12} />
                        {prog.percentage}%
                      </button>
                      {prog.percentage < 100 && (
                        <button
                          type="button"
                          className="btn-chamber-ghost py-1 px-2 font-mono-tabular"
                          style={{ fontSize: '0.73rem' }}
                          disabled={quickBusyId === book._id}
                          onClick={() => handleQuickTenPages(book)}
                          aria-label={`Add 10 pages to ${book.title}`}
                        >
                          <Plus size={11} />
                          10p
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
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
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((book) => {
                  const prog = calculateProgress(book.currentPage, book.totalPages);
                  return (
                    <tr key={book._id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <Link to={`/books/${book._id}`} className="text-decoration-none" style={{ width: '38px', flexShrink: 0 }}>
                            <BookCover src={book.coverImage} title={book.title} compact />
                          </Link>
                          <div>
                            <Link
                              to={`/books/${book._id}`}
                              className="fw-semibold text-decoration-none font-display"
                              style={{ color: 'var(--text-primary)' }}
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
                        <div className="d-inline-flex gap-1">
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
                            className="btn-chamber-ghost py-1 px-2"
                            style={{ fontSize: '0.78rem' }}
                            onClick={() => setProgressBook(book)}
                          >
                            <TrendingUp size={13} />
                            Update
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

      <ProgressModal book={progressBook} onClose={() => setProgressBook(null)} />
    </div>
  );
}
