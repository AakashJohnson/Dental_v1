// Client for the FastAPI + YOLOv11n detection microservice.
const DETECT_BASE = import.meta.env.VITE_DETECT_API_URL || 'http://localhost:8000';

export async function detectFrame({ image, conf, sessionId, signal } = {}) {
  const res = await fetch(`${DETECT_BASE}/api/detect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, conf, session_id: sessionId }),
    signal,
  });
  if (!res.ok) {
    let msg = `Detect failed (${res.status})`;
    try {
      const j = await res.json();
      msg = j.detail || msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json();
}

export async function detectHealth() {
  const res = await fetch(`${DETECT_BASE}/health`);
  if (!res.ok) throw new Error('Detection service unavailable');
  return res.json();
}

export { DETECT_BASE };
