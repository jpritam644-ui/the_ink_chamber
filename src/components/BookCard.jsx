import { Link } from 'react-router-dom';
import { BookOpen, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import BookCover from './BookCover';
import StarRating from './StarRating';
import { calculateProgress, getStatusAccent } from '../utils/bookHelpers';

export default function BookCard({ book, onEdit, onDelete, onProgress, onQuickProgress, quickBusy = false }) {
  const progress = book.progress || calculateProgress(book.currentPage, book.totalPages);
  const statusColor = getStatusAccent(book.status);

  return (
    <article className="chamber-card chamber-card-interactive d-flex flex-column h-100">
      <div className="d-flex gap-3 align-items-start">
        <Link
          to={`/books/${book._id}`}
          aria-label={`View details for ${book.title}`}
          className="text-decoration-none bookshelf-item"
          style={{ width: '98px', flexShrink: 0, display: 'block' }}
        >
          <BookCover
            src={book.coverImage}
            title={book.title}
            author={book.author}
            compact
          />
        </Link>

        <div className="flex-grow-1 min-w-0">
          <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: '0.75rem' }}>
            <span style={{ color: statusColor, fontWeight: 600 }}>{book.status}</span>
            <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
            <span className="text-truncate" style={{ color: 'var(--text-secondary)' }}>
              {book.genre}
            </span>
          </div>

          <h3 className="h5 font-display mb-1" style={{ fontSize: '1.12rem', lineHeight: 1.24 }}>
            <Link
              to={`/books/${book._id}`}
              className="text-decoration-none"
              style={{ color: 'var(--text-primary)' }}
            >
              {book.title}
            </Link>
          </h3>

          <div className="mb-2" style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            {book.author}
          </div>

          <StarRating value={book.rating} readOnly size={14} showNumeric />
        </div>
      </div>

      <div className="mt-3 pt-3" style={{ borderTop: '1px solid var(--border-hairline)' }}>
        <div className="d-flex justify-content-between align-items-baseline mb-1" style={{ fontSize: '0.78rem' }}>
          <span className="font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
            {progress.currentPage} / {progress.totalPages} pages
          </span>
          <span className="font-mono-tabular fw-semibold" style={{ color: 'var(--accent-gold)' }}>
            {progress.percentage}%
          </span>
        </div>
        <div className="chamber-progress-track">
          <div
            className="chamber-progress-fill"
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
      </div>

      <div className="d-flex align-items-center justify-content-between gap-2 mt-auto pt-3">
        <div className="d-flex align-items-center gap-1 flex-wrap">
          <Link
            to={`/read/${book._id}`}
            className="btn-gold py-1 px-2 text-decoration-none"
            style={{ fontSize: '0.78rem' }}
            aria-label={`Read ${book.title}`}
          >
            <BookOpen size={13} />
            Read
          </Link>
          <button
            type="button"
            className="btn-chamber-ghost py-1 px-2"
            style={{ fontSize: '0.79rem' }}
            onClick={() => onProgress(book)}
            aria-label={`Update progress for ${book.title}`}
          >
            <TrendingUp size={13} />
            Progress
          </button>
          {onQuickProgress && progress.percentage < 100 && (
            <button
              type="button"
              className="btn-chamber-ghost py-1 px-2 font-mono-tabular"
              style={{ fontSize: '0.76rem' }}
              disabled={quickBusy}
              onClick={() => onQuickProgress(book)}
              aria-label={`Add 10 pages to ${book.title}`}
            >
              <Plus size={12} />
              10p
            </button>
          )}
        </div>

        <div className="d-flex align-items-center gap-1">
          <button
            type="button"
            className="btn-icon-square"
            style={{ width: '32px', height: '32px' }}
            onClick={() => onEdit(book)}
            aria-label={`Edit ${book.title}`}
            title="Edit book"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            className="btn-icon-square"
            style={{ width: '32px', height: '32px', color: 'var(--status-danger)' }}
            onClick={() => onDelete(book)}
            aria-label={`Delete ${book.title}`}
            title="Delete book"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}
