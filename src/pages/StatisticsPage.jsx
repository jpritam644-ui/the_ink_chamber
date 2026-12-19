import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Link } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext';
import { useTheme } from '../context/ThemeContext';
import LoadingState from '../components/LoadingState';

const DARK_PALETTE = ['#C5A46D', '#92774C', '#7DA87C', '#A7A092', '#CC726B', '#6E8594'];
const LIGHT_PALETTE = ['#9A7437', '#785928', '#2F6F3E', '#5B5449', '#A63A34', '#4B6372'];

function ChartTooltip({ active, payload, label }) {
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
      {label && <div className="fw-semibold mb-1">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="font-mono-tabular" style={{ color: 'var(--accent-gold)' }}>
          {entry.name}: {entry.value}
        </div>
      ))}
    </div>
  );
}

export default function StatisticsPage() {
  const { theme } = useTheme();
  const { stats, loading } = useLibrary();

  const isDark = theme !== 'light';
  const goldColor = isDark ? '#C5A46D' : '#9A7437';
  const mutedGold = isDark ? '#92774C' : '#785928';
  const axisColor = isDark ? '#A7A092' : '#5B5449';
  const gridColor = isDark ? 'rgba(167, 160, 146, 0.13)' : 'rgba(91, 84, 73, 0.14)';
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  if (loading && !stats) {
    return <LoadingState variant="dashboard" label="Calculating library statistics" />;
  }

  const goal = stats?.annualGoal || { year: new Date().getFullYear(), targetBooks: 0, completedBooks: 0, remainingBooks: 0, percentage: 0 };

  return (
    <div className="d-flex flex-column gap-4">
      <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
        <div>
          <div className="chamber-kicker mb-1">Quantitative Ledger</div>
          <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
            Statistics & Analytics
          </h2>
          <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
            Every figure below is computed directly from your catalogued books, reading logs, and goals.
          </p>
        </div>

        <Link to="/goals" className="btn-chamber-ghost">
          Manage Reading Goals
        </Link>
      </div>

      {/* Annual Reading Goal Progress */}
      <section className="chamber-card chamber-kpi-card" aria-label="Annual Reading Goal Progress">
        <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
          <div>
            <h3 className="h5 font-display mb-0">{goal.year} Annual Reading Goal Progress</h3>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {goal.targetBooks > 0
                ? `${goal.completedBooks} of ${goal.targetBooks} books completed · ${goal.remainingBooks} remaining`
                : 'No target configured for this year yet'}
            </div>
          </div>
          <span className="font-mono-tabular fw-semibold" style={{ fontSize: '1.15rem', color: 'var(--accent-gold)' }}>
            {goal.percentage}%
          </span>
        </div>
        <div className="chamber-progress-track" style={{ height: '10px' }}>
          <div className="chamber-progress-fill" style={{ width: `${goal.percentage}%` }} />
        </div>
      </section>

      {/* Row 1: Monthly Books Completed + Pages Read Over Time */}
      <div className="row g-3">
        <div className="col-lg-6">
          <div className="chamber-card h-100">
            <h3 className="h5 font-display mb-1">Monthly Books Completed</h3>
            <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Completed volumes across {goal.year}
            </div>
            <div style={{ width: '100%', height: '260px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.monthlyActivity || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                  <YAxis allowDecimals={false} stroke={axisColor} fontSize={12} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="completed" name="Books Completed" fill={goldColor} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="chamber-card h-100">
            <h3 className="h5 font-display mb-1">Pages Read Over Time</h3>
            <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Cumulative monthly page volume in {goal.year}
            </div>
            <div style={{ width: '100%', height: '260px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats?.monthlyActivity || []}>
                  <defs>
                    <linearGradient id="statsPagesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={goldColor} stopOpacity={0.42} />
                      <stop offset="95%" stopColor={goldColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                  <YAxis stroke={axisColor} fontSize={12} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="pagesRead"
                    name="Pages Read"
                    stroke={goldColor}
                    strokeWidth={2}
                    fill="url(#statsPagesGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Genre Distribution + Reading Status Distribution + Rating Distribution */}
      <div className="row g-3">
        <div className="col-lg-4">
          <div className="chamber-card h-100">
            <h3 className="h5 font-display mb-1">Genre Distribution</h3>
            <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Share of library by genre
            </div>
            {(stats?.genreDistribution || []).length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No genre data available.</p>
            ) : (
              <>
                <div style={{ width: '100%', height: '210px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.genreDistribution}
                        dataKey="count"
                        nameKey="genre"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {stats.genreDistribution.map((entry, idx) => (
                          <Cell key={entry.genre} fill={palette[idx % palette.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="d-flex flex-column gap-1 mt-2">
                  {stats.genreDistribution.slice(0, 5).map((g, idx) => (
                    <div
                      key={g.genre}
                      className="d-flex justify-content-between align-items-center"
                      style={{ fontSize: '0.8rem' }}
                    >
                      <span style={{ color: 'var(--text-secondary)' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            display: 'inline-block',
                            width: '8px',
                            height: '8px',
                            borderRadius: '2px',
                            backgroundColor: palette[idx % palette.length],
                            marginRight: '8px',
                          }}
                        />
                        {g.genre}
                      </span>
                      <span className="font-mono-tabular">{g.count}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="chamber-card h-100">
            <h3 className="h5 font-display mb-1">Reading-Status Distribution</h3>
            <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Current standing of all volumes
            </div>
            <div style={{ width: '100%', height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.statusDistribution || []} layout="vertical" margin={{ left: 12, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis type="number" allowDecimals={false} stroke={axisColor} fontSize={12} />
                  <YAxis type="category" dataKey="status" width={142} stroke={axisColor} fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Volumes" fill={mutedGold} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="chamber-card h-100">
            <h3 className="h5 font-display mb-1">Rating Distribution</h3>
            <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Average rating: <span className="font-mono-tabular">{stats?.averageRating || 0} / 5</span>
            </div>
            <div style={{ width: '100%', height: '270px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.ratingDistribution || []} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis type="number" allowDecimals={false} stroke={axisColor} fontSize={12} />
                  <YAxis type="category" dataKey="rating" width={68} stroke={axisColor} fontSize={11} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Books" fill={goldColor} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
