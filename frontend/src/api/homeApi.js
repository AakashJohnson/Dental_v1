import { apiGet } from './client.js';

export const getHome = () => apiGet('/public/home');
export const getApprovalProcess = () => apiGet('/approval-process');
