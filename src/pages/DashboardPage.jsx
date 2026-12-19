import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  ArrowRight,
  BookOpen,
  Copy,
  Feather,
  Flame,
  Plus,
  RefreshCw,
  Shuffle,
  TrendingUp,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import BookCover from '../components/BookCover';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ProgressModal from '../components/ProgressModal';
import RandomPickerModal from '../components/RandomPickerModal';
import BookFormModal from '../components/BookFormModal';
import { calculateProgress, formatShortDate } from '../utils/bookHelpers';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-strong)',
        borderRadius: '8px',
        padding: '0.6rem 0.8rem',
        fontSize: '0.8rem',
        color: 'var(--text-primary)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="fw-semibold mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="font-mono-tabular" style={{ color: 'var(--accent-gold)' }}>
          {entry.name}: {entry.value}
        </div>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { theme } = useTheme();
  const { showToast } = useToast();
  const {
    books,
    journalEntries,
    stats,
    loading,
    recentlyViewedBooks,
    clearRecentlyViewed,
    updateBook,
  } = useLibrary();

  const [progressBook, setProgressBook] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [quickBusyId, setQuickBusyId] = useState(null);

  const isDark = theme !== 'light';
  const goldColor = isDark ? '#C5A46D' : '#9A7437';
  const axisColor = isDark ? '#A7A092' : '#5B5449';
  const gridColor = isDark ? 'rgba(167, 160, 146, 0.13)' : 'rgba(91, 84, 73, 0.14)';

  const quotes = useMemo(
    () => journalEntries.filter((e) => e.type === 'Quote'),
    [journalEntries]
  );

  const quoteOfTheDay = useMemo(() => {
    if (!quotes.length) return null;
    const daySeed = new Date().getDate();
    return quotes[(daySeed + quoteIdx) % quotes.length];
  }, [quotes, quoteIdx]);

  const currentlyReading = useMemo(
    () => books.filter((b) => b.status === 'Currently Reading').slice(0, 4),
    [books]
  );

  const recentlyAdded = useMemo(() => books.slice(0, 4), [books]);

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

  async function handleCopyQuote(q) {
    if (!q?.content) return;
    const source = q.bookId?.title ? ` — ${q.bookId.title}` : '';
    try {
      await navigator.clipboard.writeText(`"${q.content}"${source}`);
      showToast('Quote copied to clipboard.');
    } catch {
      showToast('Unable to access clipboard in this browser.', 'info');
    }
  }

  if (loading && !stats) {
    return <LoadingState variant="dashboard" label="Loading chamber overview" />;
  }

  const goal = stats?.annualGoal || { targetBooks: 0, completedBooks: 0, percentage: 0, year: new Date().getFullYear() };

  const kpis = [
    { label: 'Total Volumes', value: stats?.totalBooks ?? books.length, hint: 'Catalogued in archive' },
    { label: 'Currently Reading', value: stats?.currentlyReadingCount ?? currentlyReading.length, hint: 'Active on desk' },
    { label: 'Completed Books', value: stats?.completedCount ?? 0, hint: 'Finished editions' },
    { label: 'Total Pages Read', value: (stats?.totalPagesRead ?? 0).toLocaleString(), hint: 'Logged across library' },
    { label: 'Reading Streak', value: `${stats?.readingStreak ?? 0}d`, hint: 'Consecutive active days' },
    {
      label: `${goal.year} Goal`,
      value: goal.targetBooks > 0 ? `${goal.completedBooks}/${goal.targetBooks}` : 'Unset',
      hint: goal.targetBooks > 0 ? `${goal.percentage}% complete` : 'Set target in Goals',
    },
  ];

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Curator&apos;s Overview</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            Welcome to Your Chamber
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            Track active volumes, daily marginalia, and the rhythm of your reading year.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn-chamber-ghost" onClick={() => setPickerOpen(true)}>
            <Shuffle size={15} />
            Pick Next Book
          </button>
          <button type="button" className="btn-gold" onClick={() => setAddOpen(true)}>
            <BookOpen size={15} />
            Catalog Book
          </button>
        </div>
      </div>

      {/* Quote of the Day */}
      {quoteOfTheDay ? (
        <section aria-label="Quote of the Day" className="chamber-card chamber-quote-folio">
          <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
            <div style={{ maxWidth: '800px' }}>
              <div className="d-flex align-items-center gap-2 mb-2 chamber-kicker">
                <Feather size={14} />
                <span>Quote of the Day</span>
              </div>
              <blockquote
                className="font-display mb-2"
                style={{
                  fontSize: '1.3rem',
                  fontStyle: 'italic',
                  lineHeight: 1.52,
                  color: 'var(--text-primary)',
                }}
              >
                &ldquo;{quoteOfTheDay.content}&rdquo;
              </blockquote>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {quoteOfTheDay.bookId?._id ? (
                  <Link
                    to={`/books/${quoteOfTheDay.bookId._id}`}
                    className="text-decoration-none fw-medium"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {quoteOfTheDay.bookId.title || 'Saved Volume'}
                  </Link>
                ) : (
                  quoteOfTheDay.bookId?.title || 'Saved Volume'
                )}
                {quoteOfTheDay.bookId?.author ? ` · ${quoteOfTheDay.bookId.author}` : ''}
                {quoteOfTheDay.pageNumber ? ` · p. ${quoteOfTheDay.pageNumber}` : ''}
              </div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-chamber-ghost"
                onClick={() => handleCopyQuote(quoteOfTheDay)}
                aria-label="Copy quote to clipboard"
              >
                <Copy size={14} />
                Copy
              </button>
              {quotes.length > 1 && (
                <button
                  type="button"
                  className="btn-chamber-ghost"
                  onClick={() => setQuoteIdx((i) => i + 1)}
                  aria-label="Show another saved quote"
                >
                  <RefreshCw size={14} />
                  Next Quote
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section aria-label="Quote of the Day" className="chamber-card chamber-quote-folio">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1 chamber-kicker">
                <Feather size={14} />
                <span>Quote of the Day</span>
              </div>
              <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                Save a memorable passage in your Reading Journal to feature daily literary quotes here.
              </p>
            </div>
            <Link to="/journal" className="btn-chamber-ghost">
              Open Journal
            </Link>
          </div>
        </section>
      )}

      {/* 6 KPI Metric Cards */}
      <section aria-label="Library Metrics">
        <div className="row g-3">
          {kpis.map((item) => (
            <div key={item.label} className="col-6 col-md-4 col-xl-2">
              <div className="chamber-card chamber-kpi-card h-100 py-3 px-3">
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                  {item.label}
                </div>
                <div
                  className="font-display font-mono-tabular mt-1 mb-1"
                  style={{ fontSize: '1.7rem', fontWeight: 700, color: 'var(--accent-gold)', lineHeight: 1.2 }}
                >
                  {item.value}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{item.hint}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 14-Day Reading Streak Tracker */}
      {stats?.recentReadingDays?.length > 0 && (
        <section aria-label="Reading Streak Tracker" className="chamber-card py-3 px-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2">
                <Flame size={16} style={{ color: 'var(--accent-gold)' }} />
                <span className="font-display fw-semibold" style={{ fontSize: '1rem' }}>
                  Reading Streak Tracker
                </span>
                <span className="font-mono-tabular" style={{ fontSize: '0.82rem', color: 'var(--accent-gold)' }}>
                  {stats.readingStreak}d current streak
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {stats.recentReadingDays.filter((d) => d.active).length} active day(s) across the last 14 days from progress updates &amp; journal logs
              </div>
            </div>

            <div className="d-flex align-items-center gap-1 flex-wrap" role="list" aria-label="Last 14 reading days">
              {stats.recentReadingDays.map((day) => (
                <div
                  key={day.date}
                  role="listitem"
                  title={`${day.label}: ${day.active ? `${day.count} reading event(s)` : 'No logged activity'}`}
                  aria-label={`${day.label}: ${day.active ? 'Active' : 'Quiet'}`}
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '4px',
                    backgroundColor: day.active ? 'var(--accent-gold)' : 'var(--bg-secondary)',
                    border: `1px solid ${day.active ? 'var(--accent-gold)' : 'var(--border-hairline)'}`,
                    opacity: day.active ? 1 : 0.72,
                    transition: 'transform 150ms ease',
                  }}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Continue Reading + Annual Goal Spotlight */}
      <section aria-label="Continue Reading">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h3 className="h4 font-display mb-0">Continue Reading</h3>
          <Link to="/currently-reading" className="btn-chamber-ghost py-1 px-3" style={{ fontSize: '0.82rem' }}>
            View All
            <ArrowRight size={14} />
          </Link>
        </div>

        {currentlyReading.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Your Reading Desk Is Clear"
            description="No volumes are currently open on your reading desk. Draw a recommendation from your Want to Read shelf or catalog a new book."
            actionLabel="Choose a Book to Start"
            onAction={() => setPickerOpen(true)}
          />
        ) : (
          <div className="row g-3">
            {currentlyReading.map((book) => {
              const prog = book.progress || calculateProgress(book.currentPage, book.totalPages);
              return (
                <div key={book._id} className="col-md-6">
                  <div className="chamber-card chamber-card-interactive d-flex gap-3 align-items-center h-100">
                    <Link to={`/books/${book._id}`} className="text-decoration-none bookshelf-item" style={{ width: '84px', flexShrink: 0 }}>
                      <BookCover src={book.coverImage} title={book.title} author={book.author} compact />
                    </Link>
                    <div className="flex-grow-1 min-w-0">
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {book.genre} · {prog.remainingPages} pages remaining
                      </div>
                      <h4 className="h5 font-display mb-0 mt-1 text-truncate" style={{ fontSize: '1.12rem' }}>
                        <Link to={`/books/${book._id}`} className="text-decoration-none" style={{ color: 'var(--text-primary)' }}>
                          {book.title}
                        </Link>
                      </h4>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{book.author}</div>

                      <div className="d-flex justify-content-between align-items-baseline mt-2 mb-1" style={{ fontSize: '0.78rem' }}>
                        <span className="font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                          p. {prog.currentPage} / {prog.totalPages}
                        </span>
                        <span className="font-mono-tabular fw-semibold" style={{ color: 'var(--accent-gold)' }}>
                          {prog.percentage}%
                        </span>
                      </div>
                      <div className="chamber-progress-track mb-2">
                        <div className="chamber-progress-fill" style={{ width: `${prog.percentage}%` }} />
                      </div>

                      <div className="d-flex flex-wrap gap-2">
                        <Link
                          to={`/read/${book._id}`}
                          className="btn-gold py-1 px-2 text-decoration-none"
                          style={{ fontSize: '0.78rem' }}
                        >
                          <BookOpen size={13} />
                          Read
                        </Link>
                        <button
                          type="button"
                          className="btn-chamber-ghost py-1 px-2"
                          style={{ fontSize: '0.78rem' }}
                          onClick={() => setProgressBook(book)}
                        >
                          <TrendingUp size={13} />
                          Update Progress
                        </button>
                        <button
                          type="button"
                          className="btn-chamber-ghost py-1 px-2 font-mono-tabular"
                          style={{ fontSize: '0.76rem' }}
                          disabled={quickBusyId === book._id}
                          onClick={() => handleQuickTenPages(book)}
                          aria-label={`Add 10 pages to ${book.title}`}
                        >
                          <Plus size={12} />
                          10p
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reading Activity & Genre Distribution Charts */}
      <section aria-label="Reading Charts">
        <div className="row g-3">
          <div className="col-lg-7">
            <div className="chamber-card h-100">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <div>
                  <h3 className="h5 font-display mb-0">Reading Activity</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Pages read per month across {goal.year}
                  </div>
                </div>
                <Link to="/statistics" style={{ fontSize: '0.82rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                  Full Analytics →
                </Link>
              </div>
              <div style={{ width: '100%', height: '250px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats?.monthlyActivity || []}>
                    <defs>
                      <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={goldColor} stopOpacity={0.42} />
                        <stop offset="95%" stopColor={goldColor} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                    <YAxis stroke={axisColor} fontSize={12} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="pagesRead"
                      name="Pages Read"
                      stroke={goldColor}
                      strokeWidth={2}
                      fill="url(#goldArea)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="col-lg-5">
            <div className="chamber-card h-100">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <div>
                  <h3 className="h5 font-display mb-0">Genre Distribution</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Volumes across literary subjects
                  </div>
                </div>
                <Link to="/bookshelf" style={{ fontSize: '0.82rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                  Bookshelf →
                </Link>
              </div>
              <div style={{ width: '100%', height: '250px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(stats?.genreDistribution || []).slice(0, 6)}
                    layout="vertical"
                    margin={{ left: 10, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis type="number" allowDecimals={false} stroke={axisColor} fontSize={12} />
                    <YAxis
                      type="category"
                      dataKey="genre"
                      width={142}
                      stroke={axisColor}
                      fontSize={11}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="Books" fill={goldColor} radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Added & Favourite Quotes */}
      <section aria-label="Recent Additions and Quotes">
        <div className="row g-3">
          <div className="col-lg-7">
            <div className="chamber-card h-100">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <h3 className="h5 font-display mb-0">Recently Added</h3>
                <Link to="/library" style={{ fontSize: '0.82rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                  My Library →
                </Link>
              </div>
              <div className="row g-3">
                {recentlyAdded.map((book) => (
                  <div key={book._id} className="col-6 col-sm-3">
                    <Link
                      to={`/books/${book._id}`}
                      className="text-decoration-none d-block bookshelf-item"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <BookCover src={book.coverImage} title={book.title} author={book.author} compact />
                      <div className="mt-2 fw-medium text-truncate" style={{ fontSize: '0.84rem' }}>
                        {book.title}
                      </div>
                      <div className="text-truncate" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                        {book.author}
                      </div>
                    </Link>
                  </div>
                ))}
              </div>

              {recentlyViewedBooks.length > 0 && (
                <>
                  <hr className="chamber-divider" />
                  <div className="d-flex justify-content-between align-items-baseline mb-2">
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                      Recently Viewed
                    </span>
                    <button
                      type="button"
                      className="btn-chamber-ghost border-0 py-0 px-1"
                      style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}
                      onClick={clearRecentlyViewed}
                    >
                      Clear
                    </button>
                  </div>
                  <div className="row g-2">
                    {recentlyViewedBooks.slice(0, 4).map((b) => (
                      <div key={b._id} className="col-6 col-sm-3">
                        <Link
                          to={`/books/${b._id}`}
                          className="chamber-surface-muted p-2 d-flex align-items-center gap-2 text-decoration-none h-100"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          <div style={{ width: '28px', flexShrink: 0 }}>
                            <BookCover src={b.coverImage} title={b.title} compact />
                          </div>
                          <div className="min-w-0">
                            <div className="text-truncate fw-medium" style={{ fontSize: '0.78rem' }}>
                              {b.title}
                            </div>
                            <div className="text-truncate" style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                              {b.author}
                            </div>
                          </div>
                        </Link>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="col-lg-5">
            <div className="chamber-card h-100">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <h3 className="h5 font-display mb-0">Favourite Quotes</h3>
                <Link to="/journal" style={{ fontSize: '0.82rem', color: 'var(--accent-gold)', textDecoration: 'none' }}>
                  Journal →
                </Link>
              </div>
              {quotes.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                  Save memorable passages in your Reading Journal to revisit them here.
                </p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {quotes.slice(0, 3).map((q, idx) => (
                    <div
                      key={q._id}
                      style={{
                        paddingBottom: idx < Math.min(quotes.length, 3) - 1 ? '0.9rem' : 0,
                        borderBottom:
                          idx < Math.min(quotes.length, 3) - 1
                            ? '1px solid var(--border-hairline)'
                            : 'none',
                      }}
                    >
                      <p
                        className="font-display mb-1"
                        style={{ fontStyle: 'italic', fontSize: '0.98rem', color: 'var(--text-primary)' }}
                      >
                        &ldquo;{q.content}&rdquo;
                      </p>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        {q.bookId?.title || 'Volume'}
                        {q.pageNumber ? ` · p. ${q.pageNumber}` : ''}
                        {' · '}
                        {formatShortDate(q.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <ProgressModal book={progressBook} onClose={() => setProgressBook(null)} />
      <RandomPickerModal isOpen={pickerOpen} onClose={() => setPickerOpen(false)} />
      <BookFormModal isOpen={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
