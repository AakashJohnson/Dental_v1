import { apiGet, apiPost, apiPatch } from './client.js';

export const getProformaSpec = () => apiGet('/proforma/spec');
export const getProformaByApplication = (applicationId) => apiGet(`/proforma/by-application/${applicationId}`);
export const saveProformaSection = (id, sectionKey, values) =>
  apiPatch(`/proforma/${id}/section`, { sectionKey, values });
export const submitProforma = (id) => apiPost(`/proforma/${id}/submit`, {});
// Demo: fill every section with compliant values in one click.
export const demoFillProforma = (id) => apiPost(`/proforma/${id}/demo-fill`, {});
