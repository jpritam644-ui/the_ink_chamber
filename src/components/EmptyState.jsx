import { BookOpen } from 'lucide-react';

export default function EmptyState({
  icon: Icon = BookOpen,
  title,
  description,
  actionLabel,
  onAction,
  secondaryAction,
}) {
  return (
    <div className="chamber-card text-center py-5 px-4">
      <div
        className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center"
        style={{
          width: '54px',
          height: '54px',
          borderRadius: '12px',
          backgroundColor: 'var(--accent-gold-subtle)',
          border: '1px solid var(--accent-gold-border)',
          color: 'var(--accent-gold)',
        }}
      >
        <Icon size={24} />
      </div>
      <h3 className="h4 font-display mb-2">{title}</h3>
      {description && (
        <p className="mx-auto mb-4" style={{ color: 'var(--text-secondary)', maxWidth: '460px', fontSize: '0.92rem' }}>
          {description}
        </p>
      )}
      {(actionLabel || secondaryAction) && (
        <div className="d-flex flex-wrap justify-content-center gap-2">
          {actionLabel && onAction && (
            <button type="button" className="btn-gold" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
