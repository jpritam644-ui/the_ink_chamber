import { Loader2 } from 'lucide-react';

const TEXT_THEMES = {
  dark: {
    surface: '#191916',
    border: 'rgba(197, 164, 109, 0.16)',
    text: '#EBE3D3',
    muted: '#9C9486',
  },
  sepia: {
    surface: '#F4ECDC',
    border: 'rgba(120, 92, 54, 0.2)',
    text: '#2E251A',
    muted: '#6E5E49',
  },
  ivory: {
    surface: '#FCFBF7',
    border: 'rgba(40, 36, 30, 0.14)',
    text: '#1E1D1A',
    muted: '#635D53',
  },
};

export default function TextBookViewer({
  content = '',
  loading = false,
  error = '',
  pageNumber = 1,
  totalPages = 1,
  fontSize = 18,
  fontFamily = 'serif',
  readerTheme = 'sepia',
  bookTitle = '',
}) {
  const palette = TEXT_THEMES[readerTheme] || TEXT_THEMES.sepia;
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (loading) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center py-5 gap-3" style={{ minHeight: '60vh' }}>
        <Loader2 size={28} className="spin" style={{ color: 'var(--accent-gold)' }} />
        <div style={{ fontSize: '0.92rem', opacity: 0.8 }}>Loading readable full text…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="d-flex justify-content-center py-5 px-3">
        <div
          className="text-center p-4 rounded"
          style={{
            maxWidth: '460px',
            border: '1px solid rgba(204, 114, 107, 0.5)',
            backgroundColor: 'rgba(204, 114, 107, 0.1)',
          }}
        >
          <div className="fw-semibold mb-1">Text View Unavailable</div>
          <div style={{ fontSize: '0.86rem', opacity: 0.85 }}>{error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="d-flex justify-content-center py-4 px-3" style={{ minHeight: '65vh' }}>
      <article
        className="w-100 rounded"
        style={{
          maxWidth: '720px',
          backgroundColor: palette.surface,
          color: palette.text,
          border: `1px solid ${palette.border}`,
          padding: 'clamp(1.5rem, 4vw, 3.25rem)',
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.25)',
          transition: 'background-color 0.25s ease, color 0.25s ease',
        }}
      >
        <div
          className="d-flex justify-content-between align-items-center mb-4 pb-2"
          style={{
            borderBottom: `1px solid ${palette.border}`,
            fontSize: '0.76rem',
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: palette.muted,
          }}
        >
          <span className="text-truncate pe-2">{bookTitle}</span>
          <span className="font-mono-tabular flex-shrink-0">
            Page {pageNumber} / {totalPages}
          </span>
        </div>

        <div
          style={{
            fontFamily: fontFamily === 'serif' ? '"Cormorant Garamond", "Playfair Display", Georgia, serif' : '"Inter", system-ui, sans-serif',
            fontSize: `${fontSize}px`,
            lineHeight: fontFamily === 'serif' ? 1.72 : 1.65,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {paragraphs.length > 0 ? (
            paragraphs.map((para, idx) => (
              <p key={idx} style={{ marginBottom: '1.15em', textAlign: 'left' }}>
                {para}
              </p>
            ))
          ) : (
            <p style={{ color: palette.muted, fontStyle: 'italic' }}>Blank page.</p>
          )}
        </div>
      </article>
    </div>
  );
}
