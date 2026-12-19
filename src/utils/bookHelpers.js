export const BOOK_STATUSES = [
  'Want to Read',
  'Currently Reading',
  'Completed',
  'Paused',
  'Dropped',
];

export const JOURNAL_TYPES = ['Note', 'Review', 'Quote'];

export const GENRE_OPTIONS = [
  'Literary Fiction',
  'Dark Academia',
  'Fantasy',
  'Historical Mystery',
  'Speculative Fiction',
  'Classics',
  'Philosophy',
  'Poetry',
  'Biography',
  'Essays',
];

export const SEARCH_GENRE_PREFERENCES = [
  ...GENRE_OPTIONS,
  'Romance',
  'Horror',
  'History',
  'Science',
];

export function calculateProgress(currentPage, totalPages) {
  const total = Math.max(0, Number(totalPages) || 0);
  const rawCurr = Math.max(0, Number(currentPage) || 0);
  const current = total > 0 ? Math.min(rawCurr, total) : rawCurr;
  const percentage = total > 0 ? Math.round((current / total) * 1000) / 10 : 0;
  const remainingPages = Math.max(0, total - current);
  return {
    percentage,
    currentPage: current,
    totalPages: total,
    remainingPages,
    isCompleted: total > 0 && current >= total,
  };
}

export function formatShortDate(dateValue) {
  if (!dateValue) return '—';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function toDateInputValue(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function getStatusAccent(status) {
  switch (status) {
    case 'Completed':
      return 'var(--status-success)';
    case 'Currently Reading':
      return 'var(--accent-gold)';
    case 'Paused':
      return 'var(--text-secondary)';
    case 'Dropped':
      return 'var(--status-danger)';
    case 'Want to Read':
    default:
      return 'var(--text-muted)';
  }
}
