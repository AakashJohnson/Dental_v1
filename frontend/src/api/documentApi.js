import { apiGet, apiPost, apiPatch } from './client.js';

export const getDocumentFamilies = () => apiGet('/document-families');

// Application-scoped document uploads (requires auth token)
export const uploadApplicationDocument = (applicationId, formData) =>
  apiPost(`/applications/${applicationId}/documents`, formData);
// Bulk upload — many files in one request (formData: files[] + mappings JSON).
export const bulkUploadApplicationDocuments = (applicationId, formData) =>
  apiPost(`/applications/${applicationId}/documents/bulk`, formData);
// Demo: one-click auto-fill of all missing mandatory documents (placeholders).
export const demoFillDocuments = (applicationId) =>
  apiPost(`/applications/${applicationId}/documents/demo-fill`, {});
export const verifyDocument = (id, body) => apiPatch(`/documents/${id}/verify`, body);
