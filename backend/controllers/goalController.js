import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { ReadingGoal } from '../models/ReadingGoal.js';
import { isMongoConnected } from '../config/db.js';
import { localStore } from '../utils/localStore.js';
import { computeLibraryStats, validateGoalPayload } from '../utils/readingLogic.js';

export async function getGoals(req, res, next) {
  try {
    const [goals, books, journalEntries] = isMongoConnected()
      ? await Promise.all([
          ReadingGoal.find({}).sort({ year: -1 }).lean(),
          Book.find({}).lean(),
          JournalEntry.find({}).lean(),
        ])
      : [
          localStore.getAllGoals(),
          localStore.getAllBooks(),
          localStore.getAllJournalEntries(),
        ];

    const enrichedGoals = goals.map((goal) => {
      const stats = computeLibraryStats(books, journalEntries, goals, goal.year);
      return {
        ...goal,
        _id: String(goal._id),
        completedBooks: stats.annualGoal.completedBooks,
        remainingBooks: stats.annualGoal.remainingBooks,
        percentage: stats.annualGoal.percentage,
        monthlyActivity: stats.monthlyActivity,
      };
    });

    return res.json({ goals: enrichedGoals });
  } catch (err) {
    return next(err);
  }
}

export async function createGoal(req, res, next) {
  try {
    const { valid, errors, sanitized } = validateGoalPayload(req.body, { isPartial: false });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    if (isMongoConnected()) {
      const existing = await ReadingGoal.findOne({ year: sanitized.year }).lean();
      if (existing) {
        return res.status(409).json({
          error: `A reading goal for ${sanitized.year} already exists. Please update it instead.`,
        });
      }
      const created = await ReadingGoal.create(sanitized);
      return res.status(201).json({ goal: { ...created.toObject(), _id: String(created._id) } });
    }

    const existing = localStore.getGoalByYear(sanitized.year);
    if (existing) {
      return res.status(409).json({
        error: `A reading goal for ${sanitized.year} already exists. Please update it instead.`,
      });
    }
    const created = localStore.createGoal(sanitized);
    return res.status(201).json({ goal: created });
  } catch (err) {
    return next(err);
  }
}

export async function updateGoal(req, res, next) {
  try {
    const { id } = req.params;
    const { valid, errors, sanitized } = validateGoalPayload(req.body, { isPartial: true });
    if (!valid) {
      return res.status(400).json({ error: errors[0], details: errors });
    }

    if (isMongoConnected()) {
      const updated = await ReadingGoal.findByIdAndUpdate(id, sanitized, {
        new: true,
        runValidators: true,
      }).lean();
      if (!updated) {
        return res.status(404).json({ error: 'Reading goal not found.' });
      }
      return res.json({ goal: { ...updated, _id: String(updated._id) } });
    }

    const updated = localStore.updateGoal(id, sanitized);
    if (!updated) {
      return res.status(404).json({ error: 'Reading goal not found.' });
    }
    return res.json({ goal: updated });
  } catch (err) {
    return next(err);
  }
}

export async function deleteGoal(req, res, next) {
  try {
    const { id } = req.params;
    if (isMongoConnected()) {
      const deleted = await ReadingGoal.findByIdAndDelete(id).lean();
      if (!deleted) {
        return res.status(404).json({ error: 'Reading goal not found.' });
      }
      return res.json({ message: 'Reading goal removed.', deletedId: id });
    }

    const deleted = localStore.deleteGoal(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Reading goal not found.' });
    }
    return res.json({ message: 'Reading goal removed.', deletedId: id });
  } catch (err) {
    return next(err);
  }
}
