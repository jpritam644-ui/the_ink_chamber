import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { ReadingGoal } from '../models/ReadingGoal.js';
import { buildSeedDataset } from '../utils/seedData.js';
import { localStore } from '../utils/localStore.js';

let mongoConnected = false;

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

async function seedMongoIfEmpty() {
  const existingBooks = await Book.countDocuments();
  if (existingBooks > 0) return;

  const seed = buildSeedDataset();
  const bookDocs = seed.books.map((b) => ({
    ...b,
    _id: new mongoose.Types.ObjectId(b._id),
  }));
  await Book.insertMany(bookDocs);

  const journalDocs = seed.journalEntries.map((j) => ({
    ...j,
    _id: new mongoose.Types.ObjectId(j._id),
    bookId: new mongoose.Types.ObjectId(j.bookId),
  }));
  await JournalEntry.insertMany(journalDocs);

  const goalDocs = seed.readingGoals.map((g) => ({
    ...g,
    _id: new mongoose.Types.ObjectId(g._id),
  }));
  await ReadingGoal.insertMany(goalDocs);
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';

  if (!uri) {
    localStore.init();
    mongoConnected = false;
    console.log('The Ink Chamber: MONGODB_URI not configured; running with persistent local archive store.');
    return { mode: 'local-store', database: 'ink_chamber_db' };
  }

  try {
    await mongoose.connect(uri, {
      dbName: 'ink_chamber_db',
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    await seedMongoIfEmpty();
    console.log('The Ink Chamber: Connected to MongoDB Atlas (ink_chamber_db).');
    return { mode: 'mongodb', database: 'ink_chamber_db' };
  } catch (err) {
    console.error('MongoDB connection failed, falling back to local archive store:', err.message);
    localStore.init();
    mongoConnected = false;
    return { mode: 'local-store', database: 'ink_chamber_db' };
  }
}
