import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, BookPlus, Check, Loader2, Sparkles } from 'lucide-react';
import { exploreService, extractErrorMessage } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import { SEARCH_GENRE_PREFERENCES } from '../utils/bookHelpers';
import BookCover from './BookCover';

function normalizeKey(value = '') {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

const QUICK_GENRES = SEARCH_GENRE_PREFERENCES.slice(0, 10);

export default function SearchBarSuggestions({
  query,
  selectedGenre,
  onSelectGenre,
  onClose,
  onViewAll,
}) {
  const navigate = useNavigate();
  const { books, createBook } = useLibrary();
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const cacheRef = useRef(new Map());
  const activeReqRef = useRef(0);

  const trimmedQuery = (query || '').trim();
  const effectiveGenre = selectedGenre || (!trimmedQuery ? '' : '');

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
    return libraryLookup.byTitleAuthor.get(`${normalizeKey(item.title)}::${normalizeKey(item.author)}`) || null;
  }

  useEffect(() => {
    if (!trimmedQuery && !effectiveGenre) {
      setItems([]);
      setError('');
      setLoading(false);
      return;
    }

    if (trimmedQuery && trimmedQuery.length < 2 && !effectiveGenre) {
      setItems([]);
      setError('');
      setLoading(false);
      return;
    }

    const cacheKey = trimmedQuery
      ? `q:${trimmedQuery.toLowerCase()}::g:${effectiveGenre.toLowerCase()}`
      : `g:${effectiveGenre.toLowerCase()}`;

    if (cacheRef.current.has(cacheKey)) {
      setItems(cacheRef.current.get(cacheKey));
      setError('');
      setLoading(false);
      return;
    }

    const reqId = ++activeReqRef.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = !trimmedQuery
          ? await exploreService.getSuggestions({ genre: effectiveGenre, limit: 6, offset: 0 })
          : await exploreService.search({
              q: trimmedQuery,
              mode: 'all',
              genre: effectiveGenre,
              sort: 'popular',
              page: 1,
              limit: 6,
            });
        if (reqId !== activeReqRef.current) return;
        const incoming = Array.isArray(res.items) ? res.items.slice(0, 6) : [];
        cacheRef.current.set(cacheKey, incoming);
        setItems(incoming);
      } catch (err) {
        if (reqId !== activeReqRef.current) return;
        setItems([]);
        setError(extractErrorMessage(err, 'Could not load online suggestions right now.'));
      } finally {
        if (reqId === activeReqRef.current) setLoading(false);
      }
    }, trimmedQuery ? 280 : 0);

    return () => clearTimeout(timer);
  }, [trimmedQuery, effectiveGenre]);

  async function ensureBookPayload(item) {
    let enriched = { ...item };
    if (item.workId && (!item.description || !item.coverImage)) {
      try {
        const res = await exploreService.getWorkDetail(item.workId);
        if (res?.work) {
          enriched = {
            ...enriched,
            description: res.work.description || enriched.description || '',
            coverImage: enriched.coverImage || res.work.coverImage || '',
            genre: enriched.genre || res.work.genre || effectiveGenre || 'Literary Fiction',
          };
        }
      } catch {
        // Proceed cleanly with search metadata
      }
    }
    return {
      title: enriched.title || 'Untitled Edition',
      author: enriched.author || 'Unknown Author',
      description: enriched.description || '',
      isbn: enriched.isbn || '',
      genre: enriched.genre || effectiveGenre || 'Literary Fiction',
      publisher: enriched.publisher || '',
      publicationYear: enriched.publicationYear || null,
      totalPages: enriched.pageCount && enriched.pageCount > 0 ? enriched.pageCount : 200,
      currentPage: 0,
      coverImage: enriched.coverImage || '',
      rating: 0,
    };
  }

  async function handleQuickAdd(e, item) {
    e.stopPropagation();
    if (busyKey) return;
    const key = `add-${item.workId || item.title}`;
    setBusyKey(key);
    try {
      const payload = await ensureBookPayload(item);
      await createBook({ ...payload, status: 'Want to Read' });
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to add book to catalog.'), 'error');
    } finally {
      setBusyKey('');
    }
  }

  async function handleReadFree(e, item) {
    e.stopPropagation();
    if (busyKey) return;
    const existing = findExistingBook(item);
    if (existing) {
      onClose?.();
      navigate(`/read/${existing._id}`);
      return;
    }
    const key = `read-${item.workId || item.title}`;
    setBusyKey(key);
    try {
      const payload = await ensureBookPayload(item);
      const created = await createBook({ ...payload, status: 'Currently Reading' });
      if (created?._id) {
        onClose?.();
        navigate(`/read/${created._id}`);
      }
    } catch (err) {
      showToast(extractErrorMessage(err, 'Unable to open this book in the reader.'), 'error');
    } finally {
      setBusyKey('');
    }
  }

  function handleInspectItem(item) {
    const existing = findExistingBook(item);
    onClose?.();
    if (existing) {
      navigate(`/books/${existing._id}`);
      return;
    }
    const params = new URLSearchParams();
    if (item.title) params.set('q', item.title);
    if (effectiveGenre) params.set('genre', effectiveGenre);
    navigate(`/explore?${params.toString()}`);
  }

  const heading = trimmedQuery
    ? effectiveGenre
      ? `Online matches for “${trimmedQuery}” in ${effectiveGenre}`
      : `Online matches for “${trimmedQuery}”`
    : effectiveGenre
      ? `Popular in ${effectiveGenre}`
      : 'Choose a genre for popular book suggestions';

  return (
    <div
      role="region"
      aria-label="Search preferences and popular book suggestions"
      className="chamber-card p-3 search-suggestions-popover"
    >
      {/* Genre Preference Strip (Accessible on both desktop & mobile) */}
      <div className="mb-2">
        <div className="d-flex align-items-center justify-content-between mb-2">
          <span
            className="d-inline-flex align-items-center gap-1"
            style={{ fontSize: '0.72rem', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--accent-gold)', fontWeight: 600 }}
          >
            <Sparkles size={12} />
            Genre Preferences
          </span>
          {selectedGenre && (
            <button
              type="button"
              className="btn btn-link p-0 text-decoration-none"
              style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}
              onClick={() => onSelectGenre('')}
            >
              Clear genre
            </button>
          )}
        </div>
        <div className="d-flex flex-wrap gap-1">
          {QUICK_GENRES.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => onSelectGenre(active ? '' : genre)}
                className={active ? 'btn-gold py-1 px-2' : 'btn-chamber-ghost py-1 px-2'}
                style={{ fontSize: '0.73rem' }}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      {/* Popular / Search Results Preview */}
      {(trimmedQuery.length >= 2 || effectiveGenre) && (
        <div className="pt-2 mt-2" style={{ borderTop: '1px solid var(--border-hairline)' }}>
          <div className="d-flex align-items-center justify-content-between mb-2 gap-2">
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              {heading}
            </span>
            {loading && <Loader2 size={14} className="spin" style={{ color: 'var(--accent-gold)' }} />}
          </div>

          {error ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }} className="py-2">
              {error}
            </div>
          ) : loading && items.length === 0 ? (
            <div className="d-flex align-items-center gap-2 py-3" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <Loader2 size={14} className="spin" style={{ color: 'var(--accent-gold)' }} />
              Fetching popular books from Open Library…
            </div>
          ) : items.length === 0 ? (
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }} className="py-2">
              No online matches yet. Press Enter to search all books &amp; authors on Explore Online.
            </div>
          ) : (
            <div className="d-flex flex-column gap-1">
              {items.map((item, idx) => {
                const existing = findExistingBook(item);
                const key = `${item.workId || item.title}-${idx}`;
                const isAdding = busyKey === `add-${item.workId || item.title}`;
                const isReading = busyKey === `read-${item.workId || item.title}`;
                return (
                  <div
                    key={key}
                    className="d-flex align-items-center justify-content-between gap-2 p-2 rounded"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      border: '1px solid var(--border-hairline)',
                      cursor: 'pointer',
                    }}
                    onClick={() => handleInspectItem(item)}
                  >
                    <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1">
                      <div style={{ width: '34px', flexShrink: 0 }}>
                        <BookCover src={item.coverImage} title={item.title} author={item.author} compact />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display fw-semibold text-truncate" style={{ fontSize: '0.88rem', lineHeight: 1.2 }}>
                          {item.title}
                        </div>
                        <div className="text-truncate" style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                          {item.author}
                          {item.publicationYear ? ` · ${item.publicationYear}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        className="btn-gold py-1 px-2"
                        style={{ fontSize: '0.72rem' }}
                        disabled={Boolean(busyKey)}
                        aria-label={`${existing ? 'Read' : 'Read free edition of'} ${item.title}`}
                        onClick={(e) => handleReadFree(e, item)}
                      >
                        {isReading ? <Loader2 size={12} className="spin" /> : <BookOpen size={12} />}
                        <span className="d-none d-sm-inline">{existing ? 'Read' : 'Read Free'}</span>
                      </button>
                      {existing ? (
                        <span
                          className="d-inline-flex align-items-center gap-1 px-2"
                          style={{ fontSize: '0.72rem', color: 'var(--status-success)', fontWeight: 600 }}
                        >
                          <Check size={12} />
                          <span className="d-none d-md-inline">Saved</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="btn-chamber-ghost py-1 px-2"
                          style={{ fontSize: '0.72rem' }}
                          disabled={Boolean(busyKey)}
                          onClick={(e) => handleQuickAdd(e, item)}
                          aria-label={`Add ${item.title} to catalog`}
                        >
                          {isAdding ? <Loader2 size={12} className="spin" /> : <BookPlus size={12} />}
                          <span className="d-none d-sm-inline">Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Footer CTA */}
      <div
        className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2 mt-2"
        style={{ borderTop: '1px solid var(--border-hairline)' }}
      >
        <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
          Press Enter for all book &amp; author matches
        </span>
        <button
          type="button"
          className="btn btn-link p-0 text-decoration-none d-inline-flex align-items-center gap-1 flex-shrink-0"
          style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', fontWeight: 600, whiteSpace: 'nowrap' }}
          onClick={onViewAll}
        >
          <span>{effectiveGenre && !trimmedQuery ? `Explore all ${effectiveGenre}` : 'Open Explore Online'}</span>
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
}
