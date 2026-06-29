// Wraps async route handlers so thrown/rejected errors reach the
// central error handler without try/catch boilerplate everywhere.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export default asyncHandler;
