import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { buildSeedDataset } from './seedData.js';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'ink_chamber_db.json');

export function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function readStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seed = buildSeedDataset();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      books: Array.isArray(parsed.books) ? parsed.books : [],
      journalEntries: Array.isArray(parsed.journalEntries) ? parsed.journalEntries : [],
      readingGoals: Array.isArray(parsed.readingGoals) ? parsed.readingGoals : [],
    };
  } catch {
    const seed = buildSeedDataset();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function writeStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export const localStore = {
  init() {
    readStore();
  },
  getAllBooks() {
    return readStore().books;
  },
  getBookById(id) {
    return readStore().books.find((b) => b._id === id) || null;
  },
  createBook(doc) {
    const data = readStore();
    const now = new Date().toISOString();
    const created = {
      _id: generateObjectId(),
      ...doc,
      createdAt: now,
      updatedAt: now,
    };
    data.books.unshift(created);
    writeStore(data);
    return created;
  },
  updateBook(id, updates, { touchUpdatedAt = true } = {}) {
    const data = readStore();
    const idx = data.books.findIndex((b) => b._id === id);
    if (idx === -1) return null;
    const updated = {
      ...data.books[idx],
      ...updates,
      updatedAt: touchUpdatedAt ? new Date().toISOString() : data.books[idx].updatedAt,
    };
    data.books[idx] = updated;
    writeStore(data);
    return updated;
  },
  clearBookViews() {
    const data = readStore();
    data.books = data.books.map((b) => ({ ...b, lastViewedAt: null }));
    writeStore(data);
  },
  deleteBook(id) {
    const data = readStore();
    const idx = data.books.findIndex((b) => b._id === id);
    if (idx === -1) return null;
    const [removed] = data.books.splice(idx, 1);
    data.journalEntries = data.journalEntries.filter((j) => j.bookId !== id);
    writeStore(data);
    return removed;
  },
  getAllJournalEntries() {
    const data = readStore();
    const bookMap = new Map(data.books.map((b) => [b._id, b]));
    return data.journalEntries
      .map((entry) => ({
        ...entry,
        bookId: bookMap.get(entry.bookId) || { _id: entry.bookId, title: 'Unknown Volume', author: '' },
      }))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },
  getJournalEntryById(id) {
    return readStore().journalEntries.find((j) => j._id === id) || null;
  },
  createJournalEntry(doc) {
    const data = readStore();
    const now = new Date().toISOString();
    const created = {
      _id: generateObjectId(),
      ...doc,
      createdAt: now,
      updatedAt: now,
    };
    data.journalEntries.unshift(created);
    writeStore(data);
    const book = data.books.find((b) => b._id === created.bookId);
    return {
      ...created,
      bookId: book || { _id: created.bookId, title: 'Unknown Volume', author: '' },
    };
  },
  updateJournalEntry(id, updates) {
    const data = readStore();
    const idx = data.journalEntries.findIndex((j) => j._id === id);
    if (idx === -1) return null;
    const updated = {
      ...data.journalEntries[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    data.journalEntries[idx] = updated;
    writeStore(data);
    const book = data.books.find((b) => b._id === updated.bookId);
    return {
      ...updated,
      bookId: book || { _id: updated.bookId, title: 'Unknown Volume', author: '' },
    };
  },
  deleteJournalEntry(id) {
    const data = readStore();
    const idx = data.journalEntries.findIndex((j) => j._id === id);
    if (idx === -1) return null;
    const [removed] = data.journalEntries.splice(idx, 1);
    writeStore(data);
    return removed;
  },
  getAllGoals() {
    return readStore().readingGoals.sort((a, b) => b.year - a.year);
  },
  getGoalById(id) {
    return readStore().readingGoals.find((g) => g._id === id) || null;
  },
  getGoalByYear(year) {
    return readStore().readingGoals.find((g) => Number(g.year) === Number(year)) || null;
  },
  createGoal(doc) {
    const data = readStore();
    const now = new Date().toISOString();
    const created = {
      _id: generateObjectId(),
      ...doc,
      createdAt: now,
      updatedAt: now,
    };
    data.readingGoals.unshift(created);
    writeStore(data);
    return created;
  },
  updateGoal(id, updates) {
    const data = readStore();
    const idx = data.readingGoals.findIndex((g) => g._id === id);
    if (idx === -1) return null;
    const updated = {
      ...data.readingGoals[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    data.readingGoals[idx] = updated;
    writeStore(data);
    return updated;
  },
  deleteGoal(id) {
    const data = readStore();
    const idx = data.readingGoals.findIndex((g) => g._id === id);
    if (idx === -1) return null;
    const [removed] = data.readingGoals.splice(idx, 1);
    writeStore(data);
    return removed;
  },
};
