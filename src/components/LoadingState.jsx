export default function LoadingState({ variant = 'cards', count = 6, label = 'Loading library records' }) {
  if (variant === 'dashboard') {
    return (
      <div className="d-flex flex-column gap-4" aria-busy="true" aria-label={label}>
        <div className="chamber-skeleton" style={{ height: '124px' }} />
        <div className="row g-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="col-6 col-md-4 col-xl-2">
              <div className="chamber-skeleton" style={{ height: '108px' }} />
            </div>
          ))}
        </div>
        <div className="row g-3">
          <div className="col-md-6">
            <div className="chamber-skeleton" style={{ height: '164px' }} />
          </div>
          <div className="col-md-6">
            <div className="chamber-skeleton" style={{ height: '164px' }} />
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'detail') {
    return (
      <div className="d-flex flex-column gap-4" aria-busy="true" aria-label={label}>
        <div className="chamber-skeleton" style={{ height: '320px' }} />
        <div className="chamber-skeleton" style={{ height: '160px' }} />
      </div>
    );
  }

  return (
    <div className="row g-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="col-md-6 col-xl-4">
          <div className="chamber-skeleton" style={{ height: '214px' }} />
        </div>
      ))}
    </div>
  );
}
