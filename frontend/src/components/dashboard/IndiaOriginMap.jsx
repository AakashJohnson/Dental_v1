// ──────────────────────────────────────────────────────────────────
// IndiaOriginMap — a real India choropleth showing WHERE applications
// originate. Renders authentic state boundaries (INDIA_GEO, dissolved
// from district polygons) shaded by application volume, with hover
// highlight, count badges, a colour-scale legend and a ranked list.
//
//   <IndiaOriginMap applications={apps} onSelectState={(s) => …} />
//
// Reads everything DEFENSIVELY via buildGeoDistribution (tolerates
// collegeId object/string/null and missing decisionOutcome).
// ──────────────────────────────────────────────────────────────────
import { useState, useId, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin } from 'lucide-react';
import { buildGeoDistribution } from '../../lib/orgData.js';
import { DECISION_OUTCOMES } from '../../lib/regulatory.js';
import { INDIA_GEO } from '../../lib/indiaGeo.js';
import { MiniBar } from './DrillStat.jsx';

// Choropleth ramp — pale indigo → deep clinic as count rises.
const RAMP = ['#EEF2FF', '#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1', '#4F46E5', '#4338CA'];
function shadeFor(count, maxCount) {
  if (!count) return '#F1F5F9'; // slate-100 for states with no applications
  const t = maxCount > 0 ? count / maxCount : 0;
  const idx = Math.min(RAMP.length - 1, 1 + Math.round(t * (RAMP.length - 2)));
  return RAMP[idx];
}

function topDecisions(decisions) {
  if (!decisions || typeof decisions !== 'object') return [];
  return Object.entries(decisions)
    .map(([key, n]) => ({ key, n, label: DECISION_OUTCOMES[key]?.label || key, color: DECISION_OUTCOMES[key]?.color || '#64748B' }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);
}

export default function IndiaOriginMap({ applications = [], title = 'Where applications originate', onSelectState }) {
  const { points, total, maxCount, unplaced } = buildGeoDistribution(applications);
  const [active, setActive] = useState(null);
  const gid = useId().replace(/:/g, '');

  // state name → {count, abbr, decisions, ...} for O(1) lookups while drawing.
  const byState = useMemo(() => Object.fromEntries(points.map((p) => [p.state, p])), [points]);
  const activePoint = byState[active] || null;

  const select = (state) => {
    setActive((cur) => (cur === state ? null : state));
    onSelectState?.(state);
  };

  // Label badges only for states that actually have applications.
  const labelled = points
    .map((p) => {
      const geo = INDIA_GEO.states.find((g) => g.name === p.state);
      return geo ? { ...p, cx: geo.cx, cy: geo.cy } : null;
    })
    .filter(Boolean);

  return (
    <section className="glass-card overflow-hidden p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow eyebrow-clinic">Geographic origin</p>
          <h3 className="mt-2 font-display text-lg text-navy">{title}</h3>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl leading-none text-navy">{total}</p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            {points.length} state{points.length === 1 ? '' : 's'} represented
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* ── Real India choropleth ─────────────────────────────────── */}
        <div className="relative">
          <div className="relative rounded-2xl bg-gradient-to-b from-sky-50/60 to-clinic-50/30 p-2">
            <svg
              viewBox={INDIA_GEO.viewBox}
              className="h-auto w-full"
              role="img"
              aria-label="India application-origin choropleth"
              style={{ maxHeight: 460 }}
            >
              <defs>
                <filter id={`shadow-${gid}`} x="-10%" y="-10%" width="120%" height="120%">
                  <feDropShadow dx="0" dy="3" stdDeviation="6" floodColor="#1E1B4B" floodOpacity="0.12" />
                </filter>
              </defs>

              {/* State polygons — shaded by application count. */}
              <g filter={`url(#shadow-${gid})`}>
                {INDIA_GEO.states.map((g) => {
                  const p = byState[g.name];
                  const count = p?.count || 0;
                  const isActive = active === g.name;
                  return (
                    <path
                      key={g.name}
                      d={g.path}
                      fill={shadeFor(count, maxCount)}
                      stroke={isActive ? '#312E81' : '#ffffff'}
                      strokeWidth={isActive ? 2.2 : 0.8}
                      strokeLinejoin="round"
                      className={count ? 'cursor-pointer' : ''}
                      style={{ transition: 'fill 0.25s, stroke 0.15s', filter: isActive ? 'brightness(1.04)' : 'none' }}
                      onMouseEnter={() => count && setActive(g.name)}
                      onMouseLeave={() => setActive((cur) => (cur === g.name ? null : cur))}
                      onClick={() => count && select(g.name)}
                    />
                  );
                })}
              </g>

              {/* Count badges on states with applications. */}
              {labelled.map((p) => {
                const isActive = active === p.state;
                const r = 13 + Math.sqrt(p.count / (maxCount || 1)) * 9;
                return (
                  <g
                    key={`badge-${p.state}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setActive(p.state)}
                    onMouseLeave={() => setActive((cur) => (cur === p.state ? null : cur))}
                    onClick={() => select(p.state)}
                  >
                    <motion.circle
                      cx={p.cx}
                      cy={p.cy}
                      initial={{ r: 0, opacity: 0 }}
                      animate={{ r, opacity: isActive ? 1 : 0.92 }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      fill="#312E81"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                    <text x={p.cx} y={p.cy - 1} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" style={{ userSelect: 'none' }} pointerEvents="none">
                      {p.abbr}
                    </text>
                    <text x={p.cx} y={p.cy + 9} textAnchor="middle" fontSize="9" fontWeight="700" fill="#C7D2FE" style={{ userSelect: 'none' }} pointerEvents="none">
                      {p.count}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Floating tooltip */}
            <AnimatePresence>
              {activePoint && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-none absolute left-3 top-3 z-10 w-52 rounded-2xl border border-white/70 bg-white/95 p-3 shadow-glass backdrop-blur"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-navy">{activePoint.state}</span>
                    <span className="pill pill-clinic font-mono text-[10px]">{activePoint.abbr}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {activePoint.count} application{activePoint.count === 1 ? '' : 's'}
                  </p>
                  {topDecisions(activePoint.decisions).length > 0 && (
                    <div className="mt-2 space-y-1">
                      {topDecisions(activePoint.decisions).map((d) => (
                        <div key={d.key} className="flex items-center gap-1.5 text-[10px] text-slate-600">
                          <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: d.color }} />
                          <span className="min-w-0 flex-1 truncate">{d.label}</span>
                          <span className="font-mono font-bold text-navy">{d.n}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Colour-scale legend */}
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Fewer</span>
            <div className="flex h-2.5 flex-1 overflow-hidden rounded-full">
              {RAMP.slice(1).map((c) => (
                <span key={c} className="flex-1" style={{ background: c }} />
              ))}
            </div>
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">More</span>
            <span className="ml-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">max {maxCount}</span>
          </div>
        </div>

        {/* ── Ranked Top origins list ───────────────────────────────── */}
        <div className="min-w-0">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Top origins</p>
          {points.length ? (
            <ul className="space-y-2">
              {points.slice(0, 8).map((p, i) => (
                <li key={p.state}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(p.state)}
                    onMouseLeave={() => setActive((cur) => (cur === p.state ? null : cur))}
                    onClick={() => select(p.state)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors ${active === p.state ? 'bg-clinic-50 ring-1 ring-clinic-200' : 'hover:bg-slate-50'}`}
                  >
                    <span className="w-4 flex-shrink-0 text-center font-mono text-[11px] font-bold text-slate-400">{i + 1}</span>
                    <span className="pill pill-clinic flex-shrink-0 font-mono text-[10px]">{p.abbr}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-navy">{p.state}</span>
                      <span className="mt-1 block">
                        <MiniBar value={p.count} max={maxCount} hex="#4F46E5" />
                      </span>
                    </span>
                    <span className="flex-shrink-0 font-mono text-sm font-bold text-clinic-700">{p.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">
              No located applications yet.
            </p>
          )}
          {unplaced > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
              <MapPin className="h-3 w-3" /> {unplaced} application{unplaced === 1 ? '' : 's'} without a mapped state
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
