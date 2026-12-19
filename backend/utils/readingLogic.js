export const BOOK_STATUSES = [
  'Want to Read',
  'Currently Reading',
  'Completed',
  'Paused',
  'Dropped',
];

export const JOURNAL_TYPES = ['Note', 'Review', 'Quote'];

export const GENRE_OPTIONS = [
  'Literary Fiction',
  'Dark Academia',
  'Fantasy',
  'Historical Mystery',
  'Speculative Fiction',
  'Classics',
  'Philosophy',
  'Poetry',
  'Biography',
  'Essays',
];

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function sanitizeImageUrl(url) {
  if (url === undefined || url === null) return '';
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return '';
  // Allow relative local paths (/src/assets/...) and safe http(s) URLs only
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function calculateReadingProgress(currentPage, totalPages) {
  const safeTotal = Number.isFinite(Number(totalPages)) && Number(totalPages) > 0
    ? Math.floor(Number(totalPages))
    : 0;
  const rawCurrent = Number.isFinite(Number(currentPage)) ? Math.floor(Number(currentPage)) : 0;
  const safeCurrent = Math.max(0, safeTotal > 0 ? Math.min(rawCurrent, safeTotal) : rawCurrent);

  if (safeTotal <= 0) {
    return {
      percentage: 0,
      currentPage: safeCurrent,
      totalPages: 0,
      remainingPages: 0,
      isCompleted: false,
    };
  }

  const percentage = Math.round((safeCurrent / safeTotal) * 1000) / 10;
  const remainingPages = Math.max(0, safeTotal - safeCurrent);
  const isCompleted = safeCurrent >= safeTotal;

  return {
    percentage,
    currentPage: safeCurrent,
    totalPages: safeTotal,
    remainingPages,
    isCompleted,
  };
}

export function applyProgressRules(existing = {}, updates = {}) {
  const totalPages = updates.totalPages !== undefined
    ? Number(updates.totalPages)
    : Number(existing.totalPages || 0);

  let currentPage = updates.currentPage !== undefined
    ? Number(updates.currentPage)
    : Number(existing.currentPage || 0);

  let status = updates.status !== undefined
    ? updates.status
    : (existing.status || 'Want to Read');

  let startedAt = updates.startedAt !== undefined
    ? updates.startedAt
    : (existing.startedAt || null);

  let completedAt = updates.completedAt !== undefined
    ? updates.completedAt
    : (existing.completedAt || null);

  if (totalPages > 0 && currentPage >= totalPages) {
    currentPage = totalPages;
    status = 'Completed';
    if (!completedAt) {
      completedAt = new Date().toISOString();
    }
    if (!startedAt) {
      startedAt = completedAt;
    }
  } else if (status === 'Completed' && updates.status === 'Completed' && totalPages > 0 && updates.currentPage === undefined) {
    currentPage = totalPages;
    if (!completedAt) {
      completedAt = new Date().toISOString();
    }
    if (!startedAt) {
      startedAt = completedAt;
    }
  } else {
    if (currentPage > 0 && status === 'Want to Read' && updates.status === undefined) {
      status = 'Currently Reading';
    }
    if ((status === 'Currently Reading' || currentPage > 0) && !startedAt) {
      startedAt = new Date().toISOString();
    }
    if (status !== 'Completed') {
      completedAt = updates.completedAt === null ? null : (updates.status ? null : completedAt);
    }
  }

  return {
    totalPages,
    currentPage,
    status,
    startedAt,
    completedAt,
  };
}

export function validateBookPayload(payload, { isPartial = false } = {}) {
  const errors = [];
  if (!isPlainObject(payload)) {
    return { valid: false, errors: ['Request payload must be an object.'], sanitized: null };
  }

  const sanitized = {};

  if (!isPartial || payload.title !== undefined) {
    if (typeof payload.title !== 'string' || !payload.title.trim()) {
      errors.push('Title is required.');
    } else if (payload.title.trim().length > 200) {
      errors.push('Title must be 200 characters or fewer.');
    } else {
      sanitized.title = payload.title.trim();
    }
  }

  if (!isPartial || payload.author !== undefined) {
    if (typeof payload.author !== 'string' || !payload.author.trim()) {
      errors.push('Author is required.');
    } else if (payload.author.trim().length > 140) {
      errors.push('Author must be 140 characters or fewer.');
    } else {
      sanitized.author = payload.author.trim();
    }
  }

  if (payload.description !== undefined) {
    if (typeof payload.description !== 'string') {
      errors.push('Description must be text.');
    } else {
      sanitized.description = payload.description.trim().slice(0, 4000);
    }
  } else if (!isPartial) {
    sanitized.description = '';
  }

  if (payload.isbn !== undefined) {
    if (typeof payload.isbn !== 'string') {
      errors.push('ISBN must be text.');
    } else {
      sanitized.isbn = payload.isbn.trim().slice(0, 32);
    }
  } else if (!isPartial) {
    sanitized.isbn = '';
  }

  if (!isPartial || payload.genre !== undefined) {
    if (payload.genre === undefined || payload.genre === null || String(payload.genre).trim() === '') {
      if (!isPartial) {
        errors.push('Genre is required.');
      }
    } else if (typeof payload.genre !== 'string') {
      errors.push('Genre must be text.');
    } else {
      sanitized.genre = payload.genre.trim().slice(0, 80);
    }
  }

  if (payload.publisher !== undefined) {
    if (typeof payload.publisher !== 'string') {
      errors.push('Publisher must be text.');
    } else {
      sanitized.publisher = payload.publisher.trim().slice(0, 120);
    }
  } else if (!isPartial) {
    sanitized.publisher = '';
  }

  if (payload.publicationYear !== undefined && payload.publicationYear !== '' && payload.publicationYear !== null) {
    const year = Number(payload.publicationYear);
    if (!Number.isInteger(year) || year < 1000 || year > 2100) {
      errors.push('Publication year must be a valid integer between 1000 and 2100.');
    } else {
      sanitized.publicationYear = year;
    }
  } else if (!isPartial) {
    sanitized.publicationYear = null;
  } else if (payload.publicationYear === '' || payload.publicationYear === null) {
    sanitized.publicationYear = null;
  }

  if (!isPartial || payload.totalPages !== undefined) {
    const total = Number(payload.totalPages);
    if (!Number.isInteger(total) || total < 1 || total > 50000) {
      errors.push('Total pages must be a whole number of at least 1.');
    } else {
      sanitized.totalPages = total;
    }
  }

  if (payload.currentPage !== undefined && payload.currentPage !== '' && payload.currentPage !== null) {
    const current = Number(payload.currentPage);
    if (!Number.isInteger(current) || current < 0) {
      errors.push('Current page cannot be negative.');
    } else {
      sanitized.currentPage = current;
    }
  } else if (!isPartial) {
    sanitized.currentPage = 0;
  }

  if (sanitized.totalPages !== undefined && sanitized.currentPage !== undefined && sanitized.currentPage > sanitized.totalPages) {
    errors.push('Current page cannot exceed total pages.');
  }

  if (payload.coverImage !== undefined) {
    const cleanUrl = sanitizeImageUrl(payload.coverImage);
    if (cleanUrl === null) {
      errors.push('Cover image URL must be a valid http(s) URL or local asset path.');
    } else {
      sanitized.coverImage = cleanUrl;
    }
  } else if (!isPartial) {
    sanitized.coverImage = '';
  }

  if (payload.rating !== undefined && payload.rating !== '' && payload.rating !== null) {
    const rating = Number(payload.rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      errors.push('Rating must be between 0 and 5.');
    } else {
      sanitized.rating = Math.round(rating * 2) / 2;
    }
  } else if (!isPartial) {
    sanitized.rating = 0;
  }

  if (payload.status !== undefined) {
    if (typeof payload.status !== 'string' || !BOOK_STATUSES.includes(payload.status)) {
      errors.push(`Status must be one of: ${BOOK_STATUSES.join(', ')}.`);
    } else {
      sanitized.status = payload.status;
    }
  } else if (!isPartial) {
    sanitized.status = 'Want to Read';
  }

  if (payload.startedAt !== undefined) {
    if (payload.startedAt === null || payload.startedAt === '') {
      sanitized.startedAt = null;
    } else {
      const d = new Date(payload.startedAt);
      if (Number.isNaN(d.getTime())) {
        errors.push('Started date is invalid.');
      } else {
        sanitized.startedAt = d.toISOString();
      }
    }
  }

  if (payload.completedAt !== undefined) {
    if (payload.completedAt === null || payload.completedAt === '') {
      sanitized.completedAt = null;
    } else {
      const d = new Date(payload.completedAt);
      if (Number.isNaN(d.getTime())) {
        errors.push('Completed date is invalid.');
      } else {
        sanitized.completedAt = d.toISOString();
      }
    }
  }

  if (payload.readerSource !== undefined) {
    if (payload.readerSource === null) {
      sanitized.readerSource = null;
    } else if (!isPlainObject(payload.readerSource)) {
      errors.push('Reader source must be an object.');
    } else {
      const rs = payload.readerSource;
      const provider = typeof rs.provider === 'string' ? rs.provider.trim().slice(0, 40) : '';
      const allowedProviders = ['', 'internet-archive', 'local-pdf'];
      if (!allowedProviders.includes(provider)) {
        errors.push('Invalid reader source provider.');
      } else {
        const identifier = typeof rs.identifier === 'string' ? rs.identifier.trim().slice(0, 140) : '';
        const filename = typeof rs.filename === 'string' ? rs.filename.trim().slice(0, 220) : '';
        const textFilename = typeof rs.textFilename === 'string' ? rs.textFilename.trim().slice(0, 220) : '';
        const title = typeof rs.title === 'string' ? rs.title.trim().slice(0, 220) : '';
        const safeId = !identifier || /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,139}$/.test(identifier) && !identifier.includes('..');
        const safeFile = !filename || (!filename.includes('/') && !filename.includes('\\') && !filename.includes('..'));
        const safeText = !textFilename || (!textFilename.includes('/') && !textFilename.includes('\\') && !textFilename.includes('..'));

        if (!safeId || !safeFile || !safeText) {
          errors.push('Reader source contains an invalid identifier or filename.');
        } else {
          const totalPdfPages =
            rs.totalPdfPages !== undefined && rs.totalPdfPages !== null && rs.totalPdfPages !== ''
              ? Number(rs.totalPdfPages)
              : null;
          const lastPdfPage =
            rs.lastPdfPage !== undefined && rs.lastPdfPage !== null && rs.lastPdfPage !== ''
              ? Number(rs.lastPdfPage)
              : null;
          const lastMode = rs.lastMode === 'text' ? 'text' : 'pdf';
          let lastReadAt = null;
          if (rs.lastReadAt) {
            const dt = new Date(rs.lastReadAt);
            if (!Number.isNaN(dt.getTime())) lastReadAt = dt.toISOString();
          }

          sanitized.readerSource = {
            provider,
            identifier,
            filename,
            textFilename,
            title,
            totalPdfPages: Number.isInteger(totalPdfPages) && totalPdfPages >= 1 && totalPdfPages <= 50000
              ? totalPdfPages
              : null,
            lastPdfPage: Number.isInteger(lastPdfPage) && lastPdfPage >= 1 && lastPdfPage <= 50000
              ? lastPdfPage
              : null,
            lastMode,
            lastReadAt,
          };
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function validateJournalPayload(payload, { isPartial = false } = {}) {
  const errors = [];
  if (!isPlainObject(payload)) {
    return { valid: false, errors: ['Request payload must be an object.'], sanitized: null };
  }

  const sanitized = {};

  if (!isPartial || payload.bookId !== undefined) {
    if (typeof payload.bookId !== 'string' || !/^[a-f\d]{24}$/i.test(payload.bookId.trim())) {
      errors.push('A valid associated book is required.');
    } else {
      sanitized.bookId = payload.bookId.trim();
    }
  }

  if (!isPartial || payload.type !== undefined) {
    if (typeof payload.type !== 'string' || !JOURNAL_TYPES.includes(payload.type)) {
      errors.push(`Entry type must be one of: ${JOURNAL_TYPES.join(', ')}.`);
    } else {
      sanitized.type = payload.type;
    }
  }

  if (!isPartial || payload.content !== undefined) {
    if (typeof payload.content !== 'string' || !payload.content.trim()) {
      errors.push('Journal content is required.');
    } else if (payload.content.trim().length > 5000) {
      errors.push('Journal content must be 5000 characters or fewer.');
    } else {
      sanitized.content = payload.content.trim();
    }
  }

  if (payload.pageNumber !== undefined && payload.pageNumber !== '' && payload.pageNumber !== null) {
    const pageNum = Number(payload.pageNumber);
    if (!Number.isInteger(pageNum) || pageNum < 0 || pageNum > 50000) {
      errors.push('Page number must be a non-negative whole number.');
    } else {
      sanitized.pageNumber = pageNum;
    }
  } else if (payload.pageNumber === '' || payload.pageNumber === null) {
    sanitized.pageNumber = null;
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function validateGoalPayload(payload, { isPartial = false } = {}) {
  const errors = [];
  if (!isPlainObject(payload)) {
    return { valid: false, errors: ['Request payload must be an object.'], sanitized: null };
  }

  const sanitized = {};

  if (!isPartial || payload.year !== undefined) {
    const year = Number(payload.year);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      errors.push('Goal year must be an integer between 1900 and 2100.');
    } else {
      sanitized.year = year;
    }
  }

  if (!isPartial || payload.targetBooks !== undefined) {
    const target = Number(payload.targetBooks);
    if (!Number.isInteger(target) || target < 1 || target > 1000) {
      errors.push('Target books must be between 1 and 1000.');
    } else {
      sanitized.targetBooks = target;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function calculateReadingStreak(dates = [], referenceDate = new Date()) {
  if (!dates.length) return 0;

  const daySet = new Set();
  for (const raw of dates) {
    if (!raw) continue;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    daySet.add(d.toISOString().slice(0, 10));
  }

  if (daySet.size === 0) return 0;

  const ref = new Date(referenceDate);
  const todayStr = ref.toISOString().slice(0, 10);
  const yesterday = new Date(ref);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  let cursor = null;
  if (daySet.has(todayStr)) {
    cursor = new Date(`${todayStr}T00:00:00.000Z`);
  } else if (daySet.has(yesterdayStr)) {
    cursor = new Date(`${yesterdayStr}T00:00:00.000Z`);
  } else {
    return 0;
  }

  let streak = 0;
  while (cursor) {
    const key = cursor.toISOString().slice(0, 10);
    if (!daySet.has(key)) break;
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function computeRecentReadingDays(dates = [], days = 14, referenceDate = new Date()) {
  const dayCounts = new Map();
  for (const raw of dates) {
    if (!raw) continue;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) continue;
    const key = d.toISOString().slice(0, 10);
    dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
  }

  const result = [];
  const ref = new Date(referenceDate);
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(ref);
    cursor.setUTCDate(cursor.getUTCDate() - offset);
    const key = cursor.toISOString().slice(0, 10);
    const label = cursor.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
    const count = dayCounts.get(key) || 0;
    result.push({
      date: key,
      label,
      active: count > 0,
      count,
    });
  }
  return result;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeLibraryStats(books = [], journalEntries = [], goals = [], targetYear = new Date().getFullYear()) {
  const totalBooks = books.length;
  const currentlyReadingCount = books.filter((b) => b.status === 'Currently Reading').length;
  const completedBooks = books.filter((b) => b.status === 'Completed');
  const completedCount = completedBooks.length;
  const wantToReadCount = books.filter((b) => b.status === 'Want to Read').length;
  const pausedCount = books.filter((b) => b.status === 'Paused').length;
  const droppedCount = books.filter((b) => b.status === 'Dropped').length;

  const totalPagesRead = books.reduce((sum, b) => {
    const pages = b.status === 'Completed'
      ? Math.max(Number(b.currentPage || 0), Number(b.totalPages || 0))
      : Number(b.currentPage || 0);
    return sum + Math.max(0, pages);
  }, 0);

  // Activity dates from book updates, startedAt, completedAt, and journal entries
  const activityDates = [];
  for (const b of books) {
    if (b.updatedAt && (Number(b.currentPage || 0) > 0 || b.status === 'Completed')) {
      activityDates.push(b.updatedAt);
    }
    if (b.startedAt) activityDates.push(b.startedAt);
    if (b.completedAt) activityDates.push(b.completedAt);
  }
  for (const j of journalEntries) {
    if (j.createdAt) activityDates.push(j.createdAt);
  }

  const readingStreak = calculateReadingStreak(activityDates);
  const recentReadingDays = computeRecentReadingDays(activityDates, 14);

  // Annual goal for targetYear
  const currentGoal = goals.find((g) => Number(g.year) === Number(targetYear)) || null;
  const completedThisYear = completedBooks.filter((b) => {
    const dt = b.completedAt || b.updatedAt;
    if (!dt) return false;
    return new Date(dt).getFullYear() === Number(targetYear);
  }).length;

  const targetBooks = currentGoal ? Number(currentGoal.targetBooks) : 0;
  const remainingGoalBooks = Math.max(0, targetBooks - completedThisYear);
  const goalPercentage = targetBooks > 0
    ? Math.min(100, Math.round((completedThisYear / targetBooks) * 1000) / 10)
    : 0;

  // Monthly activity for targetYear (books completed + pages logged)
  const monthlyActivity = MONTH_NAMES.map((month, idx) => ({
    month,
    monthIndex: idx,
    completed: 0,
    pagesRead: 0,
    journalCount: 0,
  }));

  for (const b of books) {
    if (b.status === 'Completed') {
      const dt = new Date(b.completedAt || b.updatedAt || b.createdAt);
      if (!Number.isNaN(dt.getTime()) && dt.getFullYear() === Number(targetYear)) {
        const m = dt.getMonth();
        monthlyActivity[m].completed += 1;
        monthlyActivity[m].pagesRead += Number(b.totalPages || b.currentPage || 0);
      }
    } else if (Number(b.currentPage || 0) > 0) {
      const dt = new Date(b.updatedAt || b.startedAt || b.createdAt);
      if (!Number.isNaN(dt.getTime()) && dt.getFullYear() === Number(targetYear)) {
        const m = dt.getMonth();
        monthlyActivity[m].pagesRead += Number(b.currentPage || 0);
      }
    }
  }

  for (const j of journalEntries) {
    const dt = new Date(j.createdAt);
    if (!Number.isNaN(dt.getTime()) && dt.getFullYear() === Number(targetYear)) {
      monthlyActivity[dt.getMonth()].journalCount += 1;
    }
  }

  // Genre distribution
  const genreMap = new Map();
  for (const b of books) {
    const genre = (b.genre || 'Uncategorized').trim();
    const prev = genreMap.get(genre) || { genre, count: 0, pagesRead: 0 };
    prev.count += 1;
    prev.pagesRead += b.status === 'Completed'
      ? Number(b.totalPages || b.currentPage || 0)
      : Number(b.currentPage || 0);
    genreMap.set(genre, prev);
  }
  const genreDistribution = Array.from(genreMap.values()).sort((a, b) => b.count - a.count);

  // Reading-status distribution
  const statusDistribution = BOOK_STATUSES.map((status) => ({
    status,
    count: books.filter((b) => b.status === status).length,
  }));

  // Rating distribution (1 to 5 stars, rounded to nearest integer bucket for rated books)
  const ratingBuckets = [5, 4, 3, 2, 1].map((stars) => ({
    rating: `${stars} Star${stars > 1 ? 's' : ''}`,
    stars,
    count: books.filter((b) => Number(b.rating || 0) > 0 && Math.round(Number(b.rating)) === stars).length,
  }));

  const ratedBooks = books.filter((b) => Number(b.rating || 0) > 0);
  const averageRating = ratedBooks.length > 0
    ? Math.round((ratedBooks.reduce((s, b) => s + Number(b.rating), 0) / ratedBooks.length) * 10) / 10
    : 0;

  return {
    totalBooks,
    currentlyReadingCount,
    completedCount,
    wantToReadCount,
    pausedCount,
    droppedCount,
    totalPagesRead,
    readingStreak,
    recentReadingDays,
    averageRating,
    journalEntryCount: journalEntries.length,
    annualGoal: {
      goalId: currentGoal ? String(currentGoal._id) : null,
      year: Number(targetYear),
      targetBooks,
      completedBooks: completedThisYear,
      remainingBooks: remainingGoalBooks,
      percentage: goalPercentage,
    },
    monthlyActivity,
    genreDistribution,
    statusDistribution,
    ratingDistribution: ratingBuckets,
  };
}
