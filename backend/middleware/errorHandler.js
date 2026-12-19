export function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  }
  return next();
}

export function errorHandler(err, req, res, _next) {
  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier.' });
  }

  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      error: messages[0] || 'Validation failed.',
      details: messages,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      error: 'A record with that unique value already exists.',
    });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  const status = err?.statusCode || err?.status || 500;
  const message = status >= 500 ? 'Internal server error.' : (err?.message || 'Request failed.');

  if (status >= 500) {
    console.error('[Server Error]', err);
  }

  return res.status(status).json({ error: message });
}
