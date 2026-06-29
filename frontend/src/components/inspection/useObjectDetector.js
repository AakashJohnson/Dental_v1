import { useEffect, useRef, useState } from 'react';

const TFJS_SRC = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const COCO_SRC = 'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js';

// Inject a <script> once and resolve when it has loaded. Cached on window so a
// second mount (or HMR) does not refetch the ~2 MB bundles.
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === 'true') return resolve();
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.addEventListener('load', () => { el.dataset.loaded = 'true'; resolve(); });
    el.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)));
    document.head.appendChild(el);
  });
}

// Lazily loads TensorFlow.js + COCO-SSD from the CDN only when the live
// inspection module actually mounts (instead of blocking first paint on every
// page from index.html), then exposes a `detect(video)` fn.
// State machine: 'idle' → 'loading' → 'ready' | 'error'.
export function useObjectDetector() {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const modelRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadDeps(timeoutMs = 20000) {
      // tfjs must be present before coco-ssd (which references window.tf).
      await loadScript(TFJS_SRC);
      await loadScript(COCO_SRC);
      const start = Date.now();
      while (!window.cocoSsd || !window.tf) {
        if (Date.now() - start > timeoutMs) throw new Error('TensorFlow.js / COCO-SSD failed to load from CDN.');
        await new Promise((r) => setTimeout(r, 100));
      }
    }

    async function load() {
      try {
        setStatus('loading');
        await loadDeps();
        // Prefer WebGL; fall back to CPU.
        try {
          await window.tf.setBackend('webgl');
        } catch {
          await window.tf.setBackend('cpu');
        }
        await window.tf.ready();
        const model = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
        if (cancelled) return;
        modelRef.current = model;
        setStatus('ready');
      } catch (e) {
        if (cancelled) return;
        setError(e.message || String(e));
        setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function detect(video) {
    if (!modelRef.current || !video) return [];
    try {
      return await modelRef.current.detect(video, 20);
    } catch {
      return [];
    }
  }

  return { status, error, detect };
}
