import { GENRE_OPTIONS, sanitizeImageUrl } from './readingLogic.js';

export const EXPLORE_MODES = ['all', 'title', 'author', 'isbn'];
export const EXPLORE_SORTS = ['popular', 'new', 'old'];

export const EXPLORE_GENRES = [
  { id: 'Literary Fiction', label: 'Literary Fiction', subject: 'literary_fiction' },
  { id: 'Dark Academia', label: 'Dark Academia', subject: 'dark_academia' },
  { id: 'Fantasy', label: 'Fantasy', subject: 'fantasy' },
  { id: 'Historical Mystery', label: 'Historical Mystery', subject: 'mystery' },
  { id: 'Speculative Fiction', label: 'Speculative Fiction', subject: 'science_fiction' },
  { id: 'Classics', label: 'Classics', subject: 'classic_literature' },
  { id: 'Philosophy', label: 'Philosophy', subject: 'philosophy' },
  { id: 'Poetry', label: 'Poetry', subject: 'poetry' },
  { id: 'Biography', label: 'Biography', subject: 'biography' },
  { id: 'Essays', label: 'Essays', subject: 'essays' },
  { id: 'Romance', label: 'Romance', subject: 'romance' },
  { id: 'Horror', label: 'Horror', subject: 'horror' },
  { id: 'History', label: 'History', subject: 'history' },
  { id: 'Science', label: 'Science', subject: 'science' },
];

const SEARCH_FIELDS = [
  'key',
  'title',
  'author_name',
  'first_publish_year',
  'isbn',
  'cover_i',
  'number_of_pages_median',
  'publisher',
  'subject',
  'edition_count',
  'ratings_average',
].join(',');

export class ExploreApiError extends Error {
  constructor(message, statusCode = 502, code = 'EXPLORE_ERROR') {
    super(message);
    this.name = 'ExploreApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function cleanText(raw = '') {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ([.,;:!?)])/g, '$1')
    .replace(/(\() /g, '$1')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getGenreSubjectSlug(genre = '') {
  if (typeof genre !== 'string') return '';
  const trimmed = genre.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') return '';
  const match = EXPLORE_GENRES.find(
    (g) => g.id.toLowerCase() === trimmed.toLowerCase() || g.subject.toLowerCase() === trimmed.toLowerCase()
  );
  if (match) return match.subject;
  return trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function extractWorkId(key = '') {
  if (typeof key !== 'string') return '';
  const match = key.match(/\/works\/(OL\d+[A-Z])/i) || key.match(/^(OL\d+[A-Z])$/i);
  return match ? match[1].toUpperCase() : '';
}

export function buildCoverUrl({ coverId, isbn } = {}) {
  const numId = Number(coverId);
  if (Number.isInteger(numId) && numId > 0) {
    return `https://covers.openlibrary.org/b/id/${numId}-L.jpg`;
  }
  if (typeof isbn === 'string') {
    const cleanIsbn = isbn.replace(/[^0-9Xx]/g, '');
    if (cleanIsbn.length === 10 || cleanIsbn.length === 13) {
      return `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-L.jpg`;
    }
  }
  return '';
}

export function filterCleanSubjects(subjects = [], limit = 4) {
  if (!Array.isArray(subjects)) return [];
  const noisyPattern =
    /(:\s|\(|\bmaterials\b|\btranslations\b|\bearly works\b|\bfictional works\b|\bfictitious character\b|\bnylt\b|\bnyt\b|\breading level\b|\baccessible book\b|\bprotected daisy\b|\bin library\b)/i;
  const seen = new Set();
  const clean = [];
  for (const raw of subjects) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 36) continue;
    if (noisyPattern.test(trimmed)) continue;
    if (/^[A-Z0-9\s,&-]+$/.test(trimmed) && trimmed.length > 5) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(trimmed);
    if (clean.length >= limit) break;
  }
  return clean;
}

export function pickPreferredIsbn(isbns = []) {
  if (!Array.isArray(isbns) || isbns.length === 0) return '';
  const cleaned = isbns
    .map((val) => (typeof val === 'string' ? val.trim() : ''))
    .filter(Boolean);
  const isbn13 = cleaned.find((val) => val.replace(/[^0-9]/g, '').length === 13);
  if (isbn13) return isbn13.slice(0, 32);
  const isbn10 = cleaned.find((val) => val.replace(/[^0-9Xx]/g, '').length === 10);
  if (isbn10) return isbn10.slice(0, 32);
  return cleaned[0] ? cleaned[0].slice(0, 32) : '';
}

export function mapSubjectsToGenre(subjects = [], fallbackGenre = '') {
  if (fallbackGenre && GENRE_OPTIONS.includes(fallbackGenre)) {
    return fallbackGenre;
  }
  if (!Array.isArray(subjects) || subjects.length === 0) {
    return fallbackGenre || 'Literary Fiction';
  }
  const joined = subjects.slice(0, 20).join(' ').toLowerCase();
  if (joined.includes('dark academia')) return 'Dark Academia';
  if (joined.includes('fantasy')) return 'Fantasy';
  if (joined.includes('mystery') || joined.includes('detective') || joined.includes('crime')) {
    return 'Historical Mystery';
  }
  if (joined.includes('science fiction') || joined.includes('speculative') || joined.includes('dystopian')) {
    return 'Speculative Fiction';
  }
  if (joined.includes('philosophy') || joined.includes('ethics') || joined.includes('stoic')) {
    return 'Philosophy';
  }
  if (joined.includes('poetry') || joined.includes('verse')) return 'Poetry';
  if (joined.includes('biography') || joined.includes('autobiography') || joined.includes('memoir')) {
    return 'Biography';
  }
  if (joined.includes('essay')) return 'Essays';
  if (joined.includes('classic')) return 'Classics';
  return fallbackGenre || 'Literary Fiction';
}

export function normalizeSearchDoc(doc = {}, fallbackGenre = '') {
  const workId = extractWorkId(doc.key);
  const authors = Array.isArray(doc.author_name)
    ? doc.author_name.map((a) => String(a || '').trim()).filter(Boolean)
    : [];
  const isbn = pickPreferredIsbn(doc.isbn);
  const coverImage = sanitizeImageUrl(buildCoverUrl({ coverId: doc.cover_i, isbn })) || '';

  const rawYear = Number(doc.first_publish_year);
  const publicationYear = Number.isInteger(rawYear) && rawYear >= 1000 && rawYear <= 2100 ? rawYear : null;

  const rawPages = Number(doc.number_of_pages_median);
  const pageCount = Number.isInteger(rawPages) && rawPages > 0 && rawPages <= 50000 ? rawPages : null;

  const publishers = Array.isArray(doc.publisher)
    ? doc.publisher.map((p) => String(p || '').trim()).filter(Boolean)
    : [];

  const rawRating = Number(doc.ratings_average);
  const averageRating = Number.isFinite(rawRating) && rawRating > 0 ? Math.round(rawRating * 10) / 10 : null;

  const editionCount = Number.isInteger(Number(doc.edition_count)) ? Number(doc.edition_count) : 0;
  const genre = mapSubjectsToGenre(doc.subject, fallbackGenre);

  return {
    workId,
    title: typeof doc.title === 'string' && doc.title.trim() ? doc.title.trim().slice(0, 200) : 'Untitled Edition',
    author: authors.length > 0 ? authors.join(', ').slice(0, 140) : 'Unknown Author',
    description: '',
    isbn,
    publisher: publishers[0] ? publishers[0].slice(0, 120) : '',
    publishedDate: publicationYear ? String(publicationYear) : '',
    publicationYear,
    pageCount,
    coverImage,
    genre,
    subjects: filterCleanSubjects(doc.subject, 4),
    editionCount,
    averageRating,
    sourceUrl: workId ? `https://openlibrary.org/works/${workId}` : '',
  };
}

export function normalizeSubjectWork(work = {}, requestedGenre = '') {
  const workId = extractWorkId(work.key);
  const authors = Array.isArray(work.authors)
    ? work.authors.map((a) => String(a?.name || '').trim()).filter(Boolean)
    : [];
  const coverImage = sanitizeImageUrl(buildCoverUrl({ coverId: work.cover_id })) || '';

  const rawYear = Number(work.first_publish_year);
  const publicationYear = Number.isInteger(rawYear) && rawYear >= 1000 && rawYear <= 2100 ? rawYear : null;
  const editionCount = Number.isInteger(Number(work.edition_count)) ? Number(work.edition_count) : 0;
  const genre = mapSubjectsToGenre(work.subject, requestedGenre);

  return {
    workId,
    title: typeof work.title === 'string' && work.title.trim() ? work.title.trim().slice(0, 200) : 'Untitled Edition',
    author: authors.length > 0 ? authors.join(', ').slice(0, 140) : 'Unknown Author',
    description: '',
    isbn: '',
    publisher: '',
    publishedDate: publicationYear ? String(publicationYear) : '',
    publicationYear,
    pageCount: null,
    coverImage,
    genre,
    subjects: filterCleanSubjects(work.subject, 4),
    editionCount,
    averageRating: null,
    sourceUrl: workId ? `https://openlibrary.org/works/${workId}` : '',
  };
}

export function normalizeWorkDescription(rawDescription) {
  if (typeof rawDescription === 'string') {
    return cleanText(rawDescription).slice(0, 4000);
  }
  if (rawDescription && typeof rawDescription === 'object' && typeof rawDescription.value === 'string') {
    return cleanText(rawDescription.value).slice(0, 4000);
  }
  return '';
}

async function fetchJsonWithTimeout(url, fetchImpl, timeoutMs = 9000) {
  if (typeof fetchImpl !== 'function') {
    throw new ExploreApiError('Outbound HTTP client is unavailable.', 503, 'FETCH_UNAVAILABLE');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TheInkChamber/1.0 (Personal Library Catalog)',
      },
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ExploreApiError(
        'The online book catalog took too long to respond. Please retry in a moment.',
        504,
        'EXPLORE_TIMEOUT'
      );
    }
    throw new ExploreApiError(
      'Unable to reach the online book catalog right now. Your personal library remains fully available.',
      503,
      'EXPLORE_NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new ExploreApiError(
        'The online catalog is temporarily busy. Please wait a moment and retry.',
        429,
        'EXPLORE_RATE_LIMIT'
      );
    }
    if (response.status === 404) {
      throw new ExploreApiError('Book record not found in the online catalog.', 404, 'EXPLORE_NOT_FOUND');
    }
    throw new ExploreApiError(
      `The online book catalog returned an unexpected error (${response.status}).`,
      502,
      'EXPLORE_UPSTREAM_ERROR'
    );
  }

  try {
    return await response.json();
  } catch {
    throw new ExploreApiError('Received an unreadable response from the online book catalog.', 502, 'EXPLORE_PARSE_ERROR');
  }
}

export function prioritizeAuthorMatches(items = [], authorQuery = '') {
  const tokens = String(authorQuery || '')
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9]/g, ''))
    .filter((t) => t.length >= 2);
  if (tokens.length === 0 || !Array.isArray(items) || items.length < 2) return items;

  const scoreItem = (item) => {
    const authorText = String(item?.author || '').toLowerCase();
    const matchedCount = tokens.filter((tok) => authorText.includes(tok)).length;
    if (matchedCount === tokens.length) return 2;
    if (matchedCount > 0) return 1;
    return 0;
  };

  return items
    .map((item, idx) => ({ item, idx, score: scoreItem(item) }))
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((entry) => entry.item);
}

export async function searchOpenLibrary({
  query = '',
  mode = 'all',
  genre = '',
  sort = 'popular',
  page = 1,
  limit = 20,
  fetchImpl = globalThis.fetch,
  timeoutMs = 9000,
} = {}) {
  const safeQuery = typeof query === 'string' ? query.trim().replace(/\s+/g, ' ') : '';
  const safeGenre = typeof genre === 'string' ? genre.trim() : '';
  const safeMode = EXPLORE_MODES.includes(mode) ? mode : 'all';
  const safeSort = EXPLORE_SORTS.includes(sort) ? sort : 'popular';
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(40, Math.max(1, Number.parseInt(limit, 10) || 20));
  const subjectSlug = getGenreSubjectSlug(safeGenre);

  if (!safeQuery && !subjectSlug) {
    throw new ExploreApiError('Enter a book title, author, keyword, or choose a genre preference.', 400, 'EMPTY_QUERY');
  }
  if (safeQuery.length > 200) {
    throw new ExploreApiError('Search query must be 200 characters or fewer.', 400, 'QUERY_TOO_LONG');
  }

  const url = new URL('https://openlibrary.org/search.json');

  if (safeQuery) {
    if (safeMode === 'author') {
      url.searchParams.set('author', safeQuery);
    } else if (safeMode === 'title') {
      url.searchParams.set('title', safeQuery);
    } else if (safeMode === 'isbn') {
      const isbnClean = safeQuery.replace(/[^0-9Xx]/g, '');
      url.searchParams.set('isbn', isbnClean || safeQuery);
    } else {
      url.searchParams.set('q', safeQuery);
    }
    if (subjectSlug) {
      url.searchParams.set('subject', subjectSlug);
    }
  } else {
    url.searchParams.set('subject', subjectSlug);
  }

  url.searchParams.set('fields', SEARCH_FIELDS);
  url.searchParams.set('limit', String(safeLimit));
  url.searchParams.set('page', String(safePage));

  if (safeSort === 'new') {
    url.searchParams.set('sort', 'new');
  } else if (safeSort === 'old') {
    url.searchParams.set('sort', 'old');
  } else if (!safeQuery) {
    url.searchParams.set('sort', 'editions');
  }

  const data = await fetchJsonWithTimeout(url.toString(), fetchImpl, timeoutMs);
  const rawDocs = Array.isArray(data?.docs) ? data.docs : [];
  const normalizedItems = rawDocs.map((doc) => normalizeSearchDoc(doc, safeGenre && safeGenre !== 'All' ? safeGenre : ''));
  const items = safeMode === 'author' && safeQuery ? prioritizeAuthorMatches(normalizedItems, safeQuery) : normalizedItems;
  const totalItems = Number.isFinite(Number(data?.numFound)) ? Number(data.numFound) : items.length;

  return {
    items,
    totalItems,
    page: safePage,
    limit: safeLimit,
    hasMore: safePage * safeLimit < totalItems && items.length > 0,
    query: safeQuery,
    mode: safeMode,
    genre: safeGenre && safeGenre !== 'All' ? safeGenre : '',
    sort: safeSort,
  };
}

export async function getPopularByGenre({
  genre,
  limit = 16,
  offset = 0,
  fetchImpl = globalThis.fetch,
  timeoutMs = 9000,
} = {}) {
  const safeGenre = typeof genre === 'string' && genre.trim() ? genre.trim() : 'Classics';
  const subjectSlug = getGenreSubjectSlug(safeGenre);
  if (!subjectSlug) {
    throw new ExploreApiError('Choose a valid genre to load suggestions.', 400, 'INVALID_GENRE');
  }

  const safeLimit = Math.min(40, Math.max(1, Number.parseInt(limit, 10) || 16));
  const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);

  const url = new URL(`https://openlibrary.org/subjects/${encodeURIComponent(subjectSlug)}.json`);
  url.searchParams.set('limit', String(safeLimit));
  url.searchParams.set('offset', String(safeOffset));

  const data = await fetchJsonWithTimeout(url.toString(), fetchImpl, timeoutMs);
  const works = Array.isArray(data?.works) ? data.works : [];
  const items = works.map((w) => normalizeSubjectWork(w, safeGenre));
  const totalItems = Number.isFinite(Number(data?.work_count)) ? Number(data.work_count) : items.length;

  return {
    items,
    totalItems,
    genre: safeGenre,
    subject: subjectSlug,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + items.length < totalItems && items.length > 0,
  };
}

export async function getWorkDetails(workId, { fetchImpl = globalThis.fetch, timeoutMs = 9000 } = {}) {
  const cleanId = extractWorkId(workId);
  if (!cleanId) {
    throw new ExploreApiError('Invalid book work identifier.', 400, 'INVALID_WORK_ID');
  }

  const url = `https://openlibrary.org/works/${cleanId}.json`;
  const data = await fetchJsonWithTimeout(url, fetchImpl, timeoutMs);

  const description = normalizeWorkDescription(data?.description);
  const subjects = Array.isArray(data?.subjects)
    ? data.subjects.slice(0, 8).filter((s) => typeof s === 'string')
    : [];
  const firstCoverId = Array.isArray(data?.covers) ? data.covers.find((c) => Number(c) > 0) : null;
  const coverImage = firstCoverId ? buildCoverUrl({ coverId: firstCoverId }) : '';

  return {
    workId: cleanId,
    title: typeof data?.title === 'string' ? cleanText(data.title).slice(0, 200) : '',
    description,
    subjects,
    coverImage,
    genre: mapSubjectsToGenre(subjects),
    sourceUrl: `https://openlibrary.org/works/${cleanId}`,
  };
}
