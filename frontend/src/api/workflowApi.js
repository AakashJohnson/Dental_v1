import { apiGet } from './client.js';

export const getWorkflows = () => apiGet('/workflows');
export const getWorkflow = (key) => apiGet(`/workflows/${key}`);
