import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Feather,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Search,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { bookService, extractErrorMessage, readerService } from '../services/api';
import { useLibrary } from '../context/LibraryContext';
import { useToast } from '../context/ToastContext';
import { JOURNAL_TYPES } from '../utils/bookHelpers';
import {
  formatFileSize,
  mapBookPageToReaderPage,
  mapReaderPageToBookPage,
  paginateBookText,
} from '../utils/readerHelpers';
import PdfCanvasViewer from '../components/PdfCanvasViewer';
import TextBookViewer from '../components/TextBookViewer';

const THEME_OPTIONS = [
  { id: 'dark', label: 'Chamber', bg: '#11110F', text: '#F1E9D8', bar: '#161613' },
  { id: 'sepia', label: 'Sepia', bg: '#EAE0CC', text: '#2C2318', bar: '#E0D4BC' },
  { id: 'ivory', label: 'Ivory', bg: '#F4F2EC', text: '#1C1B18', bar: '#EAE7DF' },
];

export default function ReaderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { updateBook, createJournalEntry } = useLibrary();

  const [book, setBook] = useState(null);
  const [loadingBook, setLoadingBook] = useState(true);
  const [bookError, setBookError] = useState('');

  // Edition discovery state
  const [editions, setEditions] = useState([]);
  const [searchingEditions, setSearchingEditions] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [customQuery, setCustomQuery] = useState('');
  const [editionsOpen, setEditionsOpen] = useState(false);
  const [activeEdition, setActiveEdition] = useState(null);

  // Local PDF upload fallback
  const [localPdfBytes, setLocalPdfBytes] = useState(null);
  const [localPdfName, setLocalPdfName] = useState('');
  const fileInputRef = useRef(null);

  // Reader mode & page state
  const [readerMode, setReaderMode] = useState('pdf'); // 'pdf' | 'text'
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [currentReaderPage, setCurrentReaderPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoom, setZoom] = useState(1);
  const [fitWidth, setFitWidth] = useState(true);
  const [readerTheme, setReaderTheme] = useState(() => {
    try {
      return localStorage.getItem('ink-chamber-reader-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [fontSize, setFontSize] = useState(19);
  const [fontFamily, setFontFamily] = useState('serif');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Text mode content
  const [textPages, setTextPages] = useState([]);
  const [loadingText, setLoadingText] = useState(false);
  const [textError, setTextError] = useState('');
  const [loadedTextKey, setLoadedTextKey] = useState('');

  // Auto-save progress state
  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [lastSavedBookPage, setLastSavedBookPage] = useState(0);
  const saveTimerRef = useRef(null);
  const skipFirstSaveRef = useRef(true);

  // Quick journal note/quote drawer
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteType, setNoteType] = useState('Quote');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const shellRef = useRef(null);
  const mainRef = useRef(null);

  const activePalette = THEME_OPTIONS.find((t) => t.id === readerTheme) || THEME_OPTIONS[0];
  const activeTotalPages = readerMode === 'text' ? Math.max(1, textPages.length) : Math.max(1, pdfPageCount || activeEdition?.estimatedPages || book?.totalPages || 1);

  const pdfStreamUrl = useMemo(() => {
    if (localPdfBytes) return '';
    if (!activeEdition?.identifier || !activeEdition?.filename) return '';
    return readerService.buildStreamUrl(activeEdition.identifier, activeEdition.filename);
  }, [activeEdition, localPdfBytes]);

  useEffect(() => {
    try {
      localStorage.setItem('ink-chamber-reader-theme', readerTheme);
    } catch {
      // ignore storage issues
    }
  }, [readerTheme]);

  // Run free PDF search on Internet Archive
  const runEditionSearch = useCallback(async (title, author, autoSelectFirst = false) => {
    const cleanTitle = (title || '').trim();
    const cleanAuthor = (author || '').trim();
    if (!cleanTitle && !cleanAuthor) return;

    setSearchingEditions(true);
    setSearchError('');
    try {
      const res = await readerService.searchPdfs({ title: cleanTitle, author: cleanAuthor, limit: 6 });
      const found = Array.isArray(res.editions) ? res.editions : [];
      setEditions(found);
      if (autoSelectFirst && found.length > 0) {
        setActiveEdition(found[0]);
      } else if (found.length === 0) {
        setSearchError(
          'No free public-domain PDF was found online for this title. You can search with a simpler title or open a local PDF file from your device.'
        );
      }
    } catch (err) {
      setSearchError(extractErrorMessage(err, 'Unable to search online free PDFs right now.'));
    } finally {
      setSearchingEditions(false);
    }
  }, []);

  // Load book metadata from library database
  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoadingBook(true);
      setBookError('');
      try {
        const res = await bookService.getById(id);
        if (cancelled) return;
        const loadedBook = res.book;
        setBook(loadedBook);
        setCustomQuery(loadedBook.title || '');
        setLastSavedBookPage(Number(loadedBook.currentPage || 0));

        const rs = loadedBook.readerSource;
        if (rs && rs.provider === 'internet-archive' && rs.identifier && rs.filename) {
          setActiveEdition({
            provider: 'internet-archive',
            identifier: rs.identifier,
            filename: rs.filename,
            textFilename: rs.textFilename || '',
            title: rs.title || loadedBook.title,
            estimatedPages: rs.totalPdfPages || loadedBook.totalPages,
          });
          setReaderMode(rs.lastMode === 'text' && rs.textFilename ? 'text' : 'pdf');
          const resumePage = rs.lastPdfPage && rs.lastPdfPage > 0 ? rs.lastPdfPage : 1;
          skipFirstSaveRef.current = true;
          setCurrentReaderPage(resumePage);
          setPageInput(String(resumePage));
          // Also quietly populate alternative editions in background
          runEditionSearch(loadedBook.title, loadedBook.author, false);
        } else {
          // Automatically discover a free public-domain PDF for this book
          await runEditionSearch(loadedBook.title, loadedBook.author, true);
        }
      } catch (err) {
        if (!cancelled) {
          setBookError(extractErrorMessage(err, 'Could not load this book from your library.'));
        }
      } finally {
        if (!cancelled) setLoadingBook(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [id, runEditionSearch]);

  // Fetch plain text lazily when switching to Reflowable Text mode
  useEffect(() => {
    if (readerMode !== 'text') return;
    if (!activeEdition?.identifier || !activeEdition?.textFilename) return;
    const key = `${activeEdition.identifier}/${activeEdition.textFilename}`;
    if (loadedTextKey === key && textPages.length > 0) return;

    let cancelled = false;
    setLoadingText(true);
    setTextError('');
    readerService
      .getText(activeEdition.identifier, activeEdition.textFilename)
      .then((res) => {
        if (cancelled) return;
        const pages = paginateBookText(res.content || '', 1900);
        setTextPages(pages);
        setLoadedTextKey(key);
        const mapped = mapBookPageToReaderPage(book?.currentPage || 0, book?.totalPages || pages.length, pages.length);
        setCurrentReaderPage((prev) => (prev > pages.length ? mapped : prev));
      })
      .catch((err) => {
        if (!cancelled) {
          setTextError(extractErrorMessage(err, 'Unable to load text view for this edition.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingText(false);
      });

    return () => {
      cancelled = true;
    };
  }, [readerMode, activeEdition, loadedTextKey, textPages.length, book?.currentPage, book?.totalPages]);

  // Save reading progress to backend database
  const persistProgress = useCallback(
    async (pageNum, totalReaderPages, { silent = true } = {}) => {
      if (!book?._id) return;
      if (!activeEdition && !localPdfBytes) return;
      if (!totalReaderPages || totalReaderPages < 1) return;

      const mappedBookPage = mapReaderPageToBookPage(pageNum, totalReaderPages, book.totalPages);
      setSaveState('saving');

      try {
        const readerSourcePayload = localPdfBytes
          ? {
              provider: 'local-pdf',
              identifier: '',
              filename: localPdfName || 'local.pdf',
              textFilename: '',
              title: localPdfName || book.title,
              totalPdfPages: totalReaderPages,
              lastPdfPage: pageNum,
              lastMode: 'pdf',
              lastReadAt: new Date().toISOString(),
            }
          : {
              provider: 'internet-archive',
              identifier: activeEdition.identifier,
              filename: activeEdition.filename,
              textFilename: activeEdition.textFilename || '',
              title: activeEdition.title || book.title,
              totalPdfPages: totalReaderPages,
              lastPdfPage: pageNum,
              lastMode: readerMode,
              lastReadAt: new Date().toISOString(),
            };

        const updated = await updateBook(
          book._id,
          {
            currentPage: mappedBookPage,
            readerSource: readerSourcePayload,
          },
          { silent }
        );
        if (updated) {
          setBook(updated);
          setLastSavedBookPage(updated.currentPage);
          setSaveState('saved');
          if (!silent) {
            showToast(`Saved progress: Page ${pageNum} of ${totalReaderPages} (${updated.progress?.percentage ?? 0}%).`);
          }
        }
      } catch {
        setSaveState('error');
        if (!silent) showToast('Could not save reading progress.', 'error');
      }
    },
    [book, activeEdition, localPdfBytes, localPdfName, readerMode, updateBook, showToast]
  );

  // Debounced auto-save when turning pages
  useEffect(() => {
    const ready = (readerMode === 'pdf' && pdfPageCount > 0) || (readerMode === 'text' && textPages.length > 0);
    if (!ready || !book) return;
    if (skipFirstSaveRef.current) {
      skipFirstSaveRef.current = false;
      return;
    }

    const total = readerMode === 'text' ? textPages.length : pdfPageCount;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveState('saving');
    saveTimerRef.current = setTimeout(() => {
      persistProgress(currentReaderPage, total, { silent: true });
    }, 900);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [currentReaderPage, pdfPageCount, textPages.length, readerMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToPage(currentReaderPage + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(currentReaderPage - 1);
      } else if (e.key === 'Escape') {
        setEditionsOpen(false);
        setNoteOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function goToPage(nextPage) {
    const safe = Math.max(1, Math.min(activeTotalPages, Math.floor(Number(nextPage) || 1)));
    setCurrentReaderPage(safe);
    setPageInput(String(safe));
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handlePdfLoaded({ numPages }) {
    setPdfPageCount(numPages);
    const rs = book?.readerSource;
    const sameEdition =
      activeEdition && rs?.identifier === activeEdition.identifier && rs?.filename === activeEdition.filename;
    const targetPage = sameEdition && rs?.lastPdfPage
      ? Math.max(1, Math.min(numPages, rs.lastPdfPage))
      : mapBookPageToReaderPage(book?.currentPage || 0, book?.totalPages || numPages, numPages);
    skipFirstSaveRef.current = true;
    setCurrentReaderPage(targetPage);
    setPageInput(String(targetPage));
  }

  function handleSelectEdition(edition) {
    setLocalPdfBytes(null);
    setLocalPdfName('');
    setLoadedTextKey('');
    setTextPages([]);
    setPdfPageCount(0);
    setActiveEdition(edition);
    setReaderMode('pdf');
    setEditionsOpen(false);
    skipFirstSaveRef.current = true;
    setCurrentReaderPage(1);
    setPageInput('1');
  }

  async function handleLocalFilePick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('Please select a PDF file (.pdf).', 'error');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      setActiveEdition(null);
      setLocalPdfBytes(new Uint8Array(buf));
      setLocalPdfName(file.name);
      setReaderMode('pdf');
      setPdfPageCount(0);
      setEditionsOpen(false);
      skipFirstSaveRef.current = true;
      setCurrentReaderPage(1);
      setPageInput('1');
      showToast(`Loaded “${file.name}” — page progress saves to your library.`);
    } catch {
      showToast('Could not read the selected PDF file.', 'error');
    }
    e.target.value = '';
  }

  async function handleSyncBookPageCount() {
    if (!book || pdfPageCount < 1) return;
    const updated = await updateBook(book._id, {
      totalPages: pdfPageCount,
      currentPage: Math.min(pdfPageCount, currentReaderPage),
      readerSource: {
        provider: localPdfBytes ? 'local-pdf' : 'internet-archive',
        identifier: activeEdition?.identifier || '',
        filename: activeEdition?.filename || localPdfName || '',
        textFilename: activeEdition?.textFilename || '',
        title: activeEdition?.title || localPdfName || book.title,
        totalPdfPages: pdfPageCount,
        lastPdfPage: currentReaderPage,
        lastMode: 'pdf',
        lastReadAt: new Date().toISOString(),
      },
    });
    if (updated) {
      setBook(updated);
      setLastSavedBookPage(updated.currentPage);
      showToast(`Synced book length to ${pdfPageCount} PDF pages.`);
    }
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await (shellRef.current?.requestFullscreen?.() || document.documentElement.requestFullscreen());
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore unsupported fullscreen
    }
  }

  async function handleSaveJournalNote(e) {
    e.preventDefault();
    if (!noteContent.trim() || !book) return;
    setSavingNote(true);
    try {
      const mappedPage = mapReaderPageToBookPage(currentReaderPage, activeTotalPages, book.totalPages);
      await createJournalEntry({
        bookId: book._id,
        type: noteType,
        content: noteContent.trim(),
        pageNumber: mappedPage,
      });
      setNoteContent('');
      setNoteOpen(false);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not save journal entry.'), 'error');
    } finally {
      setSavingNote(false);
    }
  }

  const pctComplete = activeTotalPages > 0 ? Math.round((currentReaderPage / activeTotalPages) * 1000) / 10 : 0;

  if (loadingBook) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100 gap-3"
        style={{ backgroundColor: activePalette.bg, color: activePalette.text }}
      >
        <Loader2 size={32} className="spin" style={{ color: 'var(--accent-gold)' }} />
        <div className="font-display" style={{ fontSize: '1.2rem' }}>Preparing Reading Chamber…</div>
      </div>
    );
  }

  if (bookError || !book) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center min-vh-100 p-4 text-center"
        style={{ backgroundColor: activePalette.bg, color: activePalette.text }}
      >
        <BookOpen size={36} className="mb-3" style={{ color: 'var(--accent-gold)' }} />
        <h1 className="h3 font-display mb-2">Volume Not Found</h1>
        <p style={{ opacity: 0.78, maxWidth: '46ch' }}>{bookError || 'This book could not be opened.'}</p>
        <Link to="/library" className="btn-gold mt-2">
          Return to My Library
        </Link>
      </div>
    );
  }

  const hasReadableSource = Boolean(pdfStreamUrl || localPdfBytes);
  const iconBtnStyle = {
    width: '32px',
    height: '32px',
    backgroundColor: 'transparent',
    color: activePalette.text,
    borderColor: readerTheme === 'dark' ? 'rgba(197,164,109,0.28)' : 'rgba(60,46,28,0.26)',
  };
  const ghostBtnStyle = {
    fontSize: '0.76rem',
    backgroundColor: 'transparent',
    color: activePalette.text,
    borderColor: readerTheme === 'dark' ? 'rgba(197,164,109,0.32)' : 'rgba(60,46,28,0.28)',
  };

  const goldAccent = readerTheme === 'dark' ? '#C5A46D' : '#8A6932';
  const sliderTrackBg =
    readerTheme === 'dark'
      ? `linear-gradient(to right, #C5A46D ${pctComplete}%, rgba(197,164,109,0.22) ${pctComplete}%)`
      : `linear-gradient(to right, #8A6932 ${pctComplete}%, rgba(60,46,28,0.18) ${pctComplete}%)`;

  return (
    <div
      ref={shellRef}
      className="d-flex flex-column"
      style={{
        height: '100dvh',
        overflow: 'hidden',
        backgroundColor: activePalette.bg,
        color: activePalette.text,
        transition: 'background-color 0.25s ease, color 0.25s ease',
      }}
    >
      {/* Minimal Reading Header */}
      <header
        className="flex-shrink-0 px-3 py-2 d-flex flex-wrap align-items-center justify-content-between gap-2"
        style={{
          backgroundColor: activePalette.bar,
          borderBottom: readerTheme === 'dark' ? '1px solid rgba(197, 164, 109, 0.2)' : '1px solid rgba(60, 46, 28, 0.18)',
          zIndex: 30,
        }}
      >
        <div className="d-flex align-items-center gap-2 min-w-0 flex-grow-1" style={{ flexBasis: '220px' }}>
          <button
            type="button"
            className="btn-icon-square flex-shrink-0"
            style={{ ...iconBtnStyle, width: '34px', height: '34px' }}
            aria-label="Back to book details"
            title="Back to book details"
            onClick={() => navigate(`/books/${book._id}`)}
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0">
            <div
              className="font-display fw-semibold text-truncate"
              style={{ fontSize: '1.02rem', lineHeight: 1.2, color: activePalette.text }}
            >
              {book.title}
            </div>
            <div className="text-truncate" style={{ fontSize: '0.73rem', opacity: 0.78, color: activePalette.text }}>
              {book.author}
              {localPdfName ? ` · Local: ${localPdfName}` : activeEdition ? ' · Free Public PDF' : ''}
            </div>
          </div>
        </div>

        {/* Center Reading Controls */}
        <div className="d-flex flex-wrap align-items-center gap-2">
          {activeEdition?.textFilename && !localPdfBytes && (
            <div
              className="d-inline-flex rounded p-0"
              style={{ border: `1px solid ${ghostBtnStyle.borderColor}`, overflow: 'hidden' }}
            >
              <button
                type="button"
                onClick={() => setReaderMode('pdf')}
                className="border-0 px-2 py-1 d-inline-flex align-items-center gap-1"
                style={{
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  backgroundColor: readerMode === 'pdf' ? '#C5A46D' : 'transparent',
                  color: readerMode === 'pdf' ? '#14120E' : activePalette.text,
                  fontWeight: 600,
                }}
              >
                <Layers size={13} />
                PDF
              </button>
              <button
                type="button"
                onClick={() => setReaderMode('text')}
                className="border-0 px-2 py-1 d-inline-flex align-items-center gap-1"
                style={{
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  backgroundColor: readerMode === 'text' ? '#C5A46D' : 'transparent',
                  color: readerMode === 'text' ? '#14120E' : activePalette.text,
                  fontWeight: 600,
                }}
              >
                <FileText size={13} />
                Text
              </button>
            </div>
          )}

          {readerMode === 'pdf' && hasReadableSource && (
            <div className="d-none d-md-inline-flex align-items-center gap-1">
              <button
                type="button"
                aria-label="Zoom out"
                className="btn-icon-square"
                style={iconBtnStyle}
                onClick={() => {
                  setFitWidth(true);
                  setZoom((z) => Math.max(0.6, Math.round((z - 0.15) * 100) / 100));
                }}
              >
                <ZoomOut size={14} />
              </button>
              <span className="font-mono-tabular px-1" style={{ fontSize: '0.75rem', minWidth: '42px', textAlign: 'center', color: activePalette.text }}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                className="btn-icon-square"
                style={iconBtnStyle}
                onClick={() => {
                  setFitWidth(true);
                  setZoom((z) => Math.min(2.2, Math.round((z + 0.15) * 100) / 100));
                }}
              >
                <ZoomIn size={14} />
              </button>
            </div>
          )}

          {readerMode === 'text' && (
            <div className="d-inline-flex align-items-center gap-1">
              <button
                type="button"
                aria-label="Decrease font size"
                className="btn-icon-square"
                style={iconBtnStyle}
                onClick={() => setFontSize((s) => Math.max(14, s - 1))}
              >
                <Minus size={13} />
              </button>
              <span className="font-mono-tabular" style={{ fontSize: '0.74rem', minWidth: '30px', textAlign: 'center', color: activePalette.text }}>
                {fontSize}
              </span>
              <button
                type="button"
                aria-label="Increase font size"
                className="btn-icon-square"
                style={iconBtnStyle}
                onClick={() => setFontSize((s) => Math.min(28, s + 1))}
              >
                <Plus size={13} />
              </button>
              <button
                type="button"
                className="btn-chamber-ghost py-1 px-2"
                style={ghostBtnStyle}
                onClick={() => setFontFamily((f) => (f === 'serif' ? 'sans' : 'serif'))}
              >
                {fontFamily === 'serif' ? 'Serif' : 'Sans'}
              </button>
            </div>
          )}

          <select
            aria-label="Reading theme"
            className="form-select form-select-sm d-none d-sm-block"
            style={{
              width: '108px',
              backgroundColor: 'transparent',
              color: activePalette.text,
              borderColor: ghostBtnStyle.borderColor,
              fontSize: '0.76rem',
            }}
            value={readerTheme}
            onChange={(e) => setReaderTheme(e.target.value)}
          >
            {THEME_OPTIONS.map((t) => (
              <option key={t.id} value={t.id} style={{ color: '#11110F' }}>
                {t.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn-chamber-ghost py-1 px-2"
            style={ghostBtnStyle}
            onClick={() => setEditionsOpen((v) => !v)}
          >
            <Search size={13} />
            <span className="d-none d-md-inline">Editions</span>
          </button>

          <button
            type="button"
            className="btn-chamber-ghost py-1 px-2"
            style={ghostBtnStyle}
            onClick={() => setNoteOpen((v) => !v)}
            aria-label="Save note or quote"
          >
            <Feather size={13} />
            <span className="d-none d-md-inline">Note</span>
          </button>

          <button
            type="button"
            aria-label="Toggle fullscreen"
            className="btn-icon-square d-none d-sm-inline-flex"
            style={iconBtnStyle}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="d-none"
        onChange={handleLocalFilePick}
      />

      {/* Editions & Custom PDF Drawer */}
      {editionsOpen && (
        <div
          className="px-3 py-3"
          style={{
            backgroundColor: activePalette.bar,
            borderBottom: '1px solid rgba(197, 164, 109, 0.25)',
          }}
        >
          <div className="container-fluid" style={{ maxWidth: '1040px' }}>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div className="fw-semibold font-display" style={{ fontSize: '1.05rem' }}>
                Free Online PDF Editions &amp; Local File
              </div>
              <button
                type="button"
                className="btn-icon-square"
                style={{ width: '30px', height: '30px', color: activePalette.text }}
                onClick={() => setEditionsOpen(false)}
                aria-label="Close editions panel"
              >
                <X size={14} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runEditionSearch(customQuery, '', false);
              }}
              className="d-flex flex-wrap gap-2 mb-3"
            >
              <input
                type="search"
                className="form-control chamber-input flex-grow-1"
                style={{ minWidth: '220px' }}
                placeholder="Search free PDFs on Internet Archive..."
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
              />
              <button type="submit" className="btn-gold" disabled={searchingEditions}>
                {searchingEditions ? <Loader2 size={14} className="spin" /> : <Search size={14} />}
                Search PDFs
              </button>
              <button
                type="button"
                className="btn-chamber-ghost"
                style={{ color: activePalette.text, borderColor: 'rgba(197,164,109,0.35)' }}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                Open Local PDF
              </button>
              {pdfPageCount > 0 && pdfPageCount !== book.totalPages && (
                <button
                  type="button"
                  className="btn-chamber-ghost"
                  style={{ color: '#C5A46D', borderColor: 'rgba(197,164,109,0.45)' }}
                  onClick={handleSyncBookPageCount}
                >
                  Sync {pdfPageCount} Pages to Book
                </button>
              )}
            </form>

            {searchingEditions ? (
              <div className="d-flex align-items-center gap-2 py-2" style={{ fontSize: '0.86rem', opacity: 0.8 }}>
                <Loader2 size={15} className="spin" style={{ color: '#C5A46D' }} />
                Searching Internet Archive for free public-domain PDFs…
              </div>
            ) : editions.length > 0 ? (
              <div className="row g-2">
                {editions.map((ed) => {
                  const selected =
                    !localPdfBytes &&
                    activeEdition?.identifier === ed.identifier &&
                    activeEdition?.filename === ed.filename;
                  return (
                    <div key={`${ed.identifier}/${ed.filename}`} className="col-md-6">
                      <button
                        type="button"
                        onClick={() => handleSelectEdition(ed)}
                        className="w-100 text-start p-2 px-3 rounded d-flex justify-content-between align-items-center gap-2"
                        style={{
                          cursor: 'pointer',
                          backgroundColor: selected ? 'rgba(197,164,109,0.16)' : 'rgba(255,255,255,0.03)',
                          border: selected ? '1px solid #C5A46D' : '1px solid rgba(197,164,109,0.2)',
                          color: activePalette.text,
                        }}
                      >
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate" style={{ fontSize: '0.86rem' }}>
                            {ed.title}
                          </div>
                          <div className="font-mono-tabular text-truncate" style={{ fontSize: '0.73rem', opacity: 0.72 }}>
                            {ed.author || 'Internet Archive'}
                            {ed.year ? ` · ${ed.year}` : ''}
                            {ed.estimatedPages ? ` · ~${ed.estimatedPages}p` : ''}
                            {ed.fileSize ? ` · ${formatFileSize(ed.fileSize)}` : ''}
                            {ed.textFilename ? ' · PDF + Text' : ' · PDF'}
                          </div>
                        </div>
                        {selected && <Check size={16} style={{ color: '#C5A46D', flexShrink: 0 }} />}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              searchError && <div style={{ fontSize: '0.84rem', opacity: 0.8 }}>{searchError}</div>
            )}
          </div>
        </div>
      )}

      {/* Quick Journal Note / Quote Drawer */}
      {noteOpen && (
        <div
          className="px-3 py-3"
          style={{
            backgroundColor: activePalette.bar,
            borderBottom: '1px solid rgba(197, 164, 109, 0.25)',
          }}
        >
          <form onSubmit={handleSaveJournalNote} className="container-fluid" style={{ maxWidth: '720px' }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="font-display fw-semibold" style={{ fontSize: '0.98rem' }}>
                Save {noteType} from Page {currentReaderPage}
              </div>
              <button
                type="button"
                className="btn-icon-square"
                style={{ width: '28px', height: '28px', color: activePalette.text }}
                onClick={() => setNoteOpen(false)}
                aria-label="Close note drawer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="d-flex gap-2 mb-2">
              {JOURNAL_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNoteType(t)}
                  className={noteType === t ? 'btn-gold py-1 px-3' : 'btn-chamber-ghost py-1 px-3'}
                  style={{ fontSize: '0.78rem' }}
                >
                  {t}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              className="form-control chamber-input mb-2"
              placeholder={
                noteType === 'Quote'
                  ? 'Paste or type a memorable quote from this page…'
                  : 'Write your reading note or reflection…'
              }
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
            />
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn-chamber-ghost py-1 px-3" onClick={() => setNoteOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-gold py-1 px-3" disabled={savingNote || !noteContent.trim()}>
                {savingNote ? 'Saving…' : `Save ${noteType}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Reading Area */}
      <main ref={mainRef} className="flex-grow-1 overflow-auto" style={{ minHeight: 0 }}>
        {searchingEditions && !hasReadableSource ? (
          <div className="d-flex flex-column align-items-center justify-content-center py-5 gap-3" style={{ minHeight: '65vh' }}>
            <Loader2 size={32} className="spin" style={{ color: '#C5A46D' }} />
            <div className="font-display" style={{ fontSize: '1.18rem' }}>Searching free online PDFs…</div>
            <div style={{ fontSize: '0.86rem', opacity: 0.72 }}>Checking Internet Archive for unrestricted editions of “{book.title}”</div>
          </div>
        ) : !hasReadableSource ? (
          <div className="d-flex flex-column align-items-center justify-content-center py-5 px-3 text-center" style={{ minHeight: '65vh' }}>
            <div
              className="d-inline-flex align-items-center justify-content-center mb-3"
              style={{
                width: '58px',
                height: '58px',
                borderRadius: '14px',
                backgroundColor: 'rgba(197, 164, 109, 0.14)',
                color: '#C5A46D',
              }}
            >
              <BookOpen size={26} />
            </div>
            <h2 className="h3 font-display mb-2">No Free Online PDF Found</h2>
            <p className="mb-4" style={{ maxWidth: '52ch', opacity: 0.78, fontSize: '0.92rem' }}>
              {searchError ||
                'Copyrighted or newer books are not available as free public PDFs online. You can try another search keyword or open a PDF file directly from your device and still save your reading progress.'}
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <button type="button" className="btn-gold" onClick={() => fileInputRef.current?.click()}>
                <Upload size={15} />
                Open Local PDF File
              </button>
              <button
                type="button"
                className="btn-chamber-ghost"
                style={{ color: activePalette.text, borderColor: 'rgba(197,164,109,0.35)' }}
                onClick={() => setEditionsOpen(true)}
              >
                <Search size={15} />
                Search Free Editions
              </button>
              <Link
                to={`/books/${book._id}`}
                className="btn-chamber-ghost"
                style={{ color: activePalette.text, borderColor: 'rgba(197,164,109,0.35)' }}
              >
                Back to Book
              </Link>
            </div>
          </div>
        ) : readerMode === 'text' && activeEdition?.textFilename ? (
          <TextBookViewer
            content={textPages[currentReaderPage - 1] || ''}
            loading={loadingText}
            error={textError}
            pageNumber={currentReaderPage}
            totalPages={Math.max(1, textPages.length)}
            fontSize={fontSize}
            fontFamily={fontFamily}
            readerTheme={readerTheme}
            bookTitle={book.title}
          />
        ) : (
          <PdfCanvasViewer
            src={pdfStreamUrl}
            localData={localPdfBytes}
            pageNumber={currentReaderPage}
            zoom={zoom}
            fitWidth={fitWidth}
            readerTheme={readerTheme}
            onDocumentLoaded={handlePdfLoaded}
          />
        )}
      </main>

      {/* Bottom Progress & Auto-Save Footer */}
      {hasReadableSource && (
        <footer
          className="flex-shrink-0 px-3 py-2"
          style={{
            backgroundColor: activePalette.bar,
            borderTop: readerTheme === 'dark' ? '1px solid rgba(197, 164, 109, 0.2)' : '1px solid rgba(60, 46, 28, 0.18)',
            zIndex: 30,
          }}
        >
          <div className="container-fluid" style={{ maxWidth: '1040px' }}>
            <div className="d-flex align-items-center gap-3 mb-2">
              <input
                type="range"
                aria-label="Jump to reading page"
                min={1}
                max={activeTotalPages}
                value={Math.min(activeTotalPages, currentReaderPage)}
                onChange={(e) => goToPage(Number(e.target.value))}
                className="chamber-range flex-grow-1"
                style={{
                  background: sliderTrackBg,
                  '--range-accent': goldAccent,
                  '--range-thumb-ring': activePalette.bar,
                }}
              />
              <span className="font-mono-tabular fw-semibold flex-shrink-0" style={{ fontSize: '0.8rem', color: goldAccent }}>
                {pctComplete}%
              </span>
            </div>

            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn-chamber-ghost py-1 px-2"
                  style={{ ...ghostBtnStyle, fontSize: '0.8rem' }}
                  disabled={currentReaderPage <= 1}
                  onClick={() => goToPage(currentReaderPage - 1)}
                >
                  <ChevronLeft size={15} />
                  Prev
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    goToPage(Number(pageInput));
                  }}
                  className="d-inline-flex align-items-center gap-1"
                >
                  <span style={{ fontSize: '0.78rem', opacity: 0.78 }}>Page</span>
                  <input
                    type="number"
                    aria-label="Current reader page"
                    min={1}
                    max={activeTotalPages}
                    className="form-control form-control-sm font-mono-tabular text-center"
                    style={{
                      width: '62px',
                      backgroundColor: 'transparent',
                      color: activePalette.text,
                      borderColor: ghostBtnStyle.borderColor,
                    }}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                  />
                  <span className="font-mono-tabular" style={{ fontSize: '0.78rem', opacity: 0.78 }}>
                    / {activeTotalPages}
                  </span>
                </form>

                <button
                  type="button"
                  className="btn-chamber-ghost py-1 px-2"
                  style={{ ...ghostBtnStyle, fontSize: '0.8rem' }}
                  disabled={currentReaderPage >= activeTotalPages}
                  onClick={() => goToPage(currentReaderPage + 1)}
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              </div>

              <div className="d-flex align-items-center gap-2">
                <span className="font-mono-tabular" style={{ fontSize: '0.74rem', opacity: 0.78 }}>
                  {saveState === 'saving'
                    ? 'Saving progress…'
                    : saveState === 'error'
                      ? 'Save failed'
                      : saveState === 'saved'
                        ? `Saved (p. ${lastSavedBookPage}/${book.totalPages})`
                        : `Progress p. ${book.currentPage}/${book.totalPages}`}
                </span>
                <button
                  type="button"
                  className="btn-gold py-1 px-3"
                  style={{ fontSize: '0.78rem' }}
                  disabled={saveState === 'saving'}
                  onClick={() => persistProgress(currentReaderPage, activeTotalPages, { silent: false })}
                >
                  Save Progress
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
