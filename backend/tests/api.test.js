import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Book } from '../models/Book.js';
import { JournalEntry } from '../models/JournalEntry.js';
import { ReadingGoal } from '../models/ReadingGoal.js';
import { connectDatabase } from '../config/db.js';
import { createApiApp } from '../app.js';

let server;
let baseUrl;

test.before(async () => {
  await connectDatabase();
  const app = createApiApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function apiFetch(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('Mongoose schemas enforce validation rules on Book, JournalEntry, and ReadingGoal', async () => {
  const invalidBook = new Book({
    title: 'Invalid Volume',
    author: 'Test Author',
    genre: 'Classics',
    totalPages: 120,
    currentPage: 150,
    rating: 6,
  });

  await assert.rejects(() => invalidBook.validate(), (err) => {
    assert.ok(err.errors.currentPage);
    assert.ok(err.errors.rating);
    return true;
  });

  const invalidJournal = new JournalEntry({
    bookId: '67a100000000000000000101',
    type: 'InvalidType',
    content: '',
    pageNumber: -5,
  });
  await assert.rejects(() => invalidJournal.validate(), (err) => {
    assert.ok(err.errors.type);
    assert.ok(err.errors.content);
    assert.ok(err.errors.pageNumber);
    return true;
  });

  const invalidGoal = new ReadingGoal({ year: 1800, targetBooks: 0 });
  await assert.rejects(() => invalidGoal.validate(), (err) => {
    assert.ok(err.errors.year);
    assert.ok(err.errors.targetBooks);
    return true;
  });
});

test('GET /api/health returns service status and database name', async () => {
  const { status, body } = await apiFetch('/api/health');
  assert.equal(status, 200);
  assert.equal(body.status, 'ok');
  assert.equal(body.database, 'ink_chamber_db');
});

test('ObjectId validation and missing resource handling return 400 and 404', async () => {
  const badBookId = await apiFetch('/api/books/not-a-valid-objectid');
  assert.equal(badBookId.status, 400);

  const missingBook = await apiFetch('/api/books/67a100000000000000009999');
  assert.equal(missingBook.status, 404);

  const badJournalFilter = await apiFetch('/api/journal?bookId=bad-id');
  assert.equal(badJournalFilter.status, 400);

  const unknownRoute = await apiFetch('/api/unknown-route');
  assert.equal(unknownRoute.status, 404);
});

test('Full CRUD lifecycle, validation, auto-completion, journal linkage, and stats recalculation persist cleanly', async () => {
  const initialStats = await apiFetch('/api/stats');
  assert.equal(initialStats.status, 200);
  const startTotalBooks = initialStats.body.totalBooks;

  // Reject invalid book creation
  const badCreate = await apiFetch('/api/books', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Broken Book',
      author: 'Anon',
      genre: 'Classics',
      totalPages: 100,
      currentPage: -3,
    }),
  });
  assert.equal(badCreate.status, 400);

  // Create valid book
  const createdBook = await apiFetch('/api/books', {
    method: 'POST',
    body: JSON.stringify({
      title: 'The Glass Bead Game',
      author: 'Hermann Hesse',
      genre: 'Philosophical Fiction',
      totalPages: 520,
      currentPage: 260,
      rating: 4.5,
      status: 'Currently Reading',
    }),
  });
  assert.equal(createdBook.status, 201);
  const bookId = createdBook.body.book._id;
  assert.ok(/^[a-f\d]{24}$/i.test(bookId));
  assert.equal(createdBook.body.book.progress.percentage, 50);

  // Verify persistence & filtering
  const filtered = await apiFetch('/api/books?search=Glass%20Bead&page=1&limit=5');
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.books.some((b) => b._id === bookId));
  assert.equal(filtered.body.pagination.page, 1);

  // Reject exceeding totalPages on update
  const overUpdate = await apiFetch(`/api/books/${bookId}`, {
    method: 'PUT',
    body: JSON.stringify({ currentPage: 999 }),
  });
  assert.equal(overUpdate.status, 400);

  // Auto-complete at final page
  const completedUpdate = await apiFetch(`/api/books/${bookId}`, {
    method: 'PUT',
    body: JSON.stringify({ currentPage: 520 }),
  });
  assert.equal(completedUpdate.status, 200);
  assert.equal(completedUpdate.body.autoCompleted, true);
  assert.equal(completedUpdate.body.book.status, 'Completed');
  assert.equal(completedUpdate.body.book.progress.percentage, 100);

  // Create, update, and verify journal entry linked to created book
  const createdEntry = await apiFetch('/api/journal', {
    method: 'POST',
    body: JSON.stringify({
      bookId,
      type: 'Quote',
      content: 'Every beginning holds a magic of its own.',
      pageNumber: 34,
    }),
  });
  assert.equal(createdEntry.status, 201);
  const entryId = createdEntry.body.entry._id;

  const updatedEntry = await apiFetch(`/api/journal/${entryId}`, {
    method: 'PUT',
    body: JSON.stringify({ content: 'Truth is lived, not taught.', pageNumber: 48 }),
  });
  assert.equal(updatedEntry.status, 200);
  assert.equal(updatedEntry.body.entry.pageNumber, 48);

  const journalByBook = await apiFetch(`/api/journal?type=Quote&bookId=${bookId}`);
  assert.equal(journalByBook.status, 200);
  assert.equal(journalByBook.body.entries.length, 1);

  // Verify stats & genre endpoints reflect the new book
  const updatedStats = await apiFetch('/api/stats');
  assert.equal(updatedStats.status, 200);
  assert.equal(updatedStats.body.totalBooks, startTotalBooks + 1);

  const genreStats = await apiFetch('/api/stats/genres');
  assert.equal(genreStats.status, 200);
  assert.ok(genreStats.body.genres.some((g) => g.genre === 'Philosophical Fiction'));

  const activityStats = await apiFetch('/api/stats/reading-activity');
  assert.equal(activityStats.status, 200);
  assert.equal(activityStats.body.monthlyActivity.length, 12);

  // Verify goals GET & PUT
  const goalsRes = await apiFetch('/api/goals');
  assert.equal(goalsRes.status, 200);
  if (goalsRes.body.goals.length > 0) {
    const firstGoal = goalsRes.body.goals[0];
    const originalTarget = firstGoal.targetBooks;
    const putGoal = await apiFetch(`/api/goals/${firstGoal._id}`, {
      method: 'PUT',
      body: JSON.stringify({ targetBooks: originalTarget + 1 }),
    });
    assert.equal(putGoal.status, 200);
    assert.equal(putGoal.body.goal.targetBooks, originalTarget + 1);
    // Restore original target
    await apiFetch(`/api/goals/${firstGoal._id}`, {
      method: 'PUT',
      body: JSON.stringify({ targetBooks: originalTarget }),
    });
  }

  // Delete journal entry & book (cleanup)
  const delEntry = await apiFetch(`/api/journal/${entryId}`, { method: 'DELETE' });
  assert.equal(delEntry.status, 200);

  const delBook = await apiFetch(`/api/books/${bookId}`, { method: 'DELETE' });
  assert.equal(delBook.status, 200);

  const fetchDeleted = await apiFetch(`/api/books/${bookId}`);
  assert.equal(fetchDeleted.status, 404);
});

test('Advanced book filters, random picker, view tracking, and goal deletion persist cleanly', async () => {
  const createdBook = await apiFetch('/api/books', {
    method: 'POST',
    body: JSON.stringify({
      title: 'The Name of the Rose',
      author: 'Umberto Eco',
      genre: 'Historical Mystery',
      publicationYear: 1980,
      totalPages: 536,
      currentPage: 100,
      status: 'Currently Reading',
    }),
  });
  assert.equal(createdBook.status, 201);
  const book = createdBook.body.book;
  const originalUpdatedAt = book.updatedAt;

  // Advanced filters + sorting
  const filteredLong = await apiFetch('/api/books?length=long&sort=pages-desc&yearFrom=1900');
  assert.equal(filteredLong.status, 200);
  assert.ok(filteredLong.body.books.length >= 1);
  assert.ok(filteredLong.body.books.every((b) => b.totalPages > 450 && (!b.publicationYear || b.publicationYear >= 1900)));

  // Random book picker with genre and length filters
  const randomRes = await apiFetch('/api/books/random?genre=Historical%20Mystery&length=long');
  assert.equal(randomRes.status, 200);
  assert.equal(randomRes.body.book.genre, 'Historical Mystery');
  assert.ok(randomRes.body.book.totalPages > 450);

  // Mark viewed persists lastViewedAt without modifying updatedAt
  const viewedRes = await apiFetch(`/api/books/${book._id}/view`, { method: 'POST' });
  assert.equal(viewedRes.status, 200);
  assert.ok(viewedRes.body.book.lastViewedAt);
  assert.equal(viewedRes.body.book.updatedAt, originalUpdatedAt);

  // Clear recently viewed history
  const clearRes = await apiFetch('/api/books/views/clear', { method: 'POST' });
  assert.equal(clearRes.status, 200);
  const refetched = await apiFetch(`/api/books/${book._id}`);
  assert.equal(refetched.status, 200);
  assert.equal(refetched.body.book.lastViewedAt, null);

  // Create & delete a reading goal for an unused year
  const createdGoal = await apiFetch('/api/goals', {
    method: 'POST',
    body: JSON.stringify({ year: 2031, targetBooks: 18 }),
  });
  assert.equal(createdGoal.status, 201);
  const goalId = createdGoal.body.goal._id;

  const deletedGoal = await apiFetch(`/api/goals/${goalId}`, { method: 'DELETE' });
  assert.equal(deletedGoal.status, 200);

  // Cleanup test book
  const delBook = await apiFetch(`/api/books/${book._id}`, { method: 'DELETE' });
  assert.equal(delBook.status, 200);
});

test('Explore Online API exposes genre list, validates parameters, and keeps Google Books removed', async () => {
  const genresRes = await apiFetch('/api/explore/genres');
  assert.equal(genresRes.status, 200);
  assert.ok(Array.isArray(genresRes.body.genres));
  assert.ok(genresRes.body.genres.length >= 10);
  assert.ok(genresRes.body.genres.some((g) => g.id === 'Dark Academia' && g.subject === 'dark_academia'));

  const emptySearch = await apiFetch('/api/explore/search');
  assert.equal(emptySearch.status, 400);
  assert.equal(emptySearch.body.code, 'EMPTY_QUERY');

  const badMode = await apiFetch('/api/explore/search?q=Tolkien&mode=invalid');
  assert.equal(badMode.status, 400);
  assert.equal(badMode.body.code, 'INVALID_MODE');

  const badSort = await apiFetch('/api/explore/search?q=Tolkien&sort=random');
  assert.equal(badSort.status, 400);
  assert.equal(badSort.body.code, 'INVALID_SORT');

  const badWorkId = await apiFetch('/api/explore/work/not-a-valid-work-id');
  assert.equal(badWorkId.status, 400);
  assert.equal(badWorkId.body.code, 'INVALID_WORK_ID');

  const removedGoogleBooks = await apiFetch('/api/discovery/books?q=dune');
  assert.equal(removedGoogleBooks.status, 404);

  // Core catalog endpoints remain independent and operational
  const booksRes = await apiFetch('/api/books?limit=5');
  assert.equal(booksRes.status, 200);
  assert.ok(Array.isArray(booksRes.body.books));
});

test('Reader API validates identifiers/filenames and persists readerSource + reading progress', async () => {
  const emptySearch = await apiFetch('/api/reader/search');
  assert.equal(emptySearch.status, 400);
  assert.equal(emptySearch.body.code, 'EMPTY_QUERY');

  const badStream = await apiFetch('/api/reader/stream/bad..id/book.pdf');
  assert.equal(badStream.status, 400);

  const badExt = await apiFetch('/api/reader/stream/valid_id_123/malware.exe');
  assert.equal(badExt.status, 400);

  const badItem = await apiFetch('/api/reader/item/x');
  assert.equal(badItem.status, 404);

  const created = await apiFetch('/api/books', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Meditation Test Volume',
      author: 'Marcus Aurelius',
      genre: 'Philosophy',
      totalPages: 200,
      currentPage: 0,
      status: 'Want to Read',
    }),
  });
  assert.equal(created.status, 201);
  const bookId = created.body.book._id;

  const updated = await apiFetch(`/api/books/${bookId}`, {
    method: 'PUT',
    body: JSON.stringify({
      currentPage: 40,
      readerSource: {
        provider: 'internet-archive',
        identifier: 'meditations_test_1900',
        filename: 'meditations.pdf',
        textFilename: 'meditations_djvu.txt',
        title: 'Meditations (1900)',
        totalPdfPages: 200,
        lastPdfPage: 40,
        lastMode: 'pdf',
        lastReadAt: new Date().toISOString(),
      },
    }),
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.book.status, 'Currently Reading');
  assert.equal(updated.body.book.currentPage, 40);
  assert.equal(updated.body.book.readerSource.lastPdfPage, 40);
  assert.equal(updated.body.book.readerSource.identifier, 'meditations_test_1900');

  // Cleanup
  const del = await apiFetch(`/api/books/${bookId}`, { method: 'DELETE' });
  assert.equal(del.status, 200);
});


