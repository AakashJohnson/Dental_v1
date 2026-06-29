// Central API client for the DCI portal backend.
// Base URL comes from Vite env; falls back to the local dev backend.
// If the backend is unreachable (or the session was opened with a demo
// token), every call is served by the in-memory demo engine instead, so
// the full portal works UI-only.
import { isDemoToken, resolveDemo, DEMO_TOKEN_PREFIX } from '../lib/demoApi.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api';

const TOKEN_KEY = 'dci_portal_token';
const ROLE_KEY = 'dci_portal_role';

// ── Demo-data mode ──────────────────────────────────────────────────
// Serve EVERY non-auth endpoint from the in-memory demo engine (the rich
// frontend dummy dataset), regardless of which backend the user actually
// authenticated against. Authentication itself still hits the real backend,
// so existing logins/sessions keep working — only the *data* is mocked.
// Flip off with VITE_USE_DEMO_DATA=false to talk to the live backend again.
const USE_DEMO_DATA = (import.meta.env.VITE_USE_DEMO_DATA ?? 'true') !== 'false';

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore storage errors (private mode etc.) */
  }
}

// Persist the authenticated user's role so demo-data mode can scope the
// in-memory engine to the right persona (a college sees a college portfolio,
// staff see the national queue, etc.).
export function getRole() {
  try {
    return localStorage.getItem(ROLE_KEY);
  } catch {
    return null;
  }
}

export function setRole(role) {
  try {
    if (role) localStorage.setItem(ROLE_KEY, role);
    else localStorage.removeItem(ROLE_KEY);
  } catch {
    /* ignore storage errors */
  }
}

/**
 * Low-level fetch wrapper. Returns the parsed `data` field of the
 * { success, data } envelope, or throws an Error with the API message.
 */
export async function apiFetch(path, options = {}) {
  const token = getToken();
  const isForm = options.body instanceof FormData;
  const isAuthCall = path.startsWith('/auth');

  // Demo session: never touch the network — serve from the demo engine.
  if (isDemoToken(token)) return resolveDemo(path, options, token);

  // Demo-data mode: every non-auth call is answered by the in-memory engine,
  // scoped by the logged-in role. Auth keeps talking to the real backend below.
  if (USE_DEMO_DATA && !isAuthCall) {
    const role = getRole() || 'dci';
    return resolveDemo(path, options, `${DEMO_TOKEN_PREFIX}${role}`);
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    // Backend offline → transparent demo-mode fallback (incl. login).
    return resolveDemo(path, options, token);
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* empty / non-JSON body */
  }

  if (!res.ok || (payload && payload.success === false)) {
    const message = (payload && payload.message) || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }

  return payload ? payload.data : null;
}

// Convenience helpers
export const apiGet = (path) => apiFetch(path);
export const apiPost = (path, body) =>
  apiFetch(path, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body || {}) });
export const apiPatch = (path, body) =>
  apiFetch(path, { method: 'PATCH', body: body instanceof FormData ? body : JSON.stringify(body || {}) });
export const apiPut = (path, body) =>
  apiFetch(path, { method: 'PUT', body: body instanceof FormData ? body : JSON.stringify(body || {}) });
export const apiDelete = (path) =>
  apiFetch(path, { method: 'DELETE' });

export { API_BASE };
