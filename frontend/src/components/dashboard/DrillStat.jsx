// ──────────────────────────────────────────────────────────────────
// DrillStat — a stat card that EXPANDS on click to reveal a drill-down
// list. Collapsed it reads like a KPI tile (icon · big value · label ·
// sub · chevron); tap it and a framer-motion height transition unrolls
// the underlying items into a scroll area.
//
//   <DrillStat icon={Timer} label="SLA breaches" value={4} sub="…"
//              accent="#FB7185" items={apps} renderItem={(a) => <…/>} />
//
// MiniBar is the tiny inline progress bar reused by every widget here
// (and by ObserverRegister / IndiaOriginMap for load + count bars).
// ──────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

// ── MiniBar — inline proportional bar (guards every numeric input) ──
export function MiniBar({ value, max, hex = '#4F46E5' }) {
  const v = Number.isFinite(Number(value)) ? Number(value) : 0;
  const m = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 1;
  const pct = Math.max(0, Math.min(100, Math.round((v / m) * 100)));
  return (
    <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <motion.span
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ background: hex }}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
    </span>
  );
}

const safe = (v, fallback = '—') => (v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v)) ? fallback : v);

// ── default drill-down row when no renderItem provided ──────────────
function DefaultRow({ item, accent }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5 text-xs">
      <span className="min-w-0 truncate text-slate-600">{safe(item?.label)}</span>
      <span className="flex-shrink-0 font-mono text-[11px] font-bold" style={{ color: accent }}>
        {safe(item?.value)}
      </span>
    </div>
  );
}

export function DrillStat({
  icon: Icon,
  label,
  value,
  sub,
  accent = '#4F46E5',
  items,
  renderItem,
  defaultOpen = false,
}) {
  const list = Array.isArray(items) ? items : [];
  const hasDrill = list.length > 0;
  const [open, setOpen] = useState(!!defaultOpen && hasDrill);

  return (
    <div className="dashboard-stat-card group relative overflow-hidden">
      {/* top accent hairline */}
      <div
        className="absolute inset-x-0 top-0 h-0.5 opacity-80"
        style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }}
      />
      <button
        type="button"
        onClick={() => hasDrill && setOpen((v) => !v)}
        disabled={!hasDrill}
        className={`flex w-full items-center gap-4 p-5 text-left ${hasDrill ? 'cursor-pointer' : 'cursor-default'}`}
        aria-expanded={open}
      >
        <span
          className="icon-anim grid h-12 w-12 flex-shrink-0 place-items-center rounded-2xl text-white shadow-md transition-all duration-300 group-hover:scale-110 group-hover:-rotate-3"
          style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)`, boxShadow: `0 8px 20px ${accent}40` }}
        >
          {Icon && <Icon className="h-6 w-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-none text-navy">{safe(value, '0')}</p>
          <p className="mt-1 truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">{safe(label, '')}</p>
          {sub && <p className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</p>}
        </div>
        {hasDrill && (
          <ChevronDown
            className={`h-4 w-4 flex-shrink-0 text-slate-400 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      <AnimatePresence initial={false}>
        {open && hasDrill && (
          <motion.div
            key="drill"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="border-t border-slate-100/80 px-4 pb-3 pt-2">
              <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {list.map((item, i) => (
                  <div key={item?.id || item?._id || item?.key || i}>
                    {typeof renderItem === 'function' ? renderItem(item, i) : <DefaultRow item={item} accent={accent} />}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-right text-[10px] font-medium uppercase tracking-wider text-slate-400">
                {list.length} item{list.length === 1 ? '' : 's'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default DrillStat;
