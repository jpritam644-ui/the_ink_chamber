import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, Pencil, Target, Trash2 } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { useTheme } from '../context/ThemeContext';
import { extractErrorMessage } from '../services/api';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

function GoalTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-strong)',
        borderRadius: '8px',
        padding: '0.55rem 0.75rem',
        fontSize: '0.8rem',
      }}
    >
      <div className="fw-semibold">{label}</div>
      <div className="font-mono-tabular" style={{ color: 'var(--accent-gold)' }}>
        Completed: {payload[0].value}
      </div>
    </div>
  );
}

export default function GoalsPage() {
  const { theme } = useTheme();
  const { goals, loading, createGoal, updateGoal, deleteGoal } = useLibrary();
  const isDark = theme !== 'light';
  const goldColor = isDark ? '#C5A46D' : '#9A7437';
  const axisColor = isDark ? '#A7A092' : '#5B5449';
  const gridColor = isDark ? 'rgba(167, 160, 146, 0.13)' : 'rgba(91, 84, 73, 0.14)';

  const currentYear = new Date().getFullYear();
  const [newYear, setNewYear] = useState(String(currentYear));
  const [newTarget, setNewTarget] = useState('24');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editTarget, setEditTarget] = useState('');
  const [deletingGoal, setDeletingGoal] = useState(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  async function handleCreateGoal(e) {
    e.preventDefault();
    setFormError('');
    const yearNum = Number(newYear);
    const targetNum = Number(newTarget);
    if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
      setFormError('Enter a valid year between 1900 and 2100.');
      return;
    }
    if (!Number.isInteger(targetNum) || targetNum < 1 || targetNum > 1000) {
      setFormError('Target books must be between 1 and 1000.');
      return;
    }

    setSaving(true);
    try {
      await createGoal({ year: yearNum, targetBooks: targetNum });
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Could not save reading goal.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(goal) {
    const targetNum = Number(editTarget);
    if (!Number.isInteger(targetNum) || targetNum < 1 || targetNum > 1000) {
      setFormError('Target books must be between 1 and 1000.');
      return;
    }
    setFormError('');
    await updateGoal(goal._id, { targetBooks: targetNum });
    setEditingId(null);
  }

  async function handleConfirmDeleteGoal() {
    if (!deletingGoal) return;
    setDeletingBusy(true);
    try {
      await deleteGoal(deletingGoal._id, deletingGoal.year);
      setDeletingGoal(null);
    } finally {
      setDeletingBusy(false);
    }
  }

  const primaryGoal = goals[0] || null;

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <div className="chamber-kicker mb-1">Annual Commitments</div>
        <h2 className="display-6 font-display mb-1" style={{ fontSize: '2.05rem', fontWeight: 600 }}>
          Reading Goals
        </h2>
        <p className="mb-0" style={{ color: 'var(--text-secondary)', fontSize: '0.93rem' }}>
          Establish yearly volume targets and measure completed books against your monthly cadence.
        </p>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <section className="chamber-card h-100" aria-label="Create Annual Reading Goal">
            <h3 className="h5 font-display mb-3">Set Annual Reading Goal</h3>
            <form onSubmit={handleCreateGoal}>
              {formError && (
                <div
                  role="alert"
                  className="mb-3 px-3 py-2 rounded"
                  style={{
                    backgroundColor: 'rgba(201, 106, 99, 0.14)',
                    border: '1px solid var(--status-danger)',
                    fontSize: '0.84rem',
                  }}
                >
                  {formError}
                </div>
              )}

              <div className="mb-3">
                <label htmlFor="goal-year" className="chamber-label">Year</label>
                <input
                  id="goal-year"
                  type="number"
                  min={1900}
                  max={2100}
                  className="form-control chamber-input font-mono-tabular"
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  required
                />
              </div>

              <div className="mb-4">
                <label htmlFor="goal-target" className="chamber-label">Target Number of Books</label>
                <input
                  id="goal-target"
                  type="number"
                  min={1}
                  max={1000}
                  className="form-control chamber-input font-mono-tabular"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="btn-gold w-100" disabled={saving}>
                <Plus size={15} />
                {saving ? 'Creating...' : 'Create Reading Goal'}
              </button>
            </form>
          </section>
        </div>

        <div className="col-lg-8">
          <div className="d-flex flex-column gap-3">
            {loading && goals.length === 0 ? (
              <LoadingState variant="cards" count={2} label="Loading reading goals" />
            ) : goals.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No annual reading goals yet"
                description="Use the form beside this ledger to establish your target number of books for the year."
              />
            ) : (
              goals.map((goal) => {
                const isEditing = editingId === goal._id;
                const monthsRemaining = Math.max(1, 12 - new Date().getMonth());
                const neededPerMonth = goal.remainingBooks > 0
                  ? Math.round((goal.remainingBooks / monthsRemaining) * 10) / 10
                  : 0;
                return (
                  <section key={goal._id} className="chamber-card chamber-kpi-card">
                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                      <div>
                        <h3 className="h4 font-display mb-0">{goal.year} Reading Goal</h3>
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                          Target: <span className="font-mono-tabular">{goal.targetBooks}</span> books
                          {' · '}
                          <span style={{ color: goal.remainingBooks === 0 ? 'var(--status-success)' : 'var(--accent-gold)' }}>
                            {goal.remainingBooks === 0
                              ? 'Annual target achieved'
                              : `${neededPerMonth} books/mo needed`}
                          </span>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="d-flex align-items-center gap-2">
                          <input
                            type="number"
                            aria-label={`Edit target books for ${goal.year}`}
                            min={1}
                            max={1000}
                            className="form-control chamber-input font-mono-tabular"
                            style={{ width: '96px' }}
                            value={editTarget}
                            onChange={(e) => setEditTarget(e.target.value)}
                          />
                          <button type="button" className="btn-gold py-1 px-3" onClick={() => handleSaveEdit(goal)}>
                            Save
                          </button>
                          <button type="button" className="btn-chamber-ghost py-1 px-2" onClick={() => setEditingId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="d-flex align-items-center gap-2">
                          <button
                            type="button"
                            className="btn-chamber-ghost py-1 px-3"
                            onClick={() => {
                              setEditingId(goal._id);
                              setEditTarget(String(goal.targetBooks));
                            }}
                          >
                            <Pencil size={14} />
                            Edit Target
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${goal.year} reading goal`}
                            className="btn-icon-square"
                            style={{ width: '34px', height: '34px', color: 'var(--status-danger)' }}
                            onClick={() => setDeletingGoal(goal)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="row g-3 mb-3 font-mono-tabular">
                      <div className="col-3">
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target</div>
                        <div className="h5 mb-0">{goal.targetBooks}</div>
                      </div>
                      <div className="col-3">
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Completed</div>
                        <div className="h5 mb-0" style={{ color: 'var(--status-success)' }}>
                          {goal.completedBooks}
                        </div>
                      </div>
                      <div className="col-3">
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Remaining</div>
                        <div className="h5 mb-0">{goal.remainingBooks}</div>
                      </div>
                      <div className="col-3">
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Progress</div>
                        <div className="h5 mb-0" style={{ color: 'var(--accent-gold)' }}>
                          {goal.percentage}%
                        </div>
                      </div>
                    </div>

                    <div className="chamber-progress-track" style={{ height: '10px' }}>
                      <div className="chamber-progress-fill" style={{ width: `${goal.percentage}%` }} />
                    </div>
                  </section>
                );
              })
            )}

            {primaryGoal && (
              <section className="chamber-card">
                <h3 className="h5 font-display mb-1">Monthly Completion Activity ({primaryGoal.year})</h3>
                <div className="mb-3" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Books finished each month toward your {primaryGoal.year} target
                </div>
                <div style={{ width: '100%', height: '220px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={primaryGoal.monthlyActivity || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                      <YAxis allowDecimals={false} stroke={axisColor} fontSize={12} />
                      <Tooltip content={<GoalTooltip />} />
                      <Bar dataKey="completed" fill={goldColor} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(deletingGoal)}
        title="Delete Reading Goal"
        message={deletingGoal ? `Remove your ${deletingGoal.year} annual reading goal (${deletingGoal.targetBooks} books)?` : ''}
        confirmLabel="Delete Goal"
        busy={deletingBusy}
        onConfirm={handleConfirmDeleteGoal}
        onClose={() => setDeletingGoal(null)}
      />
    </div>
  );
}
