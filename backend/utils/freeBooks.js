import { Readable } from 'node:stream';

export const MAX_PDF_BYTES = 60 * 1024 * 1024; // 60 MB safety cap
export const MAX_TEXT_BYTES = 5 * 1024 * 1024; // 5 MB safety cap
const MAX_REDIRECTS = 4;

export class ReaderApiError extends Error {
  constructor(message, statusCode = 502, code = 'READER_ERROR') {
    super(message);
    this.name = 'ReaderApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isValidArchiveIdentifier(id) {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length < 2 || trimmed.length > 140) return false;
  if (trimmed.includes('..')) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,139}$/.test(trimmed);
}

export function isValidArchiveFilename(filename, allowedExtensions = ['.pdf', '.txt']) {
  if (typeof filename !== 'string') return false;
  const trimmed = filename.trim();
  if (!trimmed || trimmed.length > 220) return false;
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..') || trimmed.includes('\0')) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return allowedExtensions.some((ext) => lower.endsWith(ext));
}

export function isAllowedArchiveUrl(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'archive.org' || host.endsWith('.archive.org');
  } catch {
    return false;
  }
}

export function sanitizeLuceneTerm(raw = '') {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

export function buildArchiveCoverUrl(identifier) {
  if (!isValidArchiveIdentifier(identifier)) return '';
  return `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
}

export function pickBestPdfFile(files = []) {
  if (!Array.isArray(files)) return null;
  const candidates = files.filter((f) => {
    if (!f || typeof f.name !== 'string') return false;
    if (f.private === 'true' || f.private === true) return false;
    if (!isValidArchiveFilename(f.name, ['.pdf'])) return false;
    const lowerName = f.name.toLowerCase();
    if (lowerName.includes('_encrypted') || lowerName.endsWith('_bw.pdf')) return false;
    const size = Number(f.size || 0);
    if (Number.isFinite(size) && size > 0 && (size < 15000 || size > MAX_PDF_BYTES)) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  const score = (f) => {
    let s = 0;
    const fmt = String(f.format || '').toLowerCase();
    const name = f.name.toLowerCase();
    if (fmt === 'text pdf') s += 40;
    else if (fmt.includes('pdf')) s += 20;
    if (!name.includes('preview') && !name.includes('sample') && !name.includes('abridged')) s += 15;
    if (name.endsWith('_text.pdf')) s += 5;
    const size = Number(f.size || 0);
    if (size > 200000 && size < 25 * 1024 * 1024) s += 10;
    return s;
  };

  candidates.sort((a, b) => score(b) - score(a));
  return candidates[0];
}

export function pickBestTextFile(files = []) {
  if (!Array.isArray(files)) return null;
  const candidates = files.filter((f) => {
    if (!f || typeof f.name !== 'string') return false;
    if (f.private === 'true' || f.private === true) return false;
    if (!isValidArchiveFilename(f.name, ['.txt'])) return false;
    const size = Number(f.size || 0);
    if (Number.isFinite(size) && size > 0 && (size < 1000 || size > MAX_TEXT_BYTES)) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const aDjvu = a.name.toLowerCase().endsWith('_djvu.txt') ? 1 : 0;
    const bDjvu = b.name.toLowerCase().endsWith('_djvu.txt') ? 1 : 0;
    return bDjvu - aDjvu;
  });
  return candidates[0];
}

export async function fetchWithSafeRedirects(urlStr, { headers = {}, method = 'GET', timeoutMs = 12000, fetchImpl = globalThis.fetch } = {}) {
  let currentUrl = urlStr;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isAllowedArchiveUrl(currentUrl)) {
      throw new ReaderApiError('Blocked untrusted archive redirect URL.', 400, 'UNTRUSTED_URL');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetchImpl(currentUrl, {
        method,
        headers: {
          'User-Agent': 'TheInkChamber/1.0 (Personal Library Reader)',
          ...headers,
        },
        redirect: 'manual',
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new ReaderApiError('The free book archive took too long to respond. Please retry.', 504, 'ARCHIVE_TIMEOUT');
      }
      throw new ReaderApiError('Unable to connect to the free book archive right now.', 503, 'ARCHIVE_UNAVAILABLE');
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new ReaderApiError('Invalid redirect received from book archive.', 502, 'BAD_REDIRECT');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedArchiveUrl(nextUrl)) {
        throw new ReaderApiError('Archive redirected to a disallowed host.', 400, 'UNTRUSTED_REDIRECT');
      }
      currentUrl = nextUrl;
      continue;
    }

    return response;
  }

  throw new ReaderApiError('Too many redirects while fetching book file.', 502, 'TOO_MANY_REDIRECTS');
}

function normalizeCreator(creator) {
  if (Array.isArray(creator)) {
    return creator.map((c) => String(c || '').trim()).filter(Boolean).slice(0, 2).join(', ');
  }
  return typeof creator === 'string' ? creator.trim() : '';
}

function scoreArchiveDoc(doc, targetTitle = '', targetAuthor = '') {
  let score = 0;
  const docTitle = String(doc.title || '').toLowerCase();
  const docCreator = normalizeCreator(doc.creator).toLowerCase();
  const tTitle = targetTitle.toLowerCase().trim();
  const tAuthor = targetAuthor.toLowerCase().trim();

  if (tTitle) {
    if (docTitle === tTitle) score += 80;
    else if (docTitle.includes(tTitle)) score += 45;
  }
  if (tAuthor) {
    const lastToken = tAuthor.split(/\s+/).filter(Boolean).pop() || tAuthor;
    if (docCreator.includes(tAuthor)) score += 40;
    else if (lastToken.length >= 3 && docCreator.includes(lastToken)) score += 25;
  }

  // Penalize noisy non-standard editions
  const noisyWords = ['shorthand', 'braille', 'study guide', 'cliff notes', 'sparknotes', 'summary', 'worksheets', 'quiz', 'guide to'];
  for (const word of noisyWords) {
    if (docTitle.includes(word)) score -= 45;
  }

  const downloads = Number(doc.downloads || 0);
  if (downloads > 0) {
    score += Math.min(35, Math.log10(downloads + 1) * 7);
  }
  return score;
}

export async function inspectArchiveItem(identifier, { fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  if (!isValidArchiveIdentifier(identifier)) return null;
  const url = `https://archive.org/metadata/${encodeURIComponent(identifier)}`;
  const res = await fetchWithSafeRedirects(url, { fetchImpl, timeoutMs, headers: { Accept: 'application/json' } });
  if (!res.ok) return null;

  let data;
  try {
    data = await res.json();
  } catch {
    return null;
  }

  const meta = data?.metadata || {};
  if (meta['access-restricted-item'] === 'true' || meta['access-restricted-item'] === true) {
    return null;
  }

  const pdfFile = pickBestPdfFile(data?.files);
  if (!pdfFile) return null;

  const textFile = pickBestTextFile(data?.files);
  const yearMatch = String(meta.year || meta.date || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
  const pageCountRaw = Number(meta.imagecount || 0);

  return {
    provider: 'internet-archive',
    identifier,
    filename: pdfFile.name,
    textFilename: textFile ? textFile.name : '',
    title: Array.isArray(meta.title) ? String(meta.title[0] || identifier) : String(meta.title || identifier),
    author: normalizeCreator(meta.creator),
    year: yearMatch ? Number(yearMatch[1]) : null,
    fileSize: Number(pdfFile.size || 0) || null,
    estimatedPages: Number.isInteger(pageCountRaw) && pageCountRaw > 0 ? pageCountRaw : null,
    language: Array.isArray(meta.language) ? String(meta.language[0] || '') : String(meta.language || ''),
    coverUrl: buildArchiveCoverUrl(identifier),
    streamUrl: `/api/reader/stream/${encodeURIComponent(identifier)}/${encodeURIComponent(pdfFile.name)}`,
    textUrl: textFile
      ? `/api/reader/text/${encodeURIComponent(identifier)}/${encodeURIComponent(textFile.name)}`
      : '',
    sourceUrl: `https://archive.org/details/${encodeURIComponent(identifier)}`,
  };
}

export async function searchFreePdfEditions({
  title = '',
  author = '',
  limit = 6,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
} = {}) {
  const safeTitle = sanitizeLuceneTerm(title);
  const safeAuthor = sanitizeLuceneTerm(author);
  const safeLimit = Math.min(12, Math.max(1, Number.parseInt(limit, 10) || 6));

  if (!safeTitle && !safeAuthor) {
    throw new ReaderApiError('Provide a book title or author to search free PDFs.', 400, 'EMPTY_QUERY');
  }

  const clauses = ['mediatype:texts', 'format:"Text PDF"', 'NOT access-restricted-item:true'];
  if (safeTitle) clauses.push(`title:(${safeTitle})`);
  if (safeAuthor) clauses.push(`creator:(${safeAuthor})`);

  const buildSearchUrl = (q) => {
    const url = new URL('https://archive.org/advancedsearch.php');
    url.searchParams.set('q', q);
    url.searchParams.append('fl[]', 'identifier');
    url.searchParams.append('fl[]', 'title');
    url.searchParams.append('fl[]', 'creator');
    url.searchParams.append('fl[]', 'year');
    url.searchParams.append('fl[]', 'downloads');
    url.searchParams.append('fl[]', 'language');
    url.searchParams.append('sort[]', 'downloads desc');
    url.searchParams.set('rows', '16');
    url.searchParams.set('output', 'json');
    return url.toString();
  };

  let res = await fetchWithSafeRedirects(buildSearchUrl(clauses.join(' AND ')), {
    fetchImpl,
    timeoutMs,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new ReaderApiError(`Free book archive returned HTTP ${res.status}.`, 502, 'ARCHIVE_ERROR');
  }

  let data = await res.json();
  let docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];

  // Retry once by title only if title+author was too strict
  if (docs.length === 0 && safeTitle && safeAuthor) {
    const relaxedClauses = ['mediatype:texts', 'format:"Text PDF"', 'NOT access-restricted-item:true', `title:(${safeTitle})`];
    res = await fetchWithSafeRedirects(buildSearchUrl(relaxedClauses.join(' AND ')), {
      fetchImpl,
      timeoutMs,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      data = await res.json();
      docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
    }
  }

  const ranked = docs
    .filter((d) => isValidArchiveIdentifier(d?.identifier))
    .map((doc) => ({ doc, score: scoreArchiveDoc(doc, safeTitle, safeAuthor) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, safeLimit + 3);

  const inspected = await Promise.all(
    ranked.map(async ({ doc, score }) => {
      try {
        const item = await inspectArchiveItem(doc.identifier, { fetchImpl, timeoutMs: 7000 });
        if (!item) return null;
        return {
          ...item,
          downloads: Number(doc.downloads || 0),
          matchScore: Math.round(score),
        };
      } catch {
        return null;
      }
    })
  );

  const editions = inspected.filter(Boolean).slice(0, safeLimit);
  return {
    editions,
    totalFound: Number(data?.response?.numFound || editions.length),
  };
}

export async function getPopularFreeClassics({
  genre = '',
  page = 1,
  limit = 12,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10000,
} = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(24, Math.max(1, Number.parseInt(limit, 10) || 12));
  const safeGenre = sanitizeLuceneTerm(genre);

  const clauses = [
    'mediatype:texts',
    'format:"Text PDF"',
    'NOT access-restricted-item:true',
    'language:(eng OR English)',
    'collection:(gutenberg OR americana OR universallibrary OR standardebooks)',
  ];
  if (safeGenre && safeGenre.toLowerCase() !== 'all') {
    clauses.push(`subject:(${safeGenre})`);
  } else {
    clauses.push('subject:(fiction OR literature OR classic OR novel OR philosophy OR poetry)');
  }

  const url = new URL('https://archive.org/advancedsearch.php');
  url.searchParams.set('q', clauses.join(' AND '));
  url.searchParams.append('fl[]', 'identifier');
  url.searchParams.append('fl[]', 'title');
  url.searchParams.append('fl[]', 'creator');
  url.searchParams.append('fl[]', 'year');
  url.searchParams.append('fl[]', 'downloads');
  url.searchParams.append('fl[]', 'subject');
  url.searchParams.append('sort[]', 'downloads desc');
  url.searchParams.set('rows', String(safeLimit));
  url.searchParams.set('page', String(safePage));
  url.searchParams.set('output', 'json');

  const res = await fetchWithSafeRedirects(url.toString(), {
    fetchImpl,
    timeoutMs,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new ReaderApiError(`Free book archive returned HTTP ${res.status}.`, 502, 'ARCHIVE_ERROR');
  }
  const data = await res.json();
  const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
  const totalItems = Number(data?.response?.numFound || docs.length);

  const items = docs
    .filter((d) => isValidArchiveIdentifier(d?.identifier))
    .map((d) => {
      const yearMatch = String(d.year || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/);
      return {
        identifier: d.identifier,
        title: Array.isArray(d.title) ? String(d.title[0] || 'Untitled') : String(d.title || 'Untitled'),
        author: normalizeCreator(d.creator) || 'Unknown Author',
        year: yearMatch ? Number(yearMatch[1]) : null,
        downloads: Number(d.downloads || 0),
        coverImage: buildArchiveCoverUrl(d.identifier),
        sourceUrl: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
        freeReadable: true,
      };
    });

  return {
    items,
    totalItems,
    page: safePage,
    limit: safeLimit,
    hasMore: safePage * safeLimit < totalItems && items.length > 0,
  };
}

export async function fetchArchiveTextContent(identifier, filename, { fetchImpl = globalThis.fetch, timeoutMs = 15000 } = {}) {
  if (!isValidArchiveIdentifier(identifier) || !isValidArchiveFilename(filename, ['.txt'])) {
    throw new ReaderApiError('Invalid book text identifier or filename.', 400, 'INVALID_PATH');
  }
  const url = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(filename)}`;
  const res = await fetchWithSafeRedirects(url, { fetchImpl, timeoutMs });
  if (!res.ok) {
    throw new ReaderApiError(`Unable to fetch full text (HTTP ${res.status}).`, res.status === 404 ? 404 : 502, 'TEXT_FETCH_FAILED');
  }
  const contentLength = Number(res.headers.get('content-length') || 0);
  if (contentLength > MAX_TEXT_BYTES) {
    throw new ReaderApiError('This text file is too large for inline reading.', 413, 'TEXT_TOO_LARGE');
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > MAX_TEXT_BYTES) {
    throw new ReaderApiError('This text file is too large for inline reading.', 413, 'TEXT_TOO_LARGE');
  }
  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  return rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export async function pipeArchivePdfResponse(identifier, filename, req, res, { fetchImpl = globalThis.fetch } = {}) {
  if (!isValidArchiveIdentifier(identifier) || !isValidArchiveFilename(filename, ['.pdf'])) {
    throw new ReaderApiError('Invalid PDF identifier or filename.', 400, 'INVALID_PATH');
  }
  const url = `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(filename)}`;
  const outboundHeaders = { Accept: 'application/pdf' };
  if (typeof req.headers.range === 'string' && /^bytes=\d*-\d*$/.test(req.headers.range.trim())) {
    outboundHeaders.Range = req.headers.range.trim();
  }

  const upstream = await fetchWithSafeRedirects(url, {
    fetchImpl,
    timeoutMs: 25000,
    headers: outboundHeaders,
  });

  if (!upstream.ok && upstream.status !== 206) {
    throw new ReaderApiError(
      upstream.status === 404 ? 'PDF edition not found on Internet Archive.' : `Failed to load PDF (HTTP ${upstream.status}).`,
      upstream.status === 404 ? 404 : 502,
      'PDF_FETCH_FAILED'
    );
  }

  const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
  if (contentType && !contentType.includes('pdf') && !contentType.includes('octet-stream')) {
    throw new ReaderApiError('Remote file is not a valid PDF document.', 415, 'INVALID_CONTENT_TYPE');
  }

  const contentLength = Number(upstream.headers.get('content-length') || 0);
  if (contentLength > MAX_PDF_BYTES) {
    throw new ReaderApiError('This PDF exceeds the 60 MB inline reader limit.', 413, 'PDF_TOO_LARGE');
  }

  res.status(upstream.status);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  const acceptRanges = upstream.headers.get('accept-ranges');
  if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
  const contentRange = upstream.headers.get('content-range');
  if (contentRange) res.setHeader('Content-Range', contentRange);
  if (contentLength > 0) res.setHeader('Content-Length', String(contentLength));

  if (!upstream.body) {
    res.end();
    return;
  }

  const nodeStream = Readable.fromWeb(upstream.body);
  let bytesSent = 0;
  nodeStream.on('data', (chunk) => {
    bytesSent += chunk.length;
    if (bytesSent > MAX_PDF_BYTES) {
      nodeStream.destroy(new Error('PDF size limit exceeded'));
    }
  });
  nodeStream.on('error', () => {
    if (!res.headersSent) {
      res.status(502).json({ error: 'PDF stream interrupted.' });
    } else {
      res.end();
    }
  });
  res.on('close', () => {
    if (!nodeStream.destroyed) nodeStream.destroy();
  });
  nodeStream.pipe(res);
}
