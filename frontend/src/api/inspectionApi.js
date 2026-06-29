import { apiGet, apiPost, apiPatch } from './client.js';

// DantaDrishti inspection lifecycle (all require an authenticated
// inspector / assessor / dci / admin token).
export const listInspections = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return apiGet(`/inspections${qs ? `?${qs}` : ''}`);
};
export const getInspection = (sessionId) => apiGet(`/inspections/${sessionId}`);
export const startInspection = (sessionId, body) => apiPatch(`/inspections/${sessionId}/start`, body);
export const addInspectionEvents = (sessionId, events) => apiPost(`/inspections/${sessionId}/events`, { events });
export const updateInspectionCounts = (sessionId, summaryCounts) =>
  apiPatch(`/inspections/${sessionId}/counts`, { summaryCounts });
export const completeInspection = (sessionId, body) => apiPatch(`/inspections/${sessionId}/complete`, body);
export const reviewInspection = (sessionId, body) => apiPatch(`/inspections/${sessionId}/review`, body);

// ── Team assignment (Inspection Scheduled → AI Inspection gates) ──
// Assign ≥2 assessors + 1 observer, declare COI, set the schedule and (Case
// Officer) approve it. Returns { assignment, gates, visitCredentials }.
export const assignInspectionTeam = (applicationId, body) => apiPost(`/inspections/${applicationId}/assign-team`, body);
export const getInspectionAssignment = (applicationId) => apiGet(`/inspections/${applicationId}/assignment`);

// Real assessor/observer roster (Mongo _ids) for the team builder.
export const getInspectionRoster = () => apiGet('/inspections/roster');

// ── Remote AI-inspection lifecycle ──
export const allocateInspection = (body) => apiPost('/inspections/allocate', body);
export const analyzeInspection = (sessionId) => apiPost(`/inspections/${sessionId}/analyze`, {});
export const observerReviewInspection = (sessionId, body) => apiPatch(`/inspections/${sessionId}/observer-review`, body);

// Upload the recorded self-walkthrough video (+ peak detection counts).
export async function uploadWalkthroughVideo(sessionId, { blob, summaryCounts, durationSec, onProgress } = {}) {
  const form = new FormData();
  form.append('file', blob, `walkthrough-${Date.now()}.webm`);
  if (summaryCounts) form.append('summaryCounts', JSON.stringify(summaryCounts));
  if (durationSec) form.append('durationSec', String(durationSec));
  return apiPost(`/inspections/${sessionId}/video`, form);
}

// Upload a base64 snapshot (from the canvas) as evidence.
export async function uploadInspectionEvidence(sessionId, { dataUrl, detectedObjects, remarks }) {
  const form = new FormData();
  // Convert the data URL to a Blob so it uploads as a real file.
  const blob = await (await fetch(dataUrl)).blob();
  form.append('file', blob, `evidence-${Date.now()}.jpg`);
  if (detectedObjects) form.append('detectedObjects', JSON.stringify(detectedObjects));
  if (remarks) form.append('remarks', remarks);
  form.append('capturedAt', new Date().toISOString());
  return apiPost(`/inspections/${sessionId}/evidence`, form);
}
