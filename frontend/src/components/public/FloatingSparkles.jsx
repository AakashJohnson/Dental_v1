import { useMemo } from 'react';
import { shouldReduceEffects } from '../../lib/perf.js';

const SHAPES = ['★', '✦', '◆', '●', '▲'];
const COLORS = [
  'rgba(79, 70, 229,0.7)',
  'rgba(59, 130, 246,0.6)',
  'rgba(124,111,240,0.55)',
  'rgba(251,113,133,0.55)',
  'rgba(252,211,77,0.65)',
  'rgba(255,255,255,0.6)',
];

function Sparkle({ x, y, size, color, dur, delay, shape }) {
  return (
    <span
      className="twinkle-star pointer-events-none select-none absolute leading-none"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        fontSize: size,
        color,
        '--dur': `${dur}s`,
        '--delay': `${delay}s`,
        willChange: 'transform, opacity',
      }}
      aria-hidden
    >
      {shape}
    </span>
  );
}

function FloatDot({ x, y, size, color, dur, delay }) {
  return (
    <span
      className="sparkle-dot absolute rounded-full pointer-events-none"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        width: size,
        height: size,
        background: color,
        '--dur': `${dur}s`,
        '--delay': `${delay}s`,
        willChange: 'transform, opacity',
      }}
      aria-hidden
    />
  );
}

export function FloatingSparkles({ count = 18, dotCount = 10, className = '' }) {
  const sparkles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: 5 + (i * 37 + 13) % 90,
        y: 5 + (i * 53 + 7) % 88,
        size: `${8 + (i * 7) % 14}px`,
        color: COLORS[i % COLORS.length],
        dur: 3.5 + (i % 5) * 1.2,
        delay: (i * 0.45) % 5,
        shape: SHAPES[i % SHAPES.length],
      })),
    [count]
  );

  const dots = useMemo(
    () =>
      Array.from({ length: dotCount }, (_, i) => ({
        id: i,
        x: 8 + (i * 61 + 29) % 85,
        y: 8 + (i * 43 + 17) % 85,
        size: `${3 + (i % 3) * 2}px`,
        color: COLORS[(i + 2) % COLORS.length],
        dur: 6 + (i % 4) * 1.5,
        delay: (i * 0.65) % 6,
      })),
    [dotCount]
  );

  // Pure decoration — skip entirely on mobile/low-end (no DOM, no paint cost).
  if (shouldReduceEffects()) return null;

  return (
    <div className={`sparkle-field ${className}`} aria-hidden>
      {sparkles.map((s) => (
        <Sparkle key={s.id} {...s} />
      ))}
      {dots.map((d) => (
        <FloatDot key={`d${d.id}`} {...d} />
      ))}
    </div>
  );
}
