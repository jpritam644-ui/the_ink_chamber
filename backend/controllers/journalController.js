import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { isMongoConnected } from '../config/db.js';
import { localStore } from '../utils/localStore.js';
import { validateJournalPayload } from '../utils/readingLogic.js';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeEntry(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  plain._id = String(plain._id);
  if (plain.bookId && typeof plain.bookId === 'object') {
    plain.bookId = {
      _id: String(plain.bookId._id),
      title: plain.bookId.title || 'Unknown Volume',
      author: plain.bookId.author || '',
      genre: plain.bookId.genre || '',
      coverImage: plain.bookId.coverImage || '',
      totalPages: plain.bookId.totalPages || 0,
    };
  } else {
    plain.bookId = String(plain.bookId);
  }
  return plain;
}

export async function getJournalEntries(req, res, next) {
  try {
    const typeFilter = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const bookIdFilter = typeof req.query.bookId === 'string' ? req.query.bookId.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    if (bookIdFilter && (!/^[a-f\d]{24}$/i.test(bookIdFilter) || !mongoose.Types.ObjectId.isValid(bookIdFilter))) {
      return res.status(400).json({ error: 'Invalid bookId filter format.' });
    }

    if (isMongoConnected()) {
      const mongoFilter = {};
      if (typeFilter && typeFilter !== 'All') {
        mongoFilter.type = typeFilter;
      }
      if (bookIdFilter) {
        mongoFilter.bookId = new mongoose.Types.ObjectId(bookIdFilter);
      }

      let entries = await JournalEntry.find(mongoFilter)
        .populate('bookId', 'title author genre coverImage totalPages')
        .sort({ createdAt: -1 })
        .lean();

      entries = entries.map(normalizeEntry);

      if (search) {
        const regex = new RegExp(escapeRegExp(search), 'i');
        entries = entries.filter((entry) => {
          const bookTitle = typeof entry.bookId === 'object' ? entry.bookId.title : '';
          const bookAuthor = typeof entry.bookId === 'object' ? entry.bookId.author : '';
          return regex.test(entry.content) || regex.test(entry.type) || regex.test(bookTitle) || regex.test(bookAuthor);
        });
      }

      return res.json({ entries, total: entries.length });
    }

    const searchLower = search.toLowerCase();
    const entries = localStore.getAllJournalEntries().map(normalizeEntry).filter((entry) => {
      if (typeFilter && typeFilter !== 'All' && entry.type !== typeFilter) {
        return false;
      }
      if (bookIdFilter) {
        const entryBookId = typeof entry.bookId === 'object' ? entry.bookId._id : entry.bookId;
        if (entryBookId !== bookIdFilter) return false;
      }
      if (searchLower) {
        const bookTitle = typeof entry.bookId === 'object' ? entry.bookId.title : '';
        const bookAuthor = typeof entry.bookId === 'object' ? entry.bookId.author : '';
        const hay = `${entry.content} ${entry.type} ${bookTitle} ${bookAuthor}`.toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    return res.json({ entries, total: entries.length });
  } catch (err) {
    return next(err);
  }
}

export async function createJournalEntry(req, res, next) {
  try {
    const { valid, errors, sanitized } = validateJournalPayload(req.body, { isPartial: false });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    const book = isMongoConnected()
      ? await Book.findById(sanitized.bookId).lean()
      : localStore.getBookById(sanitized.bookId);

    if (!book) {
      return res.status(404).json({ error: 'Associated book not found.' });
    }

    if (sanitized.pageNumber !== undefined && sanitized.pageNumber !== null && sanitized.pageNumber > book.totalPages) {
      return res.status(400).json({
        error: `Page number (${sanitized.pageNumber}) cannot exceed total pages (${book.totalPages}).`,
      });
    }

    let created;
    if (isMongoConnected()) {
      const doc = await JournalEntry.create(sanitized);
      created = await JournalEntry.findById(doc._id)
        .populate('bookId', 'title author genre coverImage totalPages')
        .lean();
    } else {
      created = localStore.createJournalEntry(sanitized);
    }

    return res.status(201).json({ entry: normalizeEntry(created) });
  } catch (err) {
    return next(err);
  }
}

export async function updateJournalEntry(req, res, next) {
  try {
    const { id } = req.params;
    const { valid, errors, sanitized } = validateJournalPayload(req.body, { isPartial: true });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    const existing = isMongoConnected()
      ? await JournalEntry.findById(id).lean()
      : localStore.getJournalEntryById(id);

    if (!existing) {
      return res.status(404).json({ error: 'Journal entry not found.' });
    }

    const targetBookId = sanitized.bookId || String(existing.bookId);
    const book = isMongoConnected()
      ? await Book.findById(targetBookId).lean()
      : localStore.getBookById(targetBookId);

    if (!book) {
      return res.status(404).json({ error: 'Associated book not found.' });
    }

    if (sanitized.pageNumber !== undefined && sanitized.pageNumber !== null && sanitized.pageNumber > book.totalPages) {
      return res.status(400).json({
        error: `Page number (${sanitized.pageNumber}) cannot exceed total pages (${book.totalPages}).`,
      });
    }

    let updated;
    if (isMongoConnected()) {
      updated = await JournalEntry.findByIdAndUpdate(id, sanitized, {
        new: true,
        runValidators: true,
      })
        .populate('bookId', 'title author genre coverImage totalPages')
        .lean();
    } else {
      updated = localStore.updateJournalEntry(id, sanitized);
    }

    return res.json({ entry: normalizeEntry(updated) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteJournalEntry(req, res, next) {
  try {
    const { id } = req.params;
    if (isMongoConnected()) {
      const deleted = await JournalEntry.findByIdAndDelete(id).lean();
      if (!deleted) {
        return res.status(404).json({ error: 'Journal entry not found.' });
      }
      return res.json({ message: 'Journal entry deleted.', deletedId: id });
    }

    const deleted = localStore.deleteJournalEntry(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Journal entry not found.' });
    }
    return res.json({ message: 'Journal entry deleted.', deletedId: id });
  } catch (err) {
    return next(err);
  }
}
