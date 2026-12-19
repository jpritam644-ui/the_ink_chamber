import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { isMongoConnected } from '../config/db.js';
import { localStore } from '../utils/localStore.js';
import {
  applyProgressRules,
  calculateReadingProgress,
  validateBookPayload,
} from '../utils/readingLogic.js';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function enrichBook(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  plain._id = String(plain._id);
  plain.progress = calculateReadingProgress(plain.currentPage, plain.totalPages);
  return plain;
}

function buildMongoFilter(query) {
  const filter = {};
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  const status = typeof query.status === 'string' ? query.status.trim() : '';
  const genre = typeof query.genre === 'string' ? query.genre.trim() : '';
  const length = typeof query.length === 'string' ? query.length.trim() : '';
  const minRating = query.minRating !== undefined && query.minRating !== '' ? Number(query.minRating) : 0;
  const yearFrom = query.yearFrom !== undefined && query.yearFrom !== '' ? Number(query.yearFrom) : null;
  const yearTo = query.yearTo !== undefined && query.yearTo !== '' ? Number(query.yearTo) : null;

  if (search) {
    const safeRegex = new RegExp(escapeRegExp(search), 'i');
    filter.$or = [
      { title: safeRegex },
      { author: safeRegex },
      { genre: safeRegex },
      { isbn: safeRegex },
      { publisher: safeRegex },
      { description: safeRegex },
    ];
  }
  if (status && status !== 'All') {
    filter.status = status;
  }
  if (genre && genre !== 'All') {
    filter.genre = genre;
  }
  if (length === 'short') {
    filter.totalPages = { $lte: 250 };
  } else if (length === 'medium') {
    filter.totalPages = { $gt: 250, $lte: 450 };
  } else if (length === 'long') {
    filter.totalPages = { $gt: 450 };
  }
  if (Number.isFinite(yearFrom) || Number.isFinite(yearTo)) {
    filter.publicationYear = {};
    if (Number.isFinite(yearFrom)) filter.publicationYear.$gte = yearFrom;
    if (Number.isFinite(yearTo)) filter.publicationYear.$lte = yearTo;
  }
  if (Number.isFinite(minRating) && minRating > 0) {
    filter.rating = { $gte: minRating };
  }
  return filter;
}

function buildMongoSort(sortKey) {
  switch (sortKey) {
    case 'oldest':
      return { createdAt: 1 };
    case 'title':
      return { title: 1 };
    case 'author':
      return { author: 1 };
    case 'rating':
      return { rating: -1, createdAt: -1 };
    case 'pages-desc':
      return { totalPages: -1, createdAt: -1 };
    case 'pages-asc':
      return { totalPages: 1, createdAt: -1 };
    case 'year-desc':
      return { publicationYear: -1, createdAt: -1 };
    case 'updated':
      return { updatedAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
}

function filterAndSortLocalBooks(books, query) {
  const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
  const status = typeof query.status === 'string' ? query.status.trim() : '';
  const genre = typeof query.genre === 'string' ? query.genre.trim() : '';
  const length = typeof query.length === 'string' ? query.length.trim() : '';
  const minRating = query.minRating !== undefined && query.minRating !== '' ? Number(query.minRating) : 0;
  const yearFrom = query.yearFrom !== undefined && query.yearFrom !== '' ? Number(query.yearFrom) : null;
  const yearTo = query.yearTo !== undefined && query.yearTo !== '' ? Number(query.yearTo) : null;
  const sort = typeof query.sort === 'string' ? query.sort : 'newest';

  let list = books.filter((b) => {
    if (search) {
      const hay = `${b.title || ''} ${b.author || ''} ${b.genre || ''} ${b.isbn || ''} ${b.publisher || ''} ${b.description || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (status && status !== 'All' && b.status !== status) {
      return false;
    }
    if (genre && genre !== 'All' && b.genre !== genre) {
      return false;
    }
    if (length === 'short' && Number(b.totalPages || 0) > 250) {
      return false;
    }
    if (length === 'medium' && (Number(b.totalPages || 0) <= 250 || Number(b.totalPages || 0) > 450)) {
      return false;
    }
    if (length === 'long' && Number(b.totalPages || 0) <= 450) {
      return false;
    }
    if (Number.isFinite(yearFrom) && (!b.publicationYear || Number(b.publicationYear) < yearFrom)) {
      return false;
    }
    if (Number.isFinite(yearTo) && (!b.publicationYear || Number(b.publicationYear) > yearTo)) {
      return false;
    }
    if (Number.isFinite(minRating) && minRating > 0 && Number(b.rating || 0) < minRating) {
      return false;
    }
    return true;
  });

  list = list.map(enrichBook);

  list.sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return new Date(a.createdAt) - new Date(b.createdAt);
      case 'title':
        return (a.title || '').localeCompare(b.title || '');
      case 'author':
        return (a.author || '').localeCompare(b.author || '');
      case 'rating':
        return Number(b.rating || 0) - Number(a.rating || 0);
      case 'pages-desc':
        return Number(b.totalPages || 0) - Number(a.totalPages || 0);
      case 'pages-asc':
        return Number(a.totalPages || 0) - Number(b.totalPages || 0);
      case 'year-desc':
        return Number(b.publicationYear || 0) - Number(a.publicationYear || 0);
      case 'progress':
        return (b.progress?.percentage || 0) - (a.progress?.percentage || 0);
      case 'updated':
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      case 'newest':
      default:
        return new Date(b.createdAt) - new Date(a.createdAt);
    }
  });

  return list;
}

export async function getBooks(req, res, next) {
  try {
    const page = req.query.page ? Math.max(1, parseInt(req.query.page, 10) || 1) : null;
    const limit = req.query.limit ? Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 24)) : null;
    const sortKey = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

    if (isMongoConnected()) {
      const mongoFilter = buildMongoFilter(req.query);
      const total = await Book.countDocuments(mongoFilter);

      let docs;
      if (sortKey === 'progress') {
        const pipeline = [
          { $match: mongoFilter },
          {
            $addFields: {
              progressRatio: {
                $cond: [
                  { $gt: ['$totalPages', 0] },
                  { $divide: ['$currentPage', '$totalPages'] },
                  0,
                ],
              },
            },
          },
          { $sort: { progressRatio: -1, createdAt: -1 } },
        ];
        if (page && limit) {
          pipeline.push({ $skip: (page - 1) * limit }, { $limit: limit });
        }
        docs = await Book.aggregate(pipeline);
      } else {
        let queryCursor = Book.find(mongoFilter).sort(buildMongoSort(sortKey));
        if (page && limit) {
          queryCursor = queryCursor.skip((page - 1) * limit).limit(limit);
        }
        docs = await queryCursor.lean();
      }

      const books = docs.map(enrichBook);
      const pagination = page && limit
        ? { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
        : null;
      return res.json({ books, total, pagination });
    }

    const filtered = filterAndSortLocalBooks(localStore.getAllBooks(), req.query);
    const total = filtered.length;
    let books = filtered;
    let pagination = null;
    if (page && limit) {
      const start = (page - 1) * limit;
      books = filtered.slice(start, start + limit);
      pagination = {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      };
    }

    return res.json({ books, total, pagination });
  } catch (err) {
    return next(err);
  }
}

export async function getBookById(req, res, next) {
  try {
    const { id } = req.params;
    const book = isMongoConnected()
      ? await Book.findById(id).lean()
      : localStore.getBookById(id);

    if (!book) {
      return res.status(404).json({ error: 'Book not found in your library.' });
    }

    const entries = isMongoConnected()
      ? await JournalEntry.find({ bookId: id }).sort({ createdAt: -1 }).lean()
      : localStore.getAllJournalEntries().filter((e) => String(e.bookId?._id || e.bookId) === id);

    return res.json({
      book: enrichBook(book),
      journalEntries: entries.map((e) => ({
        ...e,
        _id: String(e._id),
        bookId: typeof e.bookId === 'object' && e.bookId !== null
          ? { ...e.bookId, _id: String(e.bookId._id) }
          : String(e.bookId),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createBook(req, res, next) {
  try {
    const { valid, errors, sanitized } = validateBookPayload(req.body, { isPartial: false });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    const progressResolved = applyProgressRules({}, sanitized);
    const payload = {
      ...sanitized,
      ...progressResolved,
    };

    const created = isMongoConnected()
      ? await Book.create(payload)
      : localStore.createBook(payload);

    return res.status(201).json({ book: enrichBook(created) });
  } catch (err) {
    return next(err);
  }
}

export async function updateBook(req, res, next) {
  try {
    const { id } = req.params;
    const existing = isMongoConnected()
      ? await Book.findById(id).lean()
      : localStore.getBookById(id);

    if (!existing) {
      return res.status(404).json({ error: 'Book not found in your library.' });
    }

    const { valid, errors, sanitized } = validateBookPayload(req.body, { isPartial: true });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    const nextTotalPages = sanitized.totalPages !== undefined ? sanitized.totalPages : existing.totalPages;
    const nextCurrentPage = sanitized.currentPage !== undefined ? sanitized.currentPage : existing.currentPage;

    if (nextCurrentPage < 0) {
      return res.status(400).json({ error: 'Current page cannot be negative.' });
    }
    if (nextCurrentPage > nextTotalPages) {
      return res.status(400).json({
        error: `Current page (${nextCurrentPage}) cannot exceed total pages (${nextTotalPages}).`,
      });
    }

    const progressResolved = applyProgressRules(existing, sanitized);
    const updates = {
      ...sanitized,
      ...progressResolved,
    };

    const updated = isMongoConnected()
      ? await Book.findByIdAndUpdate(id, updates, { new: true, runValidators: true }).lean()
      : localStore.updateBook(id, updates);

    return res.json({
      book: enrichBook(updated),
      autoCompleted: existing.status !== 'Completed' && updated.status === 'Completed',
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteBook(req, res, next) {
  try {
    const { id } = req.params;
    if (isMongoConnected()) {
      const deleted = await Book.findByIdAndDelete(id).lean();
      if (!deleted) {
        return res.status(404).json({ error: 'Book not found in your library.' });
      }
      await JournalEntry.deleteMany({ bookId: id });
      return res.json({ message: 'Book removed from library.', deletedId: id });
    }

    const deleted = localStore.deleteBook(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Book not found in your library.' });
    }
    return res.json({ message: 'Book removed from library.', deletedId: id });
  } catch (err) {
    return next(err);
  }
}

export async function getRandomBook(req, res, next) {
  try {
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const length = typeof req.query.length === 'string' ? req.query.length.trim() : '';
    const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId.trim() : '';
    const includeAll = req.query.includeAll === 'true';

    const queryObj = {
      ...(genre && genre !== 'All' ? { genre } : {}),
      ...(length && length !== 'All' ? { length } : {}),
    };

    const allMatches = isMongoConnected()
      ? (await Book.find(buildMongoFilter(queryObj)).lean()).map(enrichBook)
      : filterAndSortLocalBooks(localStore.getAllBooks(), queryObj);

    const unreadPool = includeAll
      ? allMatches
      : allMatches.filter((b) => b.status === 'Want to Read' || b.status === 'Paused');
    const basePool = unreadPool.length > 0 ? unreadPool : allMatches;
    const candidates = basePool.length > 1 && excludeId
      ? basePool.filter((b) => String(b._id) !== excludeId)
      : basePool;

    if (candidates.length === 0) {
      return res.json({ book: null, totalCandidates: 0 });
    }

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    return res.json({ book: pick, totalCandidates: basePool.length });
  } catch (err) {
    return next(err);
  }
}

export async function markBookViewed(req, res, next) {
  try {
    const { id } = req.params;
    const now = new Date().toISOString();

    if (isMongoConnected()) {
      const updated = await Book.findByIdAndUpdate(
        id,
        { lastViewedAt: new Date(now) },
        { new: true, timestamps: false }
      ).lean();
      if (!updated) {
        return res.status(404).json({ error: 'Book not found in your library.' });
      }
      return res.json({ book: enrichBook(updated) });
    }

    const updated = localStore.updateBook(id, { lastViewedAt: now }, { touchUpdatedAt: false });
    if (!updated) {
      return res.status(404).json({ error: 'Book not found in your library.' });
    }
    return res.json({ book: enrichBook(updated) });
  } catch (err) {
    return next(err);
  }
}

export async function clearBookViews(req, res, next) {
  try {
    if (isMongoConnected()) {
      await Book.updateMany({}, { $set: { lastViewedAt: null } }, { timestamps: false });
    } else {
      localStore.clearBookViews();
    }
    return res.json({ message: 'Recently viewed history cleared.' });
  } catch (err) {
    return next(err);
  }
}
