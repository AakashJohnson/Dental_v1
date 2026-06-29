// Standard API response helpers — keeps every endpoint shape consistent
// with the documented { success, message, data } envelope.

export function ok(res, data = null, message) {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  return res.json(body);
}

export function created(res, data = null, message = 'Created') {
  return res.status(201).json({ success: true, message, data });
}

export function fail(res, status, message, errors) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(status).json(body);
}

// Build a paginated payload { items, pagination }
export function paginate(items, { page, limit, total }) {
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
