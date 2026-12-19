import {
  EXPLORE_GENRES,
  EXPLORE_MODES,
  EXPLORE_SORTS,
  ExploreApiError,
  getPopularByGenre,
  getWorkDetails,
  searchOpenLibrary,
} from '../utils/openLibrary.js';

export async function listExploreGenres(_req, res) {
  return res.json({ genres: EXPLORE_GENRES });
}

export async function searchCatalogOnline(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const mode = typeof req.query.mode === 'string' ? req.query.mode.trim().toLowerCase() : 'all';
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim().toLowerCase() : 'popular';
    const page = req.query.page;
    const limit = req.query.limit;

    if (!EXPLORE_MODES.includes(mode)) {
      return res.status(400).json({
        error: `Search mode must be one of: ${EXPLORE_MODES.join(', ')}.`,
        code: 'INVALID_MODE',
      });
    }

    if (!EXPLORE_SORTS.includes(sort)) {
      return res.status(400).json({
        error: `Sort must be one of: ${EXPLORE_SORTS.join(', ')}.`,
        code: 'INVALID_SORT',
      });
    }

    const result = await searchOpenLibrary({
      query: q,
      mode,
      genre,
      sort,
      page,
      limit,
    });
    return res.json(result);
  } catch (err) {
    if (err instanceof ExploreApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}

export async function getGenreSuggestions(req, res, next) {
  try {
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const limit = req.query.limit;
    const offset = req.query.offset;

    const result = await getPopularByGenre({ genre, limit, offset });
    return res.json(result);
  } catch (err) {
    if (err instanceof ExploreApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}

export async function getExploreWorkDetail(req, res, next) {
  try {
    const detail = await getWorkDetails(req.params.workId);
    return res.json({ work: detail });
  } catch (err) {
    if (err instanceof ExploreApiError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    return next(err);
  }
}
