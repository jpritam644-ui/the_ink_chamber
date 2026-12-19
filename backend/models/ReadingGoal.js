import mongoose from 'mongoose';

const readingGoalSchema = new mongoose.Schema(
  {
    year: {
      type: Number,
      required: [true, 'Goal year is required'],
      unique: true,
      min: 1900,
      max: 2100,
    },
    targetBooks: {
      type: Number,
      required: [true, 'Target book count is required'],
      min: 1,
      max: 1000,
    },
  },
  {
    timestamps: true,
    collection: 'readingGoals',
  }
);

export const ReadingGoal =
  mongoose.models.ReadingGoal || mongoose.model('ReadingGoal', readingGoalSchema);
