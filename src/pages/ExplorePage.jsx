import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  BookPlus,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import { exploreService, extractErrorMessage } from '../services/api';
import { SEARCH_GENRE_PREFERENCES } from '../utils/bookHelpers';
import BookCover from '../components/BookCover';
import LoadingState from '../components/LoadingState';
import BookFormModal from '../components/BookFormModal';

const SEARCH_MODES = [
  { id: 'all', label: 'All Keywords' },
  { id: 'author', label: 'Author (All Books)' },
  { id: 'title', label: 'Title' },
  { id: 'isbn', label: 'ISBN' },
];

const SORT_OPTIONS = [
  { id: 'popular', label: 'Most Popular' },
  { id: 'new', label: 'Newest First' },
  { id: 'old', label: 'Oldest First' },
];

const FEATURED_AUTHORS = [
  { label: 'Donna Tartt', mode: 'author' },
  { label: 'Italo Calvino', mode: 'author' },
  { label: 'Ursula K. Le Guin', mode: 'author' },
  { label: 'Carlos Ruiz Zafón', mode: 'author' },
];

function normalizeKey(value = '') {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export default function ExplorePage() {
  const { books, createBook, setGlobalSearch } = useLibrary();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramQ = searchParams.get('q') || '';
  const paramMode = SEARCH_MODES.some((m) => m.id === searchParams.get('mode'))
    ? searchParams.get('mode')
    : 'all';
  const paramGenre = searchParams.get('genre') || '';
  const paramSort = SORT_OPTIONS.some((s) => s.id === searchParams.get('sort'))
    ? searchParams.get('sort')
    : 'popular';

  const [queryInput, setQueryInput] = useState(paramQ);
  const [modeInput, setModeInput] = useState(paramMode);
  const [genreInput, setGenreInput] = useState(paramGenre);
  const [sortInput, setSortInput] = useState(paramSort);

  const [results, setResults] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [resultSource, setResultSource] = useState('idle'); // 'idle' | 'search' | 'suggestions'
  const [activeHeading, setActiveHeading] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [prefillBook, setPrefillBook] = useState(null);
  const [prefillNotice, setPrefillNotice] = useState('');

  const activeReqId = useRef(0);

  const libraryLookup = useMemo(() => {
    const byIsbn = new Map();
    const byTitleAuthor = new Map();
    for (const b of books) {
      const cleanIsbn = normalizeKey(b.isbn);
      if (cleanIsbn) byIsbn.set(cleanIsbn, b);
      const taKey = `${normalizeKey(b.title)}::${normalizeKey(b.author)}`;
      if (taKey !== '::') byTitleAuthor.set(taKey, b);
    }
    return { byIsbn, byTitleAuthor };
  }, [books]);

  function findExistingBook(item) {
    const cleanIsbn = normalizeKey(item.isbn);
    if (cleanIsbn && libraryLookup.byIsbn.has(cleanIsbn)) {
      return libraryLookup.byIsbn.get(cleanIsbn);
    }
    const taKey = `${normalizeKey(item.title)}::${normalizeKey(item.author)}`;
    if (libraryLookup.byTitleAuthor.has(taKey)) {
      return libraryLookup.byTitleAuthor.get(taKey);
    }
    return null;
  }

  const executeFetch = useCallback(async ({ q, mode, genre, sort, nextPage = 1, nextOffset = 0, append = false }) => {
    const trimmed = (q || '').trim();
    const cleanGenre = genre && genre !== 'All' ? genre.trim() : '';

    if (!trimmed && !cleanGenre) {
      setResults([]);
      setTotalItems(0);
      setHasMore(false);
      setResultSource('idle');
      setActiveHeading('');
      setError('');
      return;
    }

    const reqId = ++activeReqId.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');

    try {
      if (!trimmed && cleanGenre) {
        const res = await exploreService.getSuggestions({
          genre: cleanGenre,
          limit: 16,
          offset: nextOffset,
        });
        if (reqId !== activeReqId.current) return;
        const incoming = Array.isArray(res.items) ? res.items : [];
        setResults((prev) => (append ? [...prev, ...incoming] : incoming));
        setTotalItems(Number(res.totalItems || incoming.length));
        setOffset(nextOffset + incoming.length);
        setHasMore(Boolean(res.hasMore));
        setResultSource('suggestions');
        setActiveHeading(`Popular in ${cleanGenre}`);
      } else {
        const res = await exploreService.search({
          q: trimmed,
          mode,
          genre: cleanGenre,
          sort,
          page: nextPage,
          limit: 20,
        });
        if (reqId !== activeReqId.current) return;
        const incoming = Array.isArray(res.items) ? res.items : [];
        setResults((prev) => (append ? [...prev, ...incoming] : incoming));
        setTotalItems(Number(res.totalItems || incoming.length));
        setPage(nextPage);
        setHasMore(Boolean(res.hasMore));
        setResultSource('search');
        if (mode === 'author') {
          setActiveHeading(`Books by “${trimmed}”${cleanGenre ? ` · ${cleanGenre}` : ''}`);
        } else if (mode === 'isbn') {
          setActiveHeading(`ISBN lookup: ${trimmed}`);
        } else {
          setActiveHeading(`Results for “${trimmed}”${cleanGenre ? ` · ${cleanGenre}` : ''}`);
        }
      }
    } catch (err) {
      if (reqId !== activeReqId.current) return;
      if (!append) {
        setResults([]);
        setTotalItems(0);
        setHasMore(false);
      }
      setError(
        extractErrorMessage(
          err,
          'Unable to reach the online book catalog right now. Your personal library remains fully available.'
        )
      );
    } finally {
      if (reqId === activeReqId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  // Sync URL params into local controls & execute fetch whenever URL changes
  useEffect(() => {
    setQueryInput(paramQ);
    setModeInput(paramMode);
    setGenreInput(paramGenre);
    setSortInput(paramSort);

    if (paramQ || paramGenre) {
      executeFetch({
        q: paramQ,
        mode: paramMode,
        genre: paramGenre,
        sort: paramSort,
        nextPage: 1,
        nextOffset: 0,
        append: false,
      });
    } else {
      // Show popular Classics by default so users immediately see live internet suggestions
      executeFetch({
        q: '',
        mode: 'all',
        genre: 'Classics',
        sort: 'popular',
        nextPage: 1,
        nextOffset: 0,
        append: false,
      });
    }
  }, [paramQ, paramMode, paramGenre, paramSort, executeFetch]);

  function commitSearch({ q = queryInput, mode = modeInput, genre = genreInput, sort = sortInput }) {
    const next = new URLSearchParams();
    const trimmed = (q || '').trim();
    if (trimmed) next.set('q', trimmed);
    if (mode && mode !== 'all') next.set('mode', mode);
    if (genre && genre !== 'All') next.set('genre', genre);
    if (sort && sort !== 'popular') next.set('sort', sort);
    setGlobalSearch(trimmed);
    setSearchParams(next);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!queryInput.trim() && !genreInput) {
      setError('Enter a book title, author name, or select a genre preference.');
      return;
    }
    commitSearch({ q: queryInput, mode: modeInput, genre: genreInput, sort: sortInput });
  }

  function handleGenreSelect(nextGenre) {
    setGenreInput(nextGenre);
    commitSearch({ q: queryInput, mode: modeInput, genre: nextGenre, sort: sortInput });
  }

  function handleAuthorClick(authorName) {
    setQueryInput(authorName);
    setModeInput('author');
    setGenreInput('');
    commitSearch({ q: authorName, mode: 'author', genre: '', sort: 'popular' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function enrichWithDetails(item) {
    let enriched = { ...item };
    if (item.workId && (!item.description || !item.coverImage)) {
      try {
        const res = await exploreService.getWorkDetail(item.workId);
        const work = res?.work;
        if (work) {
          enriched = {
            ...enriched,
            description: work.description || enriched.description || '',
            coverImage: enriched.coverImage || work.coverImage || '',
            genre: enriched.genre || work.genre || 'Literary Fiction',
          };
        }
      } catch {
        // Gracefully proceed with search metadata if work detail fetch fails
      }
    }
    return enriched;
  }

  async function handleOpenDetailsModal(item, customNotice = '') {
    const key = `detail-${item.workId || item.title}`;
    setBusyKey(key);
    try {
      const enriched = await enrichWithDetails(item);
      setPrefillBook({
        title: enriched.title || '',
        author: enriched.author || '',
        description: enriched.description || '',
        isbn: enriched.isbn || '',
        genre: enriched.genre || 'Literary Fiction',
        publisher: enriched.publisher || '',
        publicationYear: enriched.publicationYear || '',
        totalPages: enriched.pageCount || '',
        currentPage: 0,
        coverImage: enriched.coverImage || '',
        rating: 0,
        status: 'Want to Read',
      });
      setPrefillNotice(customNotice);
      setModalOpen(true);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleQuickAdd(item) {
    if (busyKey) return;
    if (!item.pageCount || item.pageCount < 1) {
      await handleOpenDetailsModal(
        item,
        'This online listing did not specify a total page count. Review details and enter page count below to add it to your catalog.'
      );
      return;
    }

    const key = `add-${item.workId || item.title}`;
    setBusyKey(key);
    try {
      const enriched = await enrichWithDetails(item);
      await createBook({
        title: enriched.title,
        author: enriched.author,
        description: enriched.description || '',
        isbn: enriched.isbn || '',
        genre: enriched.genre || 'Literary Fiction',
        publisher: enriched.publisher || '',
        publicationYear: enriched.publicationYear || null,
        totalPages: enriched.pageCount,
        currentPage: 0,
        coverImage: enriched.coverImage || '',
        rating: 0,
        status: 'Want to Read',
      });
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to add book to catalog.'), 'error');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReadOnline(item) {
    if (busyKey) return;
    const existing = findExistingBook(item);
    if (existing) {
      navigate(`/read/${existing._id}`);
      return;
    }

    const key = `read-${item.workId || item.title}`;
    setBusyKey(key);
    try {
      const enriched = await enrichWithDetails(item);
      const created = await createBook({
        title: enriched.title,
        author: enriched.author,
        description: enriched.description || '',
        isbn: enriched.isbn || '',
        genre: enriched.genre || 'Classics',
        publisher: enriched.publisher || '',
        publicationYear: enriched.publicationYear || null,
        totalPages: enriched.pageCount && enriched.pageCount > 0 ? enriched.pageCount : 200,
        currentPage: 0,
        coverImage: enriched.coverImage || '',
        rating: 0,
        status: 'Currently Reading',
      });
      if (created?._id) {
        navigate(`/read/${created._id}`);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to open this book in the reader.'), 'error');
    } finally {
      setBusyKey(null);
    }
  }

  function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    if (resultSource === 'suggestions') {
      executeFetch({
        q: '',
        mode: 'all',
        genre: paramGenre || 'Classics',
        sort: paramSort,
        nextOffset: offset,
        append: true,
      });
    } else {
      executeFetch({
        q: paramQ,
        mode: paramMode,
        genre: paramGenre,
        sort: paramSort,
        nextPage: page + 1,
        append: true,
      });
    }
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Online Catalog · Open Library</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            Explore Online
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            Search books and complete author bibliographies across the web, browse popular genre picks, and add editions straight into your catalog.
          </p>
        </div>

        <button
          type="button"
          className="btn-chamber-ghost"
          onClick={() => {
            setPrefillBook(null);
            setPrefillNotice('');
            setModalOpen(true);
          }}
        >
          <BookPlus size={15} />
          Add Manually
        </button>
      </div>

      {/* Search & Genre Preference Controls */}
      <section className="chamber-card" aria-label="Online Book Search">
        <form onSubmit={handleSubmit}>
          <div className="row g-2 align-items-end">
            <div className="col-lg-5 col-md-12">
              <label htmlFor="explore-query-input" className="chamber-label">
                Book Title, Author, Keyword, or ISBN
              </label>
              <div className="position-relative">
                <Search
                  size={15}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  id="explore-query-input"
                  type="search"
                  className="form-control chamber-input"
                  style={{ paddingLeft: '36px' }}
                  placeholder={
                    modeInput === 'author'
                      ? 'Author name (shows every book by this author)...'
                      : modeInput === 'isbn'
                        ? 'Enter 10 or 13 digit ISBN...'
                        : 'Search any book, author, or keyword...'
                  }
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                />
              </div>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="explore-mode-select" className="chamber-label">
                Search By
              </label>
              <select
                id="explore-mode-select"
                className="form-select chamber-input"
                value={modeInput}
                onChange={(e) => setModeInput(e.target.value)}
              >
                {SEARCH_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="explore-genre-select" className="chamber-label">
                Genre Preference
              </label>
              <select
                id="explore-genre-select"
                className="form-select chamber-input"
                value={genreInput}
                onChange={(e) => handleGenreSelect(e.target.value)}
              >
                <option value="">All Genres</option>
                {SEARCH_GENRE_PREFERENCES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <label htmlFor="explore-sort-select" className="chamber-label">
                Sort
              </label>
              <select
                id="explore-sort-select"
                className="form-select chamber-input"
                value={sortInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSortInput(val);
                  commitSearch({ q: queryInput, mode: modeInput, genre: genreInput, sort: val });
                }}
              >
                {SORT_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-6 col-md-3 col-lg-1">
              <button type="submit" className="btn-gold w-100 justify-content-center px-2" disabled={loading}>
                <Search size={15} />
                <span className="d-lg-none d-xl-inline">Find</span>
              </button>
            </div>
          </div>

          {/* Genre Suggestion Quick Buttons */}
          <div
            className="d-flex flex-wrap align-items-center gap-2 mt-3 pt-3"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Popular genres:</span>
            {SEARCH_GENRE_PREFERENCES.slice(0, 10).map((g) => {
              const active = (paramGenre || (!paramQ ? 'Classics' : '')) === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setQueryInput('');
                    setModeInput('all');
                    setGenreInput(g);
                    commitSearch({ q: '', mode: 'all', genre: g, sort: 'popular' });
                  }}
                  className={active ? 'btn-gold py-1 px-2' : 'btn-chamber-ghost py-1 px-2'}
                  style={{ fontSize: '0.76rem' }}
                >
                  {g}
                </button>
              );
            })}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Explore authors:</span>
            {FEATURED_AUTHORS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                className="btn-chamber-ghost py-1 px-2"
                style={{ fontSize: '0.75rem' }}
                onClick={() => handleAuthorClick(sample.label)}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </form>
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="chamber-card d-flex flex-wrap align-items-center justify-content-between gap-3"
          style={{ borderColor: 'var(--status-danger)' }}
        >
          <div className="d-flex align-items-start gap-2">
            <AlertCircle size={18} style={{ color: 'var(--status-danger)', flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div className="fw-semibold" style={{ fontSize: '0.92rem' }}>
                Online Search Unavailable
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{error}</div>
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-chamber-ghost py-1 px-3"
              onClick={() =>
                executeFetch({
                  q: paramQ,
                  mode: paramMode,
                  genre: paramGenre || 'Classics',
                  sort: paramSort,
                  nextPage: 1,
                  nextOffset: 0,
                  append: false,
                })
              }
            >
              <RotateCcw size={14} />
              Retry
            </button>
            <button
              type="button"
              className="btn-gold py-1 px-3"
              onClick={() => {
                setPrefillBook(null);
                setPrefillNotice('');
                setModalOpen(true);
              }}
            >
              <BookPlus size={14} />
              Add Manually
            </button>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <LoadingState variant="cards" count={6} label="Searching online book catalog" />
      ) : results.length === 0 && !error ? (
        <div className="chamber-card text-center py-5">
          <div
            className="d-inline-flex align-items-center justify-content-center mb-3"
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '12px',
              backgroundColor: 'var(--accent-gold-subtle)',
              color: 'var(--accent-gold)',
            }}
          >
            <Globe size={24} />
          </div>
          <h3 className="h4 font-display mb-2">No Matching Books Found</h3>
          <p className="mx-auto mb-3" style={{ maxWidth: '50ch', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Try another keyword, remove the genre filter, or add the edition directly to your personal catalog.
          </p>
          <button
            type="button"
            className="btn-gold"
            onClick={() => {
              setPrefillBook({
                title: modeInput === 'title' ? queryInput : '',
                author: modeInput === 'author' ? queryInput : '',
                isbn: modeInput === 'isbn' ? queryInput : '',
                genre: genreInput || 'Literary Fiction',
              });
              setPrefillNotice('');
              setModalOpen(true);
            }}
          >
            <BookPlus size={15} />
            Add Manually
          </button>
        </div>
      ) : results.length > 0 ? (
        <section aria-label="Online Book Results">
          <div className="d-flex flex-wrap justify-content-between align-items-baseline mb-3 gap-2">
            <div>
              <h3 className="h4 font-display mb-0">{activeHeading || 'Online Results'}</h3>
              {resultSource === 'suggestions' && (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Ordered by popularity and edition count from Open Library
                </div>
              )}
            </div>
            <span className="font-mono-tabular" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Showing {results.length.toLocaleString()} of {totalItems.toLocaleString()} books
            </span>
          </div>

          <div className="row g-3">
            {results.map((item, idx) => {
              const cardKey = `${item.workId || item.title}-${idx}`;
              const existing = findExistingBook(item);
              const isAdding = busyKey === `add-${item.workId || item.title}`;
              const isLoadingDetail = busyKey === `detail-${item.workId || item.title}`;
              const isOpeningReader = busyKey === `read-${item.workId || item.title}`;
              const authorList = (item.author || '')
                .split(',')
                .map((a) => a.trim())
                .filter(Boolean);
              const firstAuthor = authorList[0] || '';
              const authorLabel =
                authorList.length > 2
                  ? `${authorList[0]}, ${authorList[1]} +${authorList.length - 2}`
                  : item.author;

              return (
                <div key={cardKey} className="col-12 col-xl-6">
                  <article className="chamber-card chamber-card-interactive h-100 d-flex flex-column justify-content-between gap-3">
                    <div className="d-flex flex-column flex-sm-row gap-3 align-items-start">
                      <div style={{ width: '104px', flexShrink: 0 }}>
                        <BookCover src={item.coverImage} title={item.title} author={firstAuthor || item.author} />
                      </div>

                      <div className="flex-grow-1 min-w-0">
                        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                          <span style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
                            {item.genre || 'General'}
                          </span>
                          {existing ? (
                            <span style={{ fontSize: '0.75rem', color: 'var(--status-success)', fontWeight: 600 }}>
                              In Catalog
                            </span>
                          ) : item.averageRating ? (
                            <span
                              className="d-inline-flex align-items-center gap-1 font-mono-tabular"
                              style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}
                            >
                              <Star size={12} style={{ color: 'var(--accent-gold)', fill: 'var(--accent-gold)' }} />
                              {item.averageRating}
                            </span>
                          ) : null}
                        </div>

                        <h4 className="h5 font-display mt-1 mb-0" style={{ lineHeight: 1.25 }}>
                          {item.title}
                        </h4>

                        <div className="mb-2" style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                          by{' '}
                          {firstAuthor && firstAuthor !== 'Unknown Author' ? (
                            <button
                              type="button"
                              className="btn btn-link p-0 align-baseline text-decoration-none text-start"
                              style={{ fontSize: 'inherit', color: 'var(--text-primary)' }}
                              title={`Show all books by ${firstAuthor}`}
                              onClick={() => handleAuthorClick(firstAuthor)}
                            >
                              {authorLabel}
                            </button>
                          ) : (
                            item.author
                          )}
                        </div>

                        <div
                          className="d-flex flex-wrap font-mono-tabular"
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-secondary)',
                            columnGap: '0.85rem',
                            rowGap: '0.25rem',
                          }}
                        >
                          <span>Year: {item.publicationYear || '—'}</span>
                          <span>Pages: {item.pageCount ? item.pageCount.toLocaleString() : '—'}</span>
                          {item.editionCount > 0 && <span>Editions: {item.editionCount.toLocaleString()}</span>}
                          {item.isbn && <span>ISBN: {item.isbn}</span>}
                          {item.publisher && <span className="text-truncate" style={{ maxWidth: '220px' }}>Publisher: {item.publisher}</span>}
                        </div>

                        {item.subjects?.length > 0 && (
                          <div
                            className="mt-2 text-truncate"
                            style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}
                          >
                            {item.subjects.slice(0, 4).join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2"
                      style={{ borderTop: '1px solid var(--border-hairline)' }}
                    >
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        {existing ? (
                          <>
                            <Link
                              to={`/read/${existing._id}`}
                              className="btn-gold py-1 px-3 text-decoration-none"
                              style={{ fontSize: '0.82rem' }}
                            >
                              <BookOpen size={14} />
                              Read Book
                            </Link>
                            <Link
                              to={`/books/${existing._id}`}
                              className="btn-chamber-ghost py-1 px-3"
                              style={{ fontSize: '0.82rem' }}
                            >
                              <Check size={14} style={{ color: 'var(--status-success)' }} />
                              In Catalog
                            </Link>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="btn-gold py-1 px-3"
                              style={{ fontSize: '0.82rem' }}
                              disabled={Boolean(busyKey)}
                              onClick={() => handleReadOnline(item)}
                            >
                              {isOpeningReader ? <Loader2 size={14} className="spin" /> : <BookOpen size={14} />}
                              {isOpeningReader ? 'Opening...' : 'Read Free'}
                            </button>
                            <button
                              type="button"
                              className="btn-chamber-ghost py-1 px-3"
                              style={{ fontSize: '0.82rem' }}
                              disabled={Boolean(busyKey)}
                              onClick={() => handleQuickAdd(item)}
                            >
                              {isAdding ? <Loader2 size={14} className="spin" /> : <BookPlus size={14} />}
                              {isAdding ? 'Adding...' : 'Add'}
                            </button>
                            <button
                              type="button"
                              className="btn-chamber-ghost py-1 px-3"
                              style={{ fontSize: '0.82rem' }}
                              disabled={Boolean(busyKey)}
                              onClick={() => handleOpenDetailsModal(item)}
                            >
                              {isLoadingDetail ? <Loader2 size={13} className="spin" /> : <Pencil size={13} />}
                              {isLoadingDetail ? 'Loading...' : 'Details'}
                            </button>
                          </>
                        )}
                      </div>

                      {item.sourceUrl && (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textDecoration: 'none' }}
                          className="d-inline-flex align-items-center gap-1"
                        >
                          <BookOpen size={12} />
                          Open Library
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </article>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="d-flex justify-content-center mt-4">
              <button
                type="button"
                className="btn-chamber-ghost px-4 py-2"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    Loading More Books...
                  </>
                ) : (
                  `Load More Books (${(totalItems - results.length).toLocaleString()} remaining)`
                )}
              </button>
            </div>
          )}
        </section>
      ) : null}

      <BookFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setPrefillBook(null);
          setPrefillNotice('');
        }}
        prefillBook={prefillBook}
        prefillNotice={prefillNotice}
      />
    </div>
  );
}
