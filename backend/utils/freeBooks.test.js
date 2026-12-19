import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ReaderApiError,
  fetchWithSafeRedirects,
  isAllowedArchiveUrl,
  isValidArchiveFilename,
  isValidArchiveIdentifier,
  pickBestPdfFile,
  pickBestTextFile,
  sanitizeLuceneTerm,
  searchFreePdfEditions,
} from './freeBooks.js';
import {
  formatFileSize,
  mapBookPageToReaderPage,
  mapReaderPageToBookPage,
  paginateBookText,
} from '../../src/utils/readerHelpers.js';

test('Archive identifier, filename, and URL validators block traversal and untrusted hosts', () => {
  assert.equal(isValidArchiveIdentifier('aliceinwonderlan00carriala'), true);
  assert.equal(isValidArchiveIdentifier('pride-and-prejudice_1918'), true);
  assert.equal(isValidArchiveIdentifier('../secret'), false);
  assert.equal(isValidArchiveIdentifier('foo/bar'), false);
  assert.equal(isValidArchiveIdentifier('a'), false);

  assert.equal(isValidArchiveFilename('book.pdf', ['.pdf']), true);
  assert.equal(isValidArchiveFilename('book_djvu.txt', ['.txt']), true);
  assert.equal(isValidArchiveFilename('../book.pdf', ['.pdf']), false);
  assert.equal(isValidArchiveFilename('dir/book.pdf', ['.pdf']), false);
  assert.equal(isValidArchiveFilename('book.exe', ['.pdf']), false);

  assert.equal(isAllowedArchiveUrl('https://archive.org/download/id/book.pdf'), true);
  assert.equal(isAllowedArchiveUrl('https://dn790000.ca.archive.org/0/items/id/book.pdf'), true);
  assert.equal(isAllowedArchiveUrl('http://archive.org/download/id/book.pdf'), false);
  assert.equal(isAllowedArchiveUrl('https://evil-archive.org/book.pdf'), false);
  assert.equal(isAllowedArchiveUrl('https://127.0.0.1/book.pdf'), false);
  assert.equal(isAllowedArchiveUrl('https://169.254.169.254/latest/meta-data/'), false);
});

test('pickBestPdfFile and pickBestTextFile skip private/encrypted files and rank clean editions', () => {
  const files = [
    { name: 'priv.pdf', format: 'Text PDF', size: '500000', private: 'true' },
    { name: 'enc_encrypted.pdf', format: 'Text PDF', size: '500000' },
    { name: 'tiny.pdf', format: 'Text PDF', size: '2000' },
    { name: 'scan.pdf', format: 'Image Container PDF', size: '900000' },
    { name: 'clean_text.pdf', format: 'Text PDF', size: '1200000' },
    { name: 'notes.txt', format: 'Text', size: '12000' },
    { name: 'book_djvu.txt', format: 'DjVuTXT', size: '80000' },
  ];
  assert.equal(pickBestPdfFile(files)?.name, 'clean_text.pdf');
  assert.equal(pickBestTextFile(files)?.name, 'book_djvu.txt');
});

test('sanitizeLuceneTerm removes query injection operators', () => {
  assert.equal(sanitizeLuceneTerm('Pride & Prejudice: (1813)*'), 'Pride Prejudice 1813');
});

test('fetchWithSafeRedirects follows archive.org redirects and blocks untrusted redirect targets', async () => {
  let hop = 0;
  const safeRedirectFetch = async () => {
    hop += 1;
    if (hop === 1) {
      return {
        status: 302,
        ok: false,
        headers: new Map([['location', 'https://ia601600.us.archive.org/0/items/demo/demo.pdf']]),
      };
    }
    return { status: 200, ok: true, headers: new Map() };
  };
  const okRes = await fetchWithSafeRedirects('https://archive.org/download/demo/demo.pdf', {
    fetchImpl: safeRedirectFetch,
  });
  assert.equal(okRes.status, 200);
  assert.equal(hop, 2);

  const evilRedirectFetch = async () => ({
    status: 302,
    ok: false,
    headers: new Map([['location', 'https://evil.example.com/payload.pdf']]),
  });
  await assert.rejects(
    () =>
      fetchWithSafeRedirects('https://archive.org/download/demo/demo.pdf', {
        fetchImpl: evilRedirectFetch,
      }),
    (err) => err instanceof ReaderApiError && err.code === 'UNTRUSTED_REDIRECT'
  );
});

test('searchFreePdfEditions returns verified unrestricted editions and rejects restricted items', async () => {
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('advancedsearch.php')) {
      return {
        status: 200,
        ok: true,
        headers: new Map(),
        json: async () => ({
          response: {
            numFound: 2,
            docs: [
              { identifier: 'restricted_item', title: 'Pride and Prejudice', creator: 'Jane Austen', downloads: 50000 },
              { identifier: 'open_pride_1918', title: 'Pride and Prejudice', creator: 'Jane Austen', downloads: 25000 },
            ],
          },
        }),
      };
    }
    if (u.includes('/metadata/restricted_item')) {
      return {
        status: 200,
        ok: true,
        headers: new Map(),
        json: async () => ({
          metadata: { title: 'Pride and Prejudice', 'access-restricted-item': 'true' },
          files: [{ name: 'restricted.pdf', format: 'Text PDF', size: '500000' }],
        }),
      };
    }
    if (u.includes('/metadata/open_pride_1918')) {
      return {
        status: 200,
        ok: true,
        headers: new Map(),
        json: async () => ({
          metadata: { title: 'Pride and Prejudice', creator: 'Jane Austen', year: '1918', imagecount: '360' },
          files: [
            { name: 'pride.pdf', format: 'Text PDF', size: '2400000' },
            { name: 'pride_djvu.txt', format: 'DjVuTXT', size: '680000' },
          ],
        }),
      };
    }
    return { status: 404, ok: false, headers: new Map() };
  };

  const result = await searchFreePdfEditions({
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    limit: 5,
    fetchImpl: mockFetch,
  });

  assert.equal(result.editions.length, 1);
  assert.equal(result.editions[0].identifier, 'open_pride_1918');
  assert.equal(result.editions[0].filename, 'pride.pdf');
  assert.equal(result.editions[0].textFilename, 'pride_djvu.txt');
  assert.equal(result.editions[0].streamUrl, '/api/reader/stream/open_pride_1918/pride.pdf');
});

test('readerHelpers accurately maps pages across differing totals and paginates plain text', () => {
  assert.equal(mapReaderPageToBookPage(50, 100, 400), 200);
  assert.equal(mapReaderPageToBookPage(100, 100, 400), 400);
  assert.equal(mapReaderPageToBookPage(1, 100, 400), 1);
  assert.equal(mapBookPageToReaderPage(200, 400, 100), 50);
  assert.equal(mapBookPageToReaderPage(400, 400, 100), 100);
  assert.equal(formatFileSize(1536), '2 KB');
  assert.equal(formatFileSize(2621440), '2.5 MB');

  const sampleText = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1}. ` + 'Literary prose. '.repeat(25)).join('\n\n');
  const pages = paginateBookText(sampleText, 900);
  assert.ok(pages.length >= 4);
  assert.ok(pages.every((p) => p.trim().length > 0));
});
