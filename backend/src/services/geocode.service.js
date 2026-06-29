// ──────────────────────────────────────────────────────────────────────────
// Geocode service — resolve a free-text place/address into { lat, lng }.
//
// Hybrid, server-side (keeps any API key secret and avoids browser CORS):
//   1. Google Geocoding API   — when GOOGLE_MAPS_API_KEY is set.
//   2. OpenStreetMap Nominatim — free fallback, no key required.
// ──────────────────────────────────────────────────────────────────────────
import env from '../config/env.js';

async function fetchJson(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, { ...opts, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function googleGeocode(q) {
  const key = env.googleMapsApiKey;
  if (!key) return null;
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(q)}&key=${key}`;
  const data = await fetchJson(url);
  const r = data?.results?.[0];
  if (!r?.geometry?.location) return null;
  return {
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    displayName: r.formatted_address || q,
    source: 'Google Maps',
  };
}

async function nominatimGeocode(q) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
  // Nominatim's usage policy requires an identifying User-Agent.
  const data = await fetchJson(url, { headers: { 'User-Agent': 'DCI-Portal/1.0 (dental approval demo)' } });
  const r = Array.isArray(data) ? data[0] : null;
  if (!r) return null;
  return {
    lat: Number(r.lat),
    lng: Number(r.lon),
    displayName: r.display_name || q,
    source: 'OpenStreetMap',
  };
}

// Geocode a place name. Tries Google first (if configured), then Nominatim.
export async function geocodePlace(q) {
  const query = String(q || '').trim();
  if (!query) return null;
  return (await googleGeocode(query)) || (await nominatimGeocode(query));
}

export default { geocodePlace };
