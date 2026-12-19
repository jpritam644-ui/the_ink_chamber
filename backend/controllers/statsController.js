import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { ReadingGoal } from '../models/ReadingGoal.js';
import { isMongoConnected } from '../config/db.js';
import { localStore } from '../utils/localStore.js';
import { computeLibraryStats } from '../utils/readingLogic.js';

async function loadAllCollections() {
  if (isMongoConnected()) {
    const [books, journalEntries, goals] = await Promise.all([
      Book.find({}).lean(),
      JournalEntry.find({}).lean(),
      ReadingGoal.find({}).lean(),
    ]);
    return { books, journalEntries, goals };
  }
  return {
    books: localStore.getAllBooks(),
    journalEntries: localStore.getAllJournalEntries(),
    goals: localStore.getAllGoals(),
  };
}

export async function getStats(req, res, next) {
  try {
    const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return res.status(400).json({ error: 'Year parameter must be between 1900 and 2100.' });
    }
    const { books, journalEntries, goals } = await loadAllCollections();
    const stats = computeLibraryStats(books, journalEntries, goals, year);
    return res.json(stats);
  } catch (err) {
    return next(err);
  }
}

export async function getReadingActivity(req, res, next) {
  try {
    const year = req.query.year ? parseInt(req.query.year, 10) : new Date().getFullYear();
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return res.status(400).json({ error: 'Year parameter must be between 1900 and 2100.' });
    }
    const { books, journalEntries, goals } = await loadAllCollections();
    const stats = computeLibraryStats(books, journalEntries, goals, year);
    return res.json({
      year,
      readingStreak: stats.readingStreak,
      totalPagesRead: stats.totalPagesRead,
      monthlyActivity: stats.monthlyActivity,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getGenreStats(req, res, next) {
  try {
    if (isMongoConnected()) {
      const [aggregated, totalBooks] = await Promise.all([
        Book.aggregate([
          {
            $group: {
              _id: { $ifNull: ['$genre', 'Uncategorized'] },
              count: { $sum: 1 },
              pagesRead: {
                $sum: {
                  $cond: [
                    { $eq: ['$status', 'Completed'] },
                    { $max: ['$totalPages', '$currentPage'] },
                    { $ifNull: ['$currentPage', 0] },
                  ],
                },
              },
            },
          },
          { $project: { _id: 0, genre: '$_id', count: 1, pagesRead: 1 } },
          { $sort: { count: -1, genre: 1 } },
        ]),
        Book.countDocuments(),
      ]);

      return res.json({ genres: aggregated, totalBooks });
    }

    const { books, journalEntries, goals } = await loadAllCollections();
    const stats = computeLibraryStats(books, journalEntries, goals);
    return res.json({
      genres: stats.genreDistribution,
      totalBooks: stats.totalBooks,
    });
  } catch (err) {
    return next(err);
  }
}
