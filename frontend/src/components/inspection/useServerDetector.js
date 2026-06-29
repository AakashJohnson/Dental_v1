import { useCallback, useEffect, useRef, useState } from 'react';
import { detectFrame, detectHealth } from '../../api/detectApi.js';

// Max width of the frame sent to the server (downscaled for speed/bandwidth).
const SEND_MAX_W = 640;
// Minimum gap between network detections; cached boxes are returned in between
// so the draw loop stays smooth while inference runs server-side.
const INTERVAL_MS = 600;

/**
 * Server-side detector that mirrors useObjectDetector's `detect(video)` API,
 * returning predictions `[{ class, score, bbox:[x,y,w,h] }]` in the video's
 * pixel coordinate space. Backed by the FastAPI + YOLOv11n service.
 */
export function useServerDetector({ enabled = true, sessionId } = {}) {
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState(null);
  const [backend, setBackend] = useState(null);

  const cacheRef = useRef([]);
  const inflightRef = useRef(false);
  const lastRef = useRef(0);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus('loading');
    detectHealth()
      .then((h) => {
        if (cancelled) return;
        setBackend(h.backend);
        setStatus('ready');
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e.message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const refresh = useCallback(
    async (video) => {
      try {
        if (!canvasRef.current) canvasRef.current = document.createElement('canvas');
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const sw = Math.min(vw, SEND_MAX_W);
        const sh = Math.round((vh * sw) / vw);
        const c = canvasRef.current;
        c.width = sw;
        c.height = sh;
        c.getContext('2d').drawImage(video, 0, 0, sw, sh);
        const image = c.toDataURL('image/jpeg', 0.6);

        const data = await detectFrame({ image, sessionId });
        if (data.backend) setBackend(data.backend);
        // Scale boxes from the sent image back to the video's coordinate space.
        const sx = vw / (data.image_width || sw);
        const sy = vh / (data.image_height || sh);
        cacheRef.current = (data.detections || []).map((d) => ({
          class: d.cls,
          score: d.score,
          bbox: [d.bbox[0] * sx, d.bbox[1] * sy, d.bbox[2] * sx, d.bbox[3] * sy],
        }));
        if (status !== 'ready') setStatus('ready');
      } catch (e) {
        setError(e.message);
        setStatus('error');
      }
    },
    [sessionId, status]
  );

  const detect = useCallback(
    async (video) => {
      const now = performance.now();
      const due = now - lastRef.current >= INTERVAL_MS;
      if (due && !inflightRef.current && video?.videoWidth) {
        lastRef.current = now;
        inflightRef.current = true;
        refresh(video).finally(() => {
          inflightRef.current = false;
        });
      }
      return cacheRef.current;
    },
    [refresh]
  );

  return { status, error, backend, detect };
}

export default useServerDetector;
