import { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { AlertCircle, Loader2 } from 'lucide-react';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const CANVAS_FILTERS = {
  dark: 'invert(0.89) hue-rotate(180deg) sepia(0.18) contrast(0.96)',
  sepia: 'sepia(0.32) brightness(0.96) contrast(0.98)',
  ivory: 'none',
};

export default function PdfCanvasViewer({
  src,
  localData = null,
  pageNumber = 1,
  zoom = 1,
  fitWidth = true,
  readerTheme = 'sepia',
  onDocumentLoaded,
  onError,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [containerWidth, setContainerWidth] = useState(820);

  // Track available container width for crisp responsive Fit-Width rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(280, Math.min(980, el.clientWidth - 24));
      setContainerWidth(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load PDF document from proxied URL or local ArrayBuffer/Uint8Array
  useEffect(() => {
    let cancelled = false;
    let loadingTask = null;
    let activeDoc = null;

    setLoadingDoc(true);
    setLoadError('');
    setPdfDoc(null);

    if (!src && !localData) {
      setLoadingDoc(false);
      return;
    }

    try {
      const commonOptions = {
        wasmUrl: '/pdfjs/wasm/',
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
      };
      const source = localData
        ? { ...commonOptions, data: localData.slice(0) }
        : {
            ...commonOptions,
            url: src,
            disableAutoFetch: false,
            disableStream: false,
          };

      loadingTask = getDocument(source);
      loadingTask.promise
        .then((doc) => {
          if (cancelled) {
            if (typeof doc?.destroy === 'function') Promise.resolve(doc.destroy()).catch(() => {});
            return;
          }
          activeDoc = doc;
          setPdfDoc(doc);
          setLoadingDoc(false);
          if (onDocumentLoaded) {
            onDocumentLoaded({ numPages: doc.numPages });
          }
        })
        .catch((err) => {
          if (cancelled) return;
          const msg =
            err?.name === 'InvalidPDFException'
              ? 'This file could not be parsed as a valid PDF.'
              : 'Could not load this PDF edition. Try switching editions or opening a local PDF.';
          setLoadError(msg);
          setLoadingDoc(false);
          if (onError) onError(msg);
        });
    } catch {
      if (!cancelled) {
        const msg = 'Unable to initialize PDF viewer for this file.';
        setLoadError(msg);
        setLoadingDoc(false);
        if (onError) onError(msg);
      }
    }

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        Promise.resolve(loadingTask.destroy()).catch(() => {});
      }
      if (activeDoc && typeof activeDoc.destroy === 'function') {
        Promise.resolve(activeDoc.destroy()).catch(() => {});
      }
    };
  }, [src, localData]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render active page onto HiDPI canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    const safePage = Math.max(1, Math.min(pdfDoc.numPages, Math.floor(Number(pageNumber) || 1)));
    setRenderingPage(true);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    pdfDoc
      .getPage(safePage)
      .then((page) => {
        if (cancelled || !canvasRef.current) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const computedScale = fitWidth
          ? (containerWidth / baseViewport.width) * zoom
          : 1.3 * zoom;
        const clampedScale = Math.max(0.45, Math.min(3.0, computedScale));
        const viewport = page.getViewport({ scale: clampedScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const task = page.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        return task.promise;
      })
      .then(() => {
        if (!cancelled) setRenderingPage(false);
      })
      .catch((err) => {
        if (cancelled || err?.name === 'RenderingCancelledException') return;
        setRenderingPage(false);
      });

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNumber, zoom, fitWidth, containerWidth]);

  return (
    <div
      ref={containerRef}
      className="d-flex flex-column align-items-center justify-content-start w-100 py-4 px-2"
      style={{ minHeight: '60vh' }}
    >
      {loadingDoc && (
        <div className="d-flex flex-column align-items-center justify-content-center py-5 gap-3">
          <Loader2 size={30} className="spin" style={{ color: 'var(--accent-gold)' }} />
          <div style={{ fontSize: '0.92rem', opacity: 0.85 }}>Opening book PDF…</div>
        </div>
      )}

      {!loadingDoc && loadError && (
        <div
          role="alert"
          className="text-center p-4 rounded"
          style={{
            maxWidth: '460px',
            border: '1px solid rgba(204, 114, 107, 0.5)',
            backgroundColor: 'rgba(204, 114, 107, 0.1)',
          }}
        >
          <AlertCircle size={24} className="mb-2" style={{ color: '#CC726B' }} />
          <div className="fw-semibold mb-1">Could Not Open PDF</div>
          <div style={{ fontSize: '0.86rem', opacity: 0.85 }}>{loadError}</div>
        </div>
      )}

      {!loadingDoc && !loadError && (
        <div
          className="position-relative"
          style={{
            borderRadius: '4px',
            overflow: 'hidden',
            boxShadow: '0 22px 54px rgba(0, 0, 0, 0.42)',
            backgroundColor: '#fff',
            maxWidth: '100%',
            overflowX: fitWidth && zoom <= 1 ? 'hidden' : 'auto',
          }}
        >
          <canvas
            ref={canvasRef}
            aria-label={`PDF page ${pageNumber}`}
            style={{
              display: 'block',
              filter: CANVAS_FILTERS[readerTheme] || 'none',
              transition: 'filter 0.25s ease',
            }}
          />
          {renderingPage && (
            <div
              className="position-absolute top-0 end-0 m-2 px-2 py-1 rounded d-flex align-items-center gap-1"
              style={{
                backgroundColor: 'rgba(17,17,15,0.72)',
                color: '#F1E9D8',
                fontSize: '0.72rem',
              }}
            >
              <Loader2 size={12} className="spin" />
              Rendering
            </div>
          )}
        </div>
      )}
    </div>
  );
}
