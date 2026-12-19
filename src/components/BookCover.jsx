import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

const CLOTH_TONES = [
  'linear-gradient(155deg, #27221B 0%, #171410 100%)',
  'linear-gradient(155deg, #1E2523 0%, #121716 100%)',
  'linear-gradient(155deg, #281D1E 0%, #171011 100%)',
  'linear-gradient(155deg, #21222A 0%, #13141A 100%)',
];

function pickTone(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) % CLOTH_TONES.length;
  }
  return CLOTH_TONES[Math.abs(hash) % CLOTH_TONES.length];
}

export default function BookCover({
  src,
  title = 'Untitled Volume',
  author = '',
  className = '',
  style = {},
  compact = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const showImage = Boolean(src && src.trim() && !imgFailed);

  return (
    <div className={`book-cover-frame ${className}`} style={style}>
      {showImage ? (
        <img
          src={src}
          alt={`Cover of ${title}`}
          className="book-cover-img"
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth < 10 || e.currentTarget.naturalHeight < 10) {
              setImgFailed(true);
            }
          }}
        />
      ) : (
        <div
          aria-label={`Cover of ${title}`}
          className="book-cover-fallback"
          style={{
            background: pickTone(title),
            padding: compact ? '0.65rem' : '1rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: compact ? '6px' : '10px',
              border: '1px solid rgba(197, 164, 109, 0.35)',
              borderRadius: '2px',
              pointerEvents: 'none',
            }}
          />
          <div className="d-flex justify-content-between align-items-center" style={{ zIndex: 1 }}>
            <BookOpen size={compact ? 13 : 16} style={{ color: '#C5A46D', opacity: 0.85 }} />
            <span
              className="font-mono-tabular"
              style={{ fontSize: '0.62rem', color: 'rgba(241, 233, 216, 0.55)', letterSpacing: '0.1em' }}
            >
              FOLIO
            </span>
          </div>
          <div style={{ zIndex: 1, paddingInline: '0.2rem' }}>
            <div
              className="font-display"
              style={{
                color: '#F1E9D8',
                fontSize: compact ? '0.78rem' : '0.96rem',
                fontWeight: 600,
                lineHeight: 1.25,
                display: '-webkit-box',
                WebkitLineClamp: compact ? 3 : 4,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {title}
            </div>
            {author && (
              <div
                style={{
                  color: '#C5A46D',
                  fontSize: compact ? '0.65rem' : '0.74rem',
                  marginTop: '0.35rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {author}
              </div>
            )}
          </div>
          <div
            style={{
              height: '1px',
              width: '36%',
              backgroundColor: 'rgba(197, 164, 109, 0.5)',
              zIndex: 1,
            }}
          />
        </div>
      )}
    </div>
  );
}
