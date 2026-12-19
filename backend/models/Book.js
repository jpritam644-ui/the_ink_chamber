import mongoose from 'mongoose';
import { BOOK_STATUSES, applyProgressRules } from '../utils/readingLogic.js';

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: 200,
    },
    author: {
      type: String,
      required: [true, 'Author is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    isbn: {
      type: String,
      default: '',
      trim: true,
      maxlength: 32,
    },
    genre: {
      type: String,
      required: [true, 'Genre is required'],
      trim: true,
      maxlength: 80,
    },
    publisher: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    publicationYear: {
      type: Number,
      default: null,
      min: 1000,
      max: 2100,
    },
    totalPages: {
      type: Number,
      required: [true, 'Total pages is required'],
      min: [1, 'Total pages must be at least 1'],
      max: 50000,
    },
    currentPage: {
      type: Number,
      default: 0,
      min: [0, 'Current page cannot be negative'],
      validate: {
        validator(val) {
          if (this.totalPages == null) return true;
          return val <= this.totalPages;
        },
        message: 'Current page cannot exceed total pages',
      },
    },
    coverImage: {
      type: String,
      default: '',
      trim: true,
    },
    rating: {
      type: Number,
      default: 0,
      min: [0, 'Rating must be between 0 and 5'],
      max: [5, 'Rating must be between 0 and 5'],
    },
    status: {
      type: String,
      enum: BOOK_STATUSES,
      default: 'Want to Read',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    lastViewedAt: {
      type: Date,
      default: null,
    },
    readerSource: {
      type: new mongoose.Schema(
        {
          provider: { type: String, default: '', trim: true, maxlength: 40 },
          identifier: { type: String, default: '', trim: true, maxlength: 140 },
          filename: { type: String, default: '', trim: true, maxlength: 220 },
          textFilename: { type: String, default: '', trim: true, maxlength: 220 },
          title: { type: String, default: '', trim: true, maxlength: 220 },
          totalPdfPages: { type: Number, default: null, min: 1, max: 50000 },
          lastPdfPage: { type: Number, default: null, min: 1, max: 50000 },
          lastMode: { type: String, enum: ['pdf', 'text'], default: 'pdf' },
          lastReadAt: { type: Date, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'books',
  }
);

bookSchema.pre('save', function syncProgressAndCompletion() {
  const resolved = applyProgressRules(this.toObject(), {
    totalPages: this.totalPages,
    currentPage: this.currentPage,
    status: this.status,
    startedAt: this.startedAt,
    completedAt: this.completedAt,
  });
  this.currentPage = resolved.currentPage;
  this.status = resolved.status;
  this.startedAt = resolved.startedAt ? new Date(resolved.startedAt) : null;
  this.completedAt = resolved.completedAt ? new Date(resolved.completedAt) : null;
});

bookSchema.index({ title: 'text', author: 'text', genre: 'text' });
bookSchema.index({ status: 1, genre: 1, createdAt: -1 });
bookSchema.index({ rating: -1 });
bookSchema.index({ lastViewedAt: -1 });

export const Book = mongoose.models.Book || mongoose.model('Book', bookSchema);
