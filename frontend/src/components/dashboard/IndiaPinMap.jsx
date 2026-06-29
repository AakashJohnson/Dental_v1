// ──────────────────────────────────────────────────────────────────
// IndiaPinMap — drops a single GPS pin (lat/lng) on a real India map.
// Used by the AI Inspection Report to show exactly WHERE a self-walkthrough
// video was recorded. Renders authentic state boundaries (INDIA_GEO), shades
// the state the recording falls in, and animates a precise location marker
// with a pulsing accuracy halo and a coordinate callout.
//
//   <IndiaPinMap lat={25.3176} lng={82.9739} state="Uttar Pradesh"
//                place="Ganga Dental College Campus" accuracyM={8} />
// ──────────────────────────────────────────────────────────────────
import { useId } from 'react';
import { motion } from 'framer-motion';
import { INDIA_GEO } from '../../lib/indiaGeo.js';

// Equirectangular fit calibrated by least-squares against the dissolved-state
// centroids in INDIA_GEO. Good to ~3% of map width — ample for a single pin.
function projectLatLng(lat, lng) {
  return {
    x: 32.97 * Number(lng) - 2283.5,
    y: -31.36 * Number(lat) + 1175.6,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export default function IndiaPinMap({ lat, lng, state, place, accuracyM, className = '' }) {
  const gid = useId().replace(/:/g, '');
  const hasFix = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  const { x, y } = hasFix ? projectLatLng(lat, lng) : { x: 0, y: 0 };
  const px = clamp(x, 6, INDIA_GEO.width - 6);
  const py = clamp(y, 6, INDIA_GEO.height - 6);

  // Match the recording state (tolerant of "&"/"and" + casing) to highlight it.
  const norm = (v) => String(v || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z]/g, '');
  const activeName = norm(state);

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-b from-sky-50/70 to-clinic-50/40 p-2 ${className}`}>
      <svg
        viewBox={INDIA_GEO.viewBox}
        className="h-auto w-full"
        role="img"
        aria-label={`Recording location on India map${state ? ` — ${state}` : ''}`}
        style={{ maxHeight: 360 }}
      >
        <defs>
          <radialGradient id={`pin-glow-${gid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* State polygons — recording state shaded clinic, rest pale slate. */}
        {INDIA_GEO.states.map((g) => {
          const isActive = activeName && norm(g.name) === activeName;
          return (
            <path
              key={g.name}
              d={g.path}
              fill={isActive ? '#C7D2FE' : '#F1F5F9'}
              stroke={isActive ? '#4F46E5' : '#ffffff'}
              strokeWidth={isActive ? 1.6 : 0.7}
              strokeLinejoin="round"
            />
          );
        })}

        {/* GPS pin + pulsing accuracy halo at the exact recording coordinate. */}
        {hasFix && (
          <g>
            <circle cx={px} cy={py} r="44" fill={`url(#pin-glow-${gid})`} />
            <motion.circle
              cx={px}
              cy={py}
              r="14"
              fill="none"
              stroke="#4F46E5"
              strokeWidth="2"
              initial={{ scale: 0.4, opacity: 0.8 }}
              animate={{ scale: [0.5, 2.4], opacity: [0.7, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
              style={{ transformOrigin: `${px}px ${py}px` }}
            />
            {/* Teardrop marker (path scaled around the coordinate). */}
            <g transform={`translate(${px} ${py})`}>
              <motion.g
                initial={{ y: -18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 240, damping: 18 }}
              >
                <path
                  d="M0 6 C -9 -6 -9 -16 0 -22 C 9 -16 9 -6 0 6 Z"
                  fill="#4F46E5"
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <circle cx="0" cy="-15" r="4.2" fill="#ffffff" />
              </motion.g>
            </g>
          </g>
        )}
      </svg>

      {/* Coordinate callout */}
      {hasFix && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-xl border border-white/70 bg-white/95 px-3 py-2 shadow-glass backdrop-blur">
          <p className="truncate text-xs font-semibold text-navy">{place || state || 'Recording location'}</p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
            {Number(lat).toFixed(5)}°N, {Number(lng).toFixed(5)}°E
            {accuracyM != null && <span className="text-emerald-600"> · ±{accuracyM} m</span>}
          </p>
        </div>
      )}
    </div>
  );
}
