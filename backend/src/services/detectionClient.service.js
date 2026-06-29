import env from '../config/env.js';

// Thin HTTP client for the Python detection-service (/process).
// Transport concerns only — timeout, retry, error shaping. No business logic.

const BASE = env.detectServiceUrl;
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000; // 10 min — GPU run is ~1-2 min, generous headroom
const DEFAULT_RETRIES = 1;

async function postProcess(body, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = (payload && payload.detail) || `detection-service ${res.status}`;
      throw new Error(msg);
    }
    return payload;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call detection-service /process and return its normalized JSON
 * { annotatedVideoUrl, summaryCounts, zones, detections, frameCount, backend, device, ... }.
 * Retries once on transport/5xx failure.
 */
export async function processVideo({ jobId, videoPath, fps, tier, categories }, opts = {}) {
  const body = { jobId, videoPath };
  if (fps) body.fps = fps;
  if (tier) body.tier = tier;
  if (categories) body.categories = categories;

  const retries = opts.retries ?? DEFAULT_RETRIES;
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await postProcess(body, opts);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

/** Liveness check for the detection-service. */
export async function detectionHealth() {
  const res = await fetch(`${BASE}/health`);
  if (!res.ok) throw new Error('detection-service unavailable');
  return res.json();
}

export default { processVideo, detectionHealth };