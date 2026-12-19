import mongoose from 'mongoose';
import { JOURNAL_TYPES } from '../utils/readingLogic.js';

const journalEntrySchema = new mongoose.Schema(
  {
    bookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: [true, 'Associated book is required'],
    },
    type: {
      type: String,
      enum: JOURNAL_TYPES,
      required: [true, 'Entry type is required'],
    },
    content: {
      type: String,
      required: [true, 'Entry content is required'],
      trim: true,
      maxlength: 5000,
    },
    pageNumber: {
      type: Number,
      default: null,
      min: [0, 'Page number cannot be negative'],
      max: 50000,
    },
  },
  {
    timestamps: true,
    collection: 'journalEntries',
  }
);

journalEntrySchema.index({ bookId: 1, createdAt: -1 });
journalEntrySchema.index({ type: 1, createdAt: -1 });

export const JournalEntry =
  mongoose.models.JournalEntry || mongoose.model('JournalEntry', journalEntrySchema);
