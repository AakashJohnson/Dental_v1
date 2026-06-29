// Lightweight typed error so controllers can throw with an HTTP status.
export class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.expose = true;
  }
}

export const badRequest = (m, e) => new ApiError(400, m || 'Bad request', e);
export const unauthorized = (m) => new ApiError(401, m || 'Unauthorized');
export const forbidden = (m) => new ApiError(403, m || 'Forbidden');
export const notFound = (m) => new ApiError(404, m || 'Not found');
export const conflict = (m) => new ApiError(409, m || 'Conflict');

export default ApiError;
