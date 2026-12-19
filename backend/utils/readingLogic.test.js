import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReadingProgress,
  applyProgressRules,
  validateBookPayload,
  validateJournalPayload,
  validateGoalPayload,
  calculateReadingStreak,
  computeRecentReadingDays,
  computeLibraryStats,
} from './readingLogic.js';

test('calculateReadingProgress calculates exact percentage and remaining pages', () => {
  const prog = calculateReadingProgress(150, 300);
  assert.equal(prog.percentage, 50);
  assert.equal(prog.remainingPages, 150);
  assert.equal(prog.isCompleted, false);

  const done = calculateReadingProgress(300, 300);
  assert.equal(done.percentage, 100);
  assert.equal(done.remainingPages, 0);
  assert.equal(done.isCompleted, true);
});

test('calculateReadingProgress handles zero total pages and negative clamping', () => {
  const zero = calculateReadingProgress(10, 0);
  assert.equal(zero.percentage, 0);
  assert.equal(zero.remainingPages, 0);

  const neg = calculateReadingProgress(-5, 200);
  assert.equal(neg.currentPage, 0);
  assert.equal(neg.remainingPages, 200);
});

test('applyProgressRules automatically marks book Completed on final page', () => {
  const result = applyProgressRules(
    { totalPages: 245, currentPage: 200, status: 'Currently Reading', startedAt: '2026-03-01T10:00:00.000Z' },
    { currentPage: 245 }
  );
  assert.equal(result.status, 'Completed');
  assert.equal(result.currentPage, 245);
  assert.ok(result.completedAt);
});

test('validateBookPayload rejects negative progress, exceeding totalPages, invalid rating, and javascript URLs', () => {
  const invalid = validateBookPayload({
    title: 'Test',
    author: 'Author',
    genre: 'Classics',
    totalPages: 100,
    currentPage: 150,
    rating: 6,
    coverImage: 'javascript:alert(1)',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.some((e) => e.includes('exceed')));
  assert.ok(invalid.errors.some((e) => e.includes('Rating')));
  assert.ok(invalid.errors.some((e) => e.includes('Cover image')));

  const neg = validateBookPayload({
    title: 'Test',
    author: 'Author',
    genre: 'Classics',
    totalPages: 100,
    currentPage: -2,
  });
  assert.equal(neg.valid, false);
  assert.ok(neg.errors.some((e) => e.includes('negative')));
});

test('validateJournalPayload and validateGoalPayload enforce constraints', () => {
  const badJournal = validateJournalPayload({
    bookId: 'not-an-object-id',
    type: 'Quote',
    content: '',
  });
  assert.equal(badJournal.valid, false);

  const badGoal = validateGoalPayload({ year: 2026, targetBooks: 0 });
  assert.equal(badGoal.valid, false);

  const goodGoal = validateGoalPayload({ year: 2026, targetBooks: 24 });
  assert.equal(goodGoal.valid, true);
  assert.equal(goodGoal.sanitized.targetBooks, 24);
});

test('calculateReadingStreak counts consecutive active days up to reference date', () => {
  const ref = new Date('2026-12-17T12:00:00.000Z');
  const streak = calculateReadingStreak(
    [
      '2026-12-17T08:00:00.000Z',
      '2026-12-16T21:00:00.000Z',
      '2026-12-15T14:00:00.000Z',
      '2026-12-13T10:00:00.000Z',
    ],
    ref
  );
  assert.equal(streak, 3);
});

test('computeRecentReadingDays builds a chronological 14-day window with exact counts', () => {
  const ref = new Date('2026-12-17T12:00:00.000Z');
  const days = computeRecentReadingDays(
    [
      '2026-12-17T08:00:00.000Z',
      '2026-12-17T19:00:00.000Z',
      '2026-12-15T14:00:00.000Z',
      '2026-11-01T10:00:00.000Z',
    ],
    14,
    ref
  );
  assert.equal(days.length, 14);
  assert.equal(days[0].date, '2026-12-04');
  assert.equal(days[0].active, false);
  assert.equal(days[11].date, '2026-12-15');
  assert.equal(days[11].active, true);
  assert.equal(days[11].count, 1);
  assert.equal(days[13].date, '2026-12-17');
  assert.equal(days[13].active, true);
  assert.equal(days[13].count, 2);
});

test('computeLibraryStats computes real aggregates from database records', () => {
  const books = [
    {
      _id: '1',
      genre: 'Dark Academia',
      totalPages: 400,
      currentPage: 200,
      status: 'Currently Reading',
      rating: 4,
      updatedAt: '2026-12-17T10:00:00.000Z',
    },
    {
      _id: '2',
      genre: 'Classics',
      totalPages: 200,
      currentPage: 200,
      status: 'Completed',
      rating: 5,
      completedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    },
  ];
  const goals = [{ _id: 'g1', year: 2026, targetBooks: 10 }];
  const stats = computeLibraryStats(books, [], goals, 2026);
  assert.equal(stats.totalBooks, 2);
  assert.equal(stats.currentlyReadingCount, 1);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.totalPagesRead, 400);
  assert.equal(stats.recentReadingDays.length, 14);
  assert.equal(stats.annualGoal.completedBooks, 1);
  assert.equal(stats.annualGoal.remainingBooks, 9);
  assert.equal(stats.annualGoal.percentage, 10);
});
