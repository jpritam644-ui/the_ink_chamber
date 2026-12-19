import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shuffle, BookOpen, ArrowRight, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { bookService } from '../services/api';
import BookCover from './BookCover';

export default function RandomPickerModal({ isOpen, onClose }) {
  const { books, updateBook } = useLibrary();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [genreFilter, setGenreFilter] = useState('All');
  const [lengthFilter, setLengthFilter] = useState('All');
  const [drawing, setDrawing] = useState(false);
  const [starting, setStarting] = useState(false);

  const genres = useMemo(() => {
    const s = new Set(books.map((b) => b.genre).filter(Boolean));
    return ['All', ...Array.from(s).sort()];
  }, [books]);

  const drawLocalFallback = useCallback(
    (genre, length, excludeId) => {
      const matching = books.filter((b) => {
        if (genre !== 'All' && b.genre !== genre) return false;
        if (length === 'short' && Number(b.totalPages || 0) > 250) return false;
        if (length === 'medium' && (Number(b.totalPages || 0) <= 250 || Number(b.totalPages || 0) > 450)) return false;
        if (length === 'long' && Number(b.totalPages || 0) <= 450) return false;
        return true;
      });
      const unread = matching.filter((b) => b.status === 'Want to Read' || b.status === 'Paused');
      const pool = unread.length > 0 ? unread : matching;
      const candidates = pool.length > 1 && excludeId ? pool.filter((b) => b._id !== excludeId) : pool;
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    },
    [books]
  );

  const drawBook = useCallback(
    async (nextGenre = genreFilter, nextLength = lengthFilter, currentId = selected?._id) => {
      setDrawing(true);
      try {
        const res = await bookService.getRandom({
          ...(nextGenre !== 'All' ? { genre: nextGenre } : {}),
          ...(nextLength !== 'All' ? { length: nextLength } : {}),
          ...(currentId ? { excludeId: currentId } : {}),
        });
        setSelected(res.book || null);
      } catch {
        setSelected(drawLocalFallback(nextGenre, nextLength, currentId));
      } finally {
        setDrawing(false);
      }
    },
    [genreFilter, lengthFilter, selected, drawLocalFallback]
  );

  useEffect(() => {
    if (isOpen) {
      drawBook(genreFilter, lengthFilter, null);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !starting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, starting]);

  if (!isOpen) return null;

  async function handleStartReading() {
    if (!selected) return;
    setStarting(true);
    try {
      await updateBook(selected._id, {
        status: 'Currently Reading',
        startedAt: selected.startedAt || new Date().toISOString(),
      });
      onClose();
      navigate(`/books/${selected._id}`);
    } finally {
      setStarting(false);
    }
  }

  return (
    <div
      className="chamber-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="random-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !starting) onClose();
      }}
    >
      <div className="chamber-modal-dialog" style={{ maxWidth: '600px' }}>
        <div className="chamber-modal-header">
          <div>
            <h2 id="random-picker-title" className="h5 mb-0 font-display">
              Random Volume Picker
            </h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Draw a curated selection from your unread shelves
            </div>
          </div>
          <button
            type="button"
            aria-label="Close random picker"
            onClick={onClose}
            className="btn-icon-square"
            style={{ width: '34px', height: '34px' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4">
          <div className="row g-2 mb-4">
            <div className="col-sm-6">
              <label htmlFor="picker-genre" className="chamber-label">Filter by Genre</label>
              <select
                id="picker-genre"
                className="form-select chamber-input"
                value={genreFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setGenreFilter(val);
                  drawBook(val, lengthFilter, null);
                }}
              >
                {genres.map((g) => (
                  <option key={g} value={g}>{g === 'All' ? 'All Genres' : g}</option>
                ))}
              </select>
            </div>
            <div className="col-sm-6">
              <label htmlFor="picker-length" className="chamber-label">Volume Length</label>
              <select
                id="picker-length"
                className="form-select chamber-input"
                value={lengthFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setLengthFilter(val);
                  drawBook(genreFilter, val, null);
                }}
              >
                <option value="All">Any Length</option>
                <option value="short">Short (≤ 250 pages)</option>
                <option value="medium">Medium (251–450 pages)</option>
                <option value="long">Long (450+ pages)</option>
              </select>
            </div>
          </div>

          {!selected ? (
            <div className="text-center py-4" style={{ color: 'var(--text-secondary)' }}>
              {books.length === 0
                ? 'Add books to your library first to draw a random volume.'
                : 'No books match this genre and length combination.'}
            </div>
          ) : (
            <div className="d-flex flex-column flex-sm-row gap-4 align-items-start">
              <div style={{ width: '142px', flexShrink: 0 }}>
                <BookCover
                  src={selected.coverImage}
                  title={selected.title}
                  author={selected.author}
                />
              </div>
              <div className="flex-grow-1">
                <div style={{ fontSize: '0.78rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
                  {selected.genre} · {selected.status}
                </div>
                <h3 className="h4 font-display mt-1 mb-1">{selected.title}</h3>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  by {selected.author} · <span className="font-mono-tabular">{selected.totalPages} pages</span>
                </div>
                {selected.description && (
                  <p
                    className="mt-3 mb-0"
                    style={{
                      fontSize: '0.88rem',
                      color: 'var(--text-secondary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 4,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {selected.description}
                  </p>
                )}
              </div>
            </div>
          )}

          <div
            className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-4 pt-3"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            <button
              type="button"
              className="btn-chamber-ghost"
              onClick={() => drawBook(genreFilter, lengthFilter, selected?._id)}
              disabled={!books.length || drawing}
            >
              <Shuffle size={15} />
              {drawing ? 'Drawing...' : 'Draw Another'}
            </button>
            {selected && (
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-chamber-ghost"
                  onClick={() => {
                    onClose();
                    navigate(`/books/${selected._id}`);
                  }}
                >
                  View Details
                  <ArrowRight size={15} />
                </button>
                {selected.status !== 'Currently Reading' && selected.status !== 'Completed' && (
                  <button
                    type="button"
                    className="btn-gold"
                    onClick={handleStartReading}
                    disabled={starting}
                  >
                    <BookOpen size={15} />
                    {starting ? 'Starting...' : 'Start Reading'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
