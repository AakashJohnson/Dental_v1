import { apiGet, apiPatch, apiDelete } from './client.js';

export const getAdminDashboard = () => apiGet('/admin/dashboard');

export function listUsers(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiGet(`/admin/users${qs ? `?${qs}` : ''}`);
}

export const setUserStatus = (id, isActive) => apiPatch(`/admin/users/${id}/status`, { isActive });

export function getAuditLogs(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiGet(`/admin/audit-logs${qs ? `?${qs}` : ''}`);
}

export const cleanupAllData = () => apiDelete('/admin/cleanup');
