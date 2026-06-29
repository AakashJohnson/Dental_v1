import { apiGet } from './client.js';

export function getColleges(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(clean).toString();
  return apiGet(`/colleges${qs ? `?${qs}` : ''}`);
}
