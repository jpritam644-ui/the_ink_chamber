import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  bookService,
  journalService,
  goalService,
  statsService,
  extractErrorMessage,
} from '../services/api';
import { useToast } from './ToastContext';

const LibraryContext = createContext(null);
const RECENTLY_VIEWED_KEY = 'ink_chamber_recently_viewed';
const PROFILE_KEY = 'ink_chamber_curator_profile';

export function triggerCompletionConfetti() {
  try {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
      return;
    }
    confetti({
      particleCount: 75,
      spread: 68,
      origin: { y: 0.65 },
      disableForReducedMotion: true,
      colors: ['#C5A46D', '#F1E9D8', '#92774C', '#D4B682'],
    });
  } catch {
    // ignore canvas confetti failures in headless environments
  }
}

export function LibraryProvider({ children }) {
  const { showToast } = useToast();
  const [books, setBooks] = useState([]);
  const [journalEntries, setJournalEntries] = useState([]);
  const [goals, setGoals] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');

  const [recentlyViewedIds, setRecentlyViewedIds] = useState(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [profile, setProfile] = useState(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      return raw
        ? JSON.parse(raw)
        : { name: 'Clara Vance', role: 'Archivist & Reader', motto: 'Nulla dies sine linea' };
    } catch {
      return { name: 'Clara Vance', role: 'Archivist & Reader', motto: 'Nulla dies sine linea' };
    }
  });

  const updateProfile = useCallback((nextProfile) => {
    setProfile(nextProfile);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
    } catch {
      // ignore storage failure
    }
  }, []);

  const refreshAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [booksRes, journalRes, goalsRes, statsRes] = await Promise.all([
        bookService.getAll({ sort: 'newest' }),
        journalService.getAll(),
        goalService.getAll(),
        statsService.getOverview(),
      ]);
      setBooks(booksRes.books || []);
      setJournalEntries(journalRes.entries || []);
      setGoals(goalsRes.goals || []);
      setStats(statsRes);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Failed to load library records.');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const recordViewedBook = useCallback((bookId) => {
    if (!bookId) return;
    const nowIso = new Date().toISOString();
    setBooks((prev) =>
      prev.map((b) => (b._id === bookId ? { ...b, lastViewedAt: nowIso } : b))
    );
    setRecentlyViewedIds((prev) => {
      const next = [bookId, ...prev.filter((id) => id !== bookId)].slice(0, 6);
      try {
        localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
    bookService.markViewed(bookId).catch(() => {
      // keep optimistic local viewed state if request fails
    });
  }, []);

  const clearRecentlyViewed = useCallback(async () => {
    setRecentlyViewedIds([]);
    setBooks((prev) => prev.map((b) => ({ ...b, lastViewedAt: null })));
    try {
      localStorage.removeItem(RECENTLY_VIEWED_KEY);
    } catch {
      // ignore storage error
    }
    await bookService.clearViewed();
    showToast('Recently viewed shelf cleared.', 'info');
  }, [showToast]);

  const createBook = useCallback(async (payload) => {
    const res = await bookService.create(payload);
    if (res.book?.status === 'Completed') {
      triggerCompletionConfetti();
    }
    await refreshAll({ silent: true });
    showToast(`Added "${res.book.title}" to your library.`);
    return res.book;
  }, [refreshAll, showToast]);

  const updateBook = useCallback(async (id, payload, { silent = false } = {}) => {
    const res = await bookService.update(id, payload);
    if (res.autoCompleted) {
      triggerCompletionConfetti();
      showToast(`Congratulations — "${res.book.title}" marked as Completed.`);
    } else if (!silent) {
      showToast(`Updated "${res.book.title}".`);
    }
    await refreshAll({ silent: true });
    return res.book;
  }, [refreshAll, showToast]);

  const deleteBook = useCallback(async (id, title) => {
    await bookService.remove(id);
    setRecentlyViewedIds((prev) => prev.filter((item) => item !== id));
    await refreshAll({ silent: true });
    showToast(title ? `Removed "${title}" from library.` : 'Book removed from library.');
  }, [refreshAll, showToast]);

  const createJournalEntry = useCallback(async (payload) => {
    const res = await journalService.create(payload);
    await refreshAll({ silent: true });
    showToast(`Saved ${res.entry.type.toLowerCase()} to Reading Journal.`);
    return res.entry;
  }, [refreshAll, showToast]);

  const updateJournalEntry = useCallback(async (id, payload) => {
    const res = await journalService.update(id, payload);
    await refreshAll({ silent: true });
    showToast('Updated journal entry.');
    return res.entry;
  }, [refreshAll, showToast]);

  const deleteJournalEntry = useCallback(async (id) => {
    await journalService.remove(id);
    await refreshAll({ silent: true });
    showToast('Deleted journal entry.');
  }, [refreshAll, showToast]);

  const createGoal = useCallback(async (payload) => {
    const res = await goalService.create(payload);
    await refreshAll({ silent: true });
    showToast(`Created ${res.goal.year} reading goal.`);
    return res.goal;
  }, [refreshAll, showToast]);

  const updateGoal = useCallback(async (id, payload) => {
    const res = await goalService.update(id, payload);
    await refreshAll({ silent: true });
    showToast(`Updated ${res.goal.year} reading goal.`);
    return res.goal;
  }, [refreshAll, showToast]);

  const deleteGoal = useCallback(async (id, year) => {
    await goalService.remove(id);
    await refreshAll({ silent: true });
    showToast(year ? `Removed ${year} reading goal.` : 'Removed reading goal.');
  }, [refreshAll, showToast]);

  const backendViewedBooks = books
    .filter((b) => Boolean(b.lastViewedAt))
    .sort((a, b) => new Date(b.lastViewedAt) - new Date(a.lastViewedAt));

  const recentlyViewedBooks = (() => {
    const merged = [];
    const seen = new Set();
    for (const b of backendViewedBooks) {
      if (!seen.has(b._id)) {
        seen.add(b._id);
        merged.push(b);
      }
    }
    for (const id of recentlyViewedIds) {
      if (!seen.has(id)) {
        const match = books.find((b) => b._id === id);
        if (match) {
          seen.add(match._id);
          merged.push(match);
        }
      }
    }
    return merged.slice(0, 6);
  })();

  return (
    <LibraryContext.Provider
      value={{
        books,
        journalEntries,
        goals,
        stats,
        loading,
        error,
        globalSearch,
        setGlobalSearch,
        recentlyViewedBooks,
        recordViewedBook,
        clearRecentlyViewed,
        profile,
        updateProfile,
        refreshAll,
        createBook,
        updateBook,
        deleteBook,
        createJournalEntry,
        updateJournalEntry,
        deleteJournalEntry,
        createGoal,
        updateGoal,
        deleteGoal,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}
