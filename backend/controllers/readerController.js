import {
  ReaderApiError,
  fetchArchiveTextContent,
  getPopularFreeClassics,
  inspectArchiveItem,
  pipeArchivePdfResponse,
  searchFreePdfEditions,
} from '../utils/freeBooks.js';

export async function searchFreePdfs(req, res, next) {
  try {
    const title = typeof req.query.title === 'string' ? req.query.title.trim() : '';
    const author = typeof req.query.author === 'string' ? req.query.author.trim() : '';
    const limit = req.query.limit;
    const result = await searchFreePdfEditions({ title, author, limit });
    return res.json(result);
  } catch (err) {
    if (err instanceof ReaderApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}

export async function getFreeCatalog(req, res, next) {
  try {
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const page = req.query.page;
    const limit = req.query.limit;
    const result = await getPopularFreeClassics({ genre, page, limit });
    return res.json(result);
  } catch (err) {
    if (err instanceof ReaderApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}

export async function getFreeItemDetails(req, res, next) {
  try {
    const item = await inspectArchiveItem(req.params.identifier);
    if (!item) {
      return res.status(404).json({
        error: 'No unrestricted free PDF edition found for this identifier.',
        code: 'NO_FREE_PDF',
      });
    }
    return res.json({ edition: item });
  } catch (err) {
    if (err instanceof ReaderApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}

export async function streamFreePdf(req, res, next) {
  try {
    await pipeArchivePdfResponse(req.params.identifier, req.params.filename, req, res);
  } catch (err) {
    if (err instanceof ReaderApiError) {
      if (!res.headersSent) {
        return res.status(err.statusCode).json({ error: err.message, code: err.code });
      }
      return res.end();
    }
    return next(err);
  }
}

export async function getFreeText(req, res, next) {
  try {
    const content = await fetchArchiveTextContent(req.params.identifier, req.params.filename);
    return res.json({ content, length: content.length });
  } catch (err) {
    if (err instanceof ReaderApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}
