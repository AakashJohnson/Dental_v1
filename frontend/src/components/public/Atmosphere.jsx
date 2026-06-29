import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { shouldReduceEffects } from '../../lib/perf.js';

/**
 * Cinematic ambient particle layer (naifs-style) tuned to the dental
 * clinical-teal palette: drifting "instrument" fireflies, soft glow orbs
 * and sweeping wind streaks. Purely decorative & pointer-events-none.
 *
 * Variant "light" → reads on pale hero backgrounds.
 * Variant "dark"  → reads on navy / teal-900 gradient sections.
 */
export function Atmosphere({ variant = 'light', className = '' }) {
  const reduce = useReducedMotion();

  const fireflies = useMemo(
    () => [
      { left: '12%', top: '20%', size: 6, delay: 0.4 },
      { left: '26%', top: '36%', size: 5, delay: 1.2 },
      { left: '40%', top: '22%', size: 7, delay: 2.1 },
      { left: '56%', top: '30%', size: 4, delay: 0.9 },
      { left: '70%', top: '18%', size: 6, delay: 1.6 },
      { left: '82%', top: '34%', size: 5, delay: 2.8 },
      { left: '90%', top: '14%', size: 4, delay: 2.0 },
    ],
    []
  );

  const orbs = useMemo(
    () => [
      { left: '6%', top: '56%', size: 170, delay: 0.6, duration: 18 },
      { left: '38%', top: '8%', size: 150, delay: 1.4, duration: 20 },
      { left: '68%', top: '46%', size: 200, delay: 0.9, duration: 22 },
    ],
    []
  );

  const streaks = useMemo(
    () => [
      { top: '20%', delay: 0.2, duration: 12 },
      { top: '38%', delay: 1.6, duration: 14 },
      { top: '56%', delay: 0.9, duration: 13 },
    ],
    []
  );

  const fireflyBg =
    variant === 'dark'
      ? 'radial-gradient(circle, rgba(207,250,236,0.95), rgba(129, 140, 248,0.14))'
      : 'radial-gradient(circle, rgba(207,250,236,0.95), rgba(79, 70, 229,0.16))';
  const orbBg =
    variant === 'dark'
      ? 'radial-gradient(circle, rgba(111,226,200,0.45), rgba(79, 70, 229,0))'
      : 'radial-gradient(circle, rgba(162,240,220,0.55), rgba(79, 70, 229,0))';
  const streakBg =
    variant === 'dark'
      ? 'linear-gradient(90deg, transparent, rgba(162,240,220,0.5), transparent)'
      : 'linear-gradient(90deg, transparent, rgba(79, 70, 229,0.32), transparent)';

  // Pure ambient decoration — skip on mobile/low-end to save DOM + animation work.
  if (shouldReduceEffects()) return null;

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden contain-strict ${className}`} aria-hidden="true" style={{ transform: 'translateZ(0)' }}>
      {/* glow orbs */}
      {orbs.map((orb, i) => (
        <motion.span
          key={`orb-${i}`}
          className="absolute rounded-full"
          style={{ left: orb.left, top: orb.top, height: orb.size, width: orb.size, background: orbBg }}
          animate={reduce ? { opacity: 0.4 } : { opacity: [0.25, 0.6, 0.35], x: [0, 24, -16, 0], y: [0, -18, 12, 0] }}
          transition={{ duration: orb.duration, delay: orb.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}

      {/* fireflies */}
      {fireflies.map((dot, i) => (
        <motion.span
          key={`fly-${i}`}
          className="absolute rounded-full"
          style={{
            left: dot.left,
            top: dot.top,
            height: dot.size,
            width: dot.size,
            background: fireflyBg,
          }}
          animate={reduce ? { opacity: 0.5 } : { opacity: [0.2, 0.9, 0.4], scale: [0.7, 1.2, 0.9], y: [0, -10, 0] }}
          transition={{ duration: 6, delay: dot.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}

      {/* wind streaks */}
      {streaks.map((s, i) => (
        <motion.span
          key={`wind-${i}`}
          className="absolute left-[-20%] h-px w-[45%] rounded-full"
          style={{ top: s.top, background: streakBg }}
          animate={reduce ? { opacity: 0 } : { x: ['-20%', '130%'], opacity: [0, 0.6, 0] }}
          transition={{ duration: s.duration, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}
