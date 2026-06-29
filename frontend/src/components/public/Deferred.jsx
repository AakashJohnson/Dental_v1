import { useEffect, useRef, useState } from 'react';

/**
 * Mounts its children only once the placeholder scrolls within `rootMargin` of
 * the viewport. Below-the-fold cinematic sections (sparkle fields, persona
 * grids, AI showcases) therefore cost nothing on first paint — they hydrate
 * just-in-time as the user approaches, cutting initial main-thread work and TBT.
 *
 * A `minHeight` reserves space so deferred mounting never causes layout shift.
 */
export function Deferred({ children, minHeight = 480, rootMargin = '400px', className = '' }) {
  const ref = useRef(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (show) return undefined;
    const node = ref.current;
    if (!node) return undefined;

    // No IntersectionObserver (very old browsers / SSR) → render immediately.
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true);
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [show, rootMargin]);

  return (
    <div ref={ref} className={className} style={show ? undefined : { minHeight }}>
      {show ? children : null}
    </div>
  );
}
