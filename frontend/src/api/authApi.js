import { apiGet, apiPost, setToken } from './client.js';

export async function login(email, password) {
  const data = await apiPost('/auth/login', { email, password });
  if (data?.token) setToken(data.token);
  return data;
}

export async function register(payload) {
  const data = await apiPost('/auth/register', payload);
  if (data?.token) setToken(data.token);
  return data;
}

export const me = () => apiGet('/auth/me');

export function logout() {
  setToken(null);
}
