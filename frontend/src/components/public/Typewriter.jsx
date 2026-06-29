import { useEffect, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

/**
 * Cycling typewriter: types each string, holds, erases, then moves to the next
 * — looping forever with a blinking caret. Falls back to static text (first
 * string) when the user prefers reduced motion.
 */
export function Typewriter({
  texts = [],
  typeSpeed = 55,
  deleteSpeed = 26,
  holdTime = 1700,
  className = '',
  caretClassName = '',
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState('');
  const [index, setIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduce) {
      setDisplay(texts[0] || '');
      return;
    }
    const full = texts[index % texts.length] || '';
    let t;
    if (!deleting) {
      if (display.length < full.length) {
        t = setTimeout(() => setDisplay(full.slice(0, display.length + 1)), typeSpeed);
      } else {
        t = setTimeout(() => setDeleting(true), holdTime);
      }
    } else {
      if (display.length > 0) {
        t = setTimeout(() => setDisplay(full.slice(0, display.length - 1)), deleteSpeed);
      } else {
        setDeleting(false);
        setIndex((p) => (p + 1) % texts.length);
      }
    }
    return () => clearTimeout(t);
  }, [display, deleting, index, reduce, texts, typeSpeed, deleteSpeed, holdTime]);

  return (
    <span className={className}>
      {/* Accessible static label (screen readers) — avoids putting aria-label on
          a bare <span>, which is a prohibited-ARIA violation. */}
      <span className="sr-only">{texts[0]}</span>
      <span aria-hidden="true">{display}</span>
      <span className={`tw-caret ${caretClassName}`} aria-hidden="true">|</span>
    </span>
  );
}
