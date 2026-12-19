import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractErrorMessage(err, fallback = 'An unexpected error occurred.') {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export const healthService = {
  getStatus: () => api.get('/health').then((r) => r.data),
};

export const bookService = {
  getAll: (params = {}) => api.get('/books', { params }).then((r) => r.data),
  getById: (id) => api.get(`/books/${id}`).then((r) => r.data),
  getRandom: (params = {}) => api.get('/books/random', { params }).then((r) => r.data),
  markViewed: (id) => api.post(`/books/${id}/view`).then((r) => r.data),
  clearViewed: () => api.post('/books/views/clear').then((r) => r.data),
  create: (payload) => api.post('/books', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/books/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/books/${id}`).then((r) => r.data),
};

export const journalService = {
  getAll: (params = {}) => api.get('/journal', { params }).then((r) => r.data),
  create: (payload) => api.post('/journal', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/journal/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/journal/${id}`).then((r) => r.data),
};

export const goalService = {
  getAll: () => api.get('/goals').then((r) => r.data),
  create: (payload) => api.post('/goals', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/goals/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/goals/${id}`).then((r) => r.data),
};

export const statsService = {
  getOverview: (year) => api.get('/stats', { params: year ? { year } : {} }).then((r) => r.data),
  getReadingActivity: (year) => api.get('/stats/reading-activity', { params: year ? { year } : {} }).then((r) => r.data),
  getGenres: () => api.get('/stats/genres').then((r) => r.data),
};

export const exploreService = {
  getGenres: () => api.get('/explore/genres').then((r) => r.data),
  search: ({ q = '', mode = 'all', genre = '', sort = 'popular', page = 1, limit = 20 }) =>
    api
      .get('/explore/search', {
        params: {
          ...(q ? { q } : {}),
          mode,
          ...(genre ? { genre } : {}),
          sort,
          page,
          limit,
        },
      })
      .then((r) => r.data),
  getSuggestions: ({ genre, limit = 16, offset = 0 }) =>
    api.get('/explore/suggestions', { params: { genre, limit, offset } }).then((r) => r.data),
  getWorkDetail: (workId) => api.get(`/explore/work/${encodeURIComponent(workId)}`).then((r) => r.data),
};

export const readerService = {
  searchPdfs: ({ title = '', author = '', limit = 6 }) =>
    api
      .get('/reader/search', {
        params: {
          ...(title ? { title } : {}),
          ...(author ? { author } : {}),
          limit,
        },
        timeout: 25000,
      })
      .then((r) => r.data),
  getFreeCatalog: ({ genre = '', page = 1, limit = 12 } = {}) =>
    api
      .get('/reader/catalog', {
        params: { ...(genre ? { genre } : {}), page, limit },
        timeout: 20000,
      })
      .then((r) => r.data),
  getItem: (identifier) =>
    api.get(`/reader/item/${encodeURIComponent(identifier)}`, { timeout: 15000 }).then((r) => r.data),
  getText: (identifier, filename) =>
    api
      .get(`/reader/text/${encodeURIComponent(identifier)}/${encodeURIComponent(filename)}`, {
        timeout: 25000,
      })
      .then((r) => r.data),
  buildStreamUrl: (identifier, filename) =>
    `/api/reader/stream/${encodeURIComponent(identifier)}/${encodeURIComponent(filename)}`,
};

export default api;
