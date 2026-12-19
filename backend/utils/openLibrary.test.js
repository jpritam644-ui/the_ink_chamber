import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ExploreApiError,
  cleanText,
  getGenreSubjectSlug,
  extractWorkId,
  buildCoverUrl,
  filterCleanSubjects,
  pickPreferredIsbn,
  mapSubjectsToGenre,
  normalizeSearchDoc,
  normalizeSubjectWork,
  normalizeWorkDescription,
  prioritizeAuthorMatches,
  searchOpenLibrary,
  getPopularByGenre,
  getWorkDetails,
} from './openLibrary.js';

function createMockFetch(payload, { ok = true, status = 200 } = {}) {
  const calls = [];
  const fn = async (url, options) => {
    calls.push({ url: String(url), options });
    return {
      ok,
      status,
      json: async () => payload,
    };
  };
  fn.calls = calls;
  return fn;
}

test('cleanText strips HTML tags and decodes common entities', () => {
  assert.equal(
    cleanText('<p>A &amp; B<br/>&quot;Classic&quot; &#39;tale&#39;.</p>'),
    'A & B\n"Classic" \'tale\'.'
  );
  assert.equal(cleanText('   '), '');
});

test('getGenreSubjectSlug maps known genres and normalizes custom ones', () => {
  assert.equal(getGenreSubjectSlug('Dark Academia'), 'dark_academia');
  assert.equal(getGenreSubjectSlug('Historical Mystery'), 'mystery');
  assert.equal(getGenreSubjectSlug('Speculative Fiction'), 'science_fiction');
  assert.equal(getGenreSubjectSlug('Classics'), 'classic_literature');
  assert.equal(getGenreSubjectSlug('All'), '');
  assert.equal(getGenreSubjectSlug(''), '');
  assert.equal(getGenreSubjectSlug('Gothic Horror!'), 'gothic_horror');
});

test('extractWorkId accepts valid Open Library work keys and rejects malformed values', () => {
  assert.equal(extractWorkId('/works/OL4321141W'), 'OL4321141W');
  assert.equal(extractWorkId('ol4321141w'), 'OL4321141W');
  assert.equal(extractWorkId('../etc/passwd'), '');
  assert.equal(extractWorkId('OL12345W/extra'), '');
  assert.equal(extractWorkId('bad-id'), '');
});

test('buildCoverUrl builds fixed-origin cover URLs using coverId or ISBN', () => {
  assert.equal(buildCoverUrl({ coverId: 744854 }), 'https://covers.openlibrary.org/b/id/744854-L.jpg');
  assert.equal(
    buildCoverUrl({ coverId: null, isbn: '978-0-14-044913-6' }),
    'https://covers.openlibrary.org/b/isbn/9780140449136-L.jpg'
  );
  assert.equal(buildCoverUrl({ coverId: -1, isbn: '123' }), '');
});

test('filterCleanSubjects removes noisy library catalog metadata tags', () => {
  const cleaned = filterCleanSubjects([
    'Alice (fictitious character : carroll), fiction',
    'JUVENILE FICTION',
    'Fantasy',
    'Spanish language materials',
    'Wizards',
    'fantasy',
    'Magic',
  ]);
  assert.deepEqual(cleaned, ['Fantasy', 'Wizards', 'Magic']);
});

test('pickPreferredIsbn prefers ISBN-13 over ISBN-10', () => {
  assert.equal(pickPreferredIsbn(['0140449132', '9780140449136']), '9780140449136');
  assert.equal(pickPreferredIsbn(['0140449132']), '0140449132');
  assert.equal(pickPreferredIsbn([]), '');
});

test('mapSubjectsToGenre preserves valid fallbackGenre and infers genre from subjects', () => {
  assert.equal(mapSubjectsToGenre(['Horror'], 'Fantasy'), 'Fantasy');
  assert.equal(mapSubjectsToGenre(['Victorian', 'Gothic Fantasy']), 'Fantasy');
  assert.equal(mapSubjectsToGenre(['Detective and mystery stories']), 'Historical Mystery');
  assert.equal(mapSubjectsToGenre(['Stoicism', 'Ancient philosophy']), 'Philosophy');
  assert.equal(mapSubjectsToGenre([]), 'Literary Fiction');
});

test('normalizeSearchDoc and normalizeSubjectWork return clean catalog records', () => {
  const doc = normalizeSearchDoc({
    key: '/works/OL4321141W',
    title: '  The Secret History  ',
    author_name: ['Donna Tartt'],
    first_publish_year: 1992,
    isbn: ['0679410325', '9781400031702'],
    cover_i: 744854,
    number_of_pages_median: 559,
    publisher: ['Knopf'],
    subject: ['Dark Academia', 'College'],
    edition_count: 85,
    ratings_average: 4.32,
  });
  assert.equal(doc.workId, 'OL4321141W');
  assert.equal(doc.title, 'The Secret History');
  assert.equal(doc.author, 'Donna Tartt');
  assert.equal(doc.isbn, '9781400031702');
  assert.equal(doc.pageCount, 559);
  assert.equal(doc.publicationYear, 1992);
  assert.equal(doc.genre, 'Dark Academia');
  assert.equal(doc.averageRating, 4.3);
  assert.equal(doc.coverImage, 'https://covers.openlibrary.org/b/id/744854-L.jpg');
  assert.equal(doc.sourceUrl, 'https://openlibrary.org/works/OL4321141W');

  const work = normalizeSubjectWork(
    {
      key: '/works/OL27448W',
      title: 'The Hobbit',
      authors: [{ name: 'J.R.R. Tolkien' }],
      first_publish_year: 1937,
      cover_id: 6979861,
      edition_count: 350,
    },
    'Fantasy'
  );
  assert.equal(work.workId, 'OL27448W');
  assert.equal(work.genre, 'Fantasy');
  assert.equal(work.author, 'J.R.R. Tolkien');
  assert.equal(work.coverImage, 'https://covers.openlibrary.org/b/id/6979861-L.jpg');
});

test('normalizeWorkDescription handles string and { value } formats with HTML stripped', () => {
  assert.equal(normalizeWorkDescription('<p>A tale of <b>ambition</b>.</p>'), 'A tale of ambition.');
  assert.equal(
    normalizeWorkDescription({ type: '/type/text', value: 'Line one<br>Line two' }),
    'Line one\nLine two'
  );
  assert.equal(normalizeWorkDescription(null), '');
});

test('searchOpenLibrary builds author/genre/sort queries and paginates properly', async () => {
  const mockFetch = createMockFetch({
    numFound: 39,
    docs: [
      {
        key: '/works/OL4321141W',
        title: 'The Secret History',
        author_name: ['Donna Tartt'],
        first_publish_year: 1992,
      },
    ],
  });

  const result = await searchOpenLibrary({
    query: 'Donna Tartt',
    mode: 'author',
    genre: 'Dark Academia',
    sort: 'new',
    page: 1,
    limit: 20,
    fetchImpl: mockFetch,
  });

  const calledUrl = new URL(mockFetch.calls[0].url);
  assert.equal(calledUrl.origin, 'https://openlibrary.org');
  assert.equal(calledUrl.pathname, '/search.json');
  assert.equal(calledUrl.searchParams.get('author'), 'Donna Tartt');
  assert.equal(calledUrl.searchParams.get('subject'), 'dark_academia');
  assert.equal(calledUrl.searchParams.get('sort'), 'new');
  assert.equal(result.hasMore, true);
  assert.equal(result.totalItems, 39);
  assert.equal(result.items[0].workId, 'OL4321141W');

  await assert.rejects(
    () => searchOpenLibrary({ query: '', genre: 'All', fetchImpl: mockFetch }),
    (err) => err instanceof ExploreApiError && err.statusCode === 400
  );
});

test('getPopularByGenre queries subject endpoint and respects offset pagination', async () => {
  const mockFetch = createMockFetch({
    work_count: 100,
    works: [{ key: '/works/OL1W', title: 'Dune', authors: [{ name: 'Frank Herbert' }], cover_id: 123 }],
  });

  const res = await getPopularByGenre({
    genre: 'Speculative Fiction',
    limit: 12,
    offset: 12,
    fetchImpl: mockFetch,
  });

  const calledUrl = new URL(mockFetch.calls[0].url);
  assert.equal(calledUrl.pathname, '/subjects/science_fiction.json');
  assert.equal(calledUrl.searchParams.get('limit'), '12');
  assert.equal(calledUrl.searchParams.get('offset'), '12');
  assert.equal(res.hasMore, true);
  assert.equal(res.items[0].title, 'Dune');
});

test('getWorkDetails validates workId and normalizes description', async () => {
  const mockFetch = createMockFetch({
    title: 'The Secret History',
    description: { value: 'Under the influence of their charismatic classics professor...' },
    subjects: ['Dark Academia'],
    covers: [744854],
  });

  await assert.rejects(
    () => getWorkDetails('../secret', { fetchImpl: mockFetch }),
    (err) => err instanceof ExploreApiError && err.statusCode === 400
  );

  const detail = await getWorkDetails('/works/OL4321141W', { fetchImpl: mockFetch });
  assert.equal(detail.workId, 'OL4321141W');
  assert.ok(detail.description.includes('charismatic classics professor'));
  assert.equal(detail.coverImage, 'https://covers.openlibrary.org/b/id/744854-L.jpg');
});

test('fetch errors, timeouts, and HTTP 429 map to structured ExploreApiError', async () => {
  const rateLimitFetch = createMockFetch({}, { ok: false, status: 429 });
  await assert.rejects(
    () => searchOpenLibrary({ query: 'Homer', fetchImpl: rateLimitFetch }),
    (err) => err instanceof ExploreApiError && err.statusCode === 429 && err.code === 'EXPLORE_RATE_LIMIT'
  );

  const networkFail = async () => {
    throw new Error('ECONNREFUSED');
  };
  await assert.rejects(
    () => searchOpenLibrary({ query: 'Homer', fetchImpl: networkFail }),
    (err) => err instanceof ExploreApiError && err.statusCode === 503 && err.code === 'EXPLORE_NETWORK_ERROR'
  );

  const timeoutFail = async () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    throw err;
  };
  await assert.rejects(
    () => searchOpenLibrary({ query: 'Homer', fetchImpl: timeoutFail }),
    (err) => err instanceof ExploreApiError && err.statusCode === 504 && err.code === 'EXPLORE_TIMEOUT'
  );
});

test('author search keeps relevance ranking and prioritizes true author matches', async () => {
  const mockFetch = createMockFetch({
    numFound: 3,
    docs: [
      { key: '/works/OL1W', title: 'Foreword Book', author_name: ['G. K. Chesterton'] },
      { key: '/works/OL2W', title: 'And Then There Were None', author_name: ['Agatha Christie'] },
      { key: '/works/OL3W', title: 'Murder on the Orient Express', author_name: ['Agatha Christie'] },
    ],
  });

  const result = await searchOpenLibrary({
    query: 'Agatha Christie',
    mode: 'author',
    sort: 'popular',
    fetchImpl: mockFetch,
  });

  const calledUrl = new URL(mockFetch.calls[0].url);
  assert.equal(calledUrl.searchParams.get('author'), 'Agatha Christie');
  assert.equal(calledUrl.searchParams.get('sort'), null);
  assert.equal(result.items[0].author, 'Agatha Christie');
  assert.equal(result.items[1].author, 'Agatha Christie');
  assert.equal(result.items[2].author, 'G. K. Chesterton');

  const ordered = prioritizeAuthorMatches(
    [
      { title: 'Other', author: 'Someone Else' },
      { title: 'Exact', author: 'Ursula K. Le Guin' },
    ],
    'Ursula Le Guin'
  );
  assert.equal(ordered[0].title, 'Exact');
});

