import { apiGet, apiPost, apiPatch, apiPut } from './client.js';

export function listApplications(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  );
  const qs = new URLSearchParams(clean).toString();
  return apiGet(`/applications${qs ? `?${qs}` : ''}`);
}

export const getApplication = (id) => apiGet(`/applications/${id}`);
export const getApplicationReadiness = (id) => apiGet(`/applications/${id}/readiness`);
export const getApplicationCertificate = (id) => apiGet(`/applications/${id}/certificate`);
export const geocodePlace = (q) => apiGet(`/applications/geocode?q=${encodeURIComponent(q)}`);
export const measureDistance = (body) => apiPost('/applications/measure-distance', body);
export const createApplication = (body) => apiPost('/applications', body);
export const recordApplicationPayment = (id, body) => apiPost(`/applications/${id}/payment`, body);
export const submitApplication = (id) => apiPost(`/applications/${id}/submit`, {});
export const updateApplicationStatus = (id, body) => apiPatch(`/applications/${id}/status`, body);
export const raiseDeficiency = (id, body) => apiPost(`/applications/${id}/deficiencies`, body);
export const submitCommitteeReview = (id, body) => apiPost(`/ec/${id}/decision`, body);
export const issueLoi = (id, body) => apiPost(`/government/${id}/decision`, body);
export const acceptLoi = (id, body) => apiPost(`/government/${id}/loi`, body);
export const issuePermission = (id, body) => apiPost(`/government/${id}/lop`, body);
export const approveApplication = (id, body) => apiPost(`/applications/${id}/approve`, body || {});
export const getLoiLetter = (id) => apiGet(`/applications/${id}/loi-letter`);
export const getPermissionLetter = (id) => apiGet(`/applications/${id}/certificate`);

// ── AI pre-review (Task 3) ──
export const runAiReview = (id) => apiPost(`/applications/${id}/ai-review`, {});

// ── Medical college / hospital attachment (Task 2) ──
export const saveMedicalAttachment = (id, body) => apiPut(`/applications/${id}/medical-attachment`, body);
