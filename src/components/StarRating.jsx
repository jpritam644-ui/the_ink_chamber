import { Star } from 'lucide-react';

export default function StarRating({
  value = 0,
  onChange,
  size = 15,
  readOnly = false,
  showNumeric = false,
}) {
  const numeric = Number(value) || 0;

  return (
    <div className="d-inline-flex align-items-center gap-1" aria-label={`Rating ${numeric} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = numeric >= star - 0.25;
        if (readOnly || !onChange) {
          return (
            <Star
              key={star}
              size={size}
              fill={filled ? 'var(--accent-gold)' : 'transparent'}
              style={{
                color: filled ? 'var(--accent-gold)' : 'var(--text-muted)',
              }}
            />
          );
        }
        return (
          <button
            key={star}
            type="button"
            onClick={() => onChange(numeric === star ? 0 : star)}
            aria-label={`Set rating to ${star} star${star > 1 ? 's' : ''}`}
            style={{
              background: 'transparent',
              border: 0,
              padding: '2px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            <Star
              size={size}
              fill={filled ? 'var(--accent-gold)' : 'transparent'}
              style={{
                color: filled ? 'var(--accent-gold)' : 'var(--text-muted)',
                transition: 'transform 120ms ease',
              }}
            />
          </button>
        );
      })}
      {showNumeric && (
        <span
          className="font-mono-tabular ms-1"
          style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}
        >
          {numeric > 0 ? numeric.toFixed(1) : 'Unrated'}
        </span>
      )}
    </div>
  );
}
