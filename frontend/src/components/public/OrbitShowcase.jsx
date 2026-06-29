import { Armchair, MonitorPlay, BedDouble, FlaskConical, Droplets, Microscope } from 'lucide-react';
import { ToothIcon } from '../icons/Tooth.jsx';
import { shouldReduceEffects } from '../../lib/perf.js';

// Six equipment nodes parked evenly (every 60°) around the orbit ring.
const NODES = [
  { name: 'Dental Chair', Icon: Armchair, a: -90 },
  { name: 'X-Ray Unit', Icon: MonitorPlay, a: -30 },
  { name: 'Hospital Bed', Icon: BedDouble, a: 30 },
  { name: 'Scrub Station', Icon: Droplets, a: 90 },
  { name: 'Microscope', Icon: Microscope, a: 150 },
  { name: 'Autoclave', Icon: FlaskConical, a: 210 },
];

const R = 38; // node radius in the 0–100 SVG viewBox (matches --r in CSS)
const pt = (a) => [50 + R * Math.cos((a * Math.PI) / 180), 50 + R * Math.sin((a * Math.PI) / 180)];

/**
 * Revolving, connected "instrument orbit" for the hero: the six equipment
 * bubbles ride a ring that slowly rotates around a central DantaDrishti core,
 * linked by spokes and a hexagon. Each bubble counter-rotates to stay upright.
 */
export function OrbitShowcase() {
  // Desktop-only cinematic flourish (already CSS-hidden < lg); skip the DOM
  // entirely on mobile/low-end so it costs nothing to mount.
  if (shouldReduceEffects()) return null;
  const hexPoints = NODES.map((n) => pt(n.a).map((v) => v.toFixed(1)).join(',')).join(' ');

  return (
    <div className="orbit-stage hidden lg:block" aria-hidden="true">
      <div className="orbit-ring">
        <svg className="orbit-lines" viewBox="0 0 100 100">
          <circle className="orbit-path" cx="50" cy="50" r={R} />
          <polygon className="orbit-hex" points={hexPoints} />
          {NODES.map((n) => {
            const [x, y] = pt(n.a);
            return (
              <g key={n.name}>
                <line className="orbit-spoke" x1="50" y1="50" x2={x} y2={y} />
                <circle className="orbit-vertex" cx={x} cy={y} r="1.4" />
              </g>
            );
          })}
        </svg>

        {NODES.map((n) => (
          <div key={n.name} className="orbit-node" style={{ '--a': `${n.a}deg` }}>
            <div className="orbit-bubble">
              <span className="hero-glass" />
              <n.Icon className="orbit-icon" strokeWidth={1.75} />
              <span className="orbit-label">{n.name}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="orbit-core">
        <span className="orbit-core-glow" />
        <ToothIcon className="orbit-core-icon" strokeWidth={1.75} />
        <span className="orbit-core-label">DantaDrishti</span>
      </div>
    </div>
  );
}
