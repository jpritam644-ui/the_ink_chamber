export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(0)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Maps a reader page (1..readerTotal) to the catalog book's totalPages (0..bookTotal).
 * Ensures reaching the final reader page always maps cleanly to bookTotal.
 */
export function mapReaderPageToBookPage(readerPage, readerTotal, bookTotal) {
  const safeReaderTotal = Math.max(1, Math.floor(Number(readerTotal) || 1));
  const safeReaderPage = Math.max(1, Math.min(safeReaderTotal, Math.floor(Number(readerPage) || 1)));
  const safeBookTotal = Math.max(1, Math.floor(Number(bookTotal) || safeReaderTotal));

  if (safeReaderTotal === safeBookTotal) {
    return safeReaderPage;
  }
  if (safeReaderPage >= safeReaderTotal) {
    return safeBookTotal;
  }
  if (safeReaderPage === 1 && safeBookTotal > 1) {
    return 1;
  }
  return Math.max(1, Math.min(safeBookTotal, Math.round((safeReaderPage / safeReaderTotal) * safeBookTotal)));
}

/**
 * Maps a catalog book's currentPage back to an approximate starting reader page.
 */
export function mapBookPageToReaderPage(bookPage, bookTotal, readerTotal) {
  const safeBookTotal = Math.max(1, Math.floor(Number(bookTotal) || 1));
  const safeBookPage = Math.max(0, Math.min(safeBookTotal, Math.floor(Number(bookPage) || 0)));
  const safeReaderTotal = Math.max(1, Math.floor(Number(readerTotal) || safeBookTotal));

  if (safeBookPage <= 0) return 1;
  if (safeBookPage >= safeBookTotal) return safeReaderTotal;
  if (safeBookTotal === safeReaderTotal) return safeBookPage;
  return Math.max(1, Math.min(safeReaderTotal, Math.round((safeBookPage / safeBookTotal) * safeReaderTotal)));
}

/**
 * Splits raw plain-text book content into balanced readable pages of paragraphs.
 */
export function paginateBookText(rawText = '', targetCharsPerPage = 1900) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return [''];
  }

  const normalized = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const rawParagraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t]*\n[ \t]*/g, ' ').replace(/[ \t]{2,}/g, ' ').trim())
    .filter(Boolean);

  if (rawParagraphs.length === 0) return [normalized.slice(0, targetCharsPerPage)];

  const pages = [];
  let buffer = [];
  let charCount = 0;

  for (const para of rawParagraphs) {
    // Hard-split extraordinarily long OCR blocks on sentence or space boundaries
    if (para.length > targetCharsPerPage * 1.4) {
      if (buffer.length > 0) {
        pages.push(buffer.join('\n\n'));
        buffer = [];
        charCount = 0;
      }
      let cursor = 0;
      while (cursor < para.length) {
        let end = Math.min(para.length, cursor + targetCharsPerPage);
        if (end < para.length) {
          const slice = para.slice(cursor, end);
          const sentenceBreak = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
          if (sentenceBreak > targetCharsPerPage * 0.55) {
            end = cursor + sentenceBreak + 1;
          } else {
            const spaceBreak = slice.lastIndexOf(' ');
            if (spaceBreak > targetCharsPerPage * 0.55) end = cursor + spaceBreak;
          }
        }
        pages.push(para.slice(cursor, end).trim());
        cursor = end;
      }
      continue;
    }

    if (charCount > 0 && charCount + para.length > targetCharsPerPage) {
      pages.push(buffer.join('\n\n'));
      buffer = [para];
      charCount = para.length;
    } else {
      buffer.push(para);
      charCount += para.length + 2;
    }
  }

  if (buffer.length > 0) {
    pages.push(buffer.join('\n\n'));
  }

  return pages.length > 0 ? pages : [''];
}
