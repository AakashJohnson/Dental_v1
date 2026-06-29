import { motion } from 'framer-motion';
import { FileText, Search, ScanEye, BadgeCheck, ArrowDown } from 'lucide-react';
import { PROCESS_PHASES } from '../../lib/data.js';
import { DentalVector } from './DentalVector.jsx';

const ICONS = { scheme: FileText, scrutiny: Search, inspection: ScanEye, permission: BadgeCheck };
const PHASE_COLORS = {
  scheme: { color: '#4F46E5', bg: 'from-[#4F46E5]/20 to-[#3B82F6]/10', glow: 'rgba(79, 70, 229,0.25)' },
  scrutiny: { color: '#7C6FF0', bg: 'from-[#7C6FF0]/20 to-[#6366F1]/10', glow: 'rgba(124,111,240,0.25)' },
  inspection: { color: '#FB7185', bg: 'from-[#FB7185]/20 to-[#F43F5E]/10', glow: 'rgba(251,113,133,0.25)' },
  permission: { color: '#FCD34D', bg: 'from-[#FCD34D]/20 to-[#F59E0B]/10', glow: 'rgba(252,211,77,0.25)' },
};
const VECTOR_MAP = { scheme: 'documents', scrutiny: 'inspection', inspection: 'chair', permission: 'hospital' };

export function WorkflowJourney() {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
      {PROCESS_PHASES.map((p, i) => {
        const Icon = ICONS[p.key] || FileText;
        const theme = PHASE_COLORS[p.key] || PHASE_COLORS.scheme;
        return (
          <motion.div
            key={p.key}
            initial={{ opacity: 0, y: 28, scale: 0.95 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.09, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="group relative overflow-hidden rounded-3xl border border-white/15 bg-white/8 p-6 backdrop-blur-sm transition-all duration-350 hover:-translate-y-2"
          >
            {/* gradient bg on hover */}
            <div className={`absolute inset-0 rounded-3xl bg-gradient-to-br ${theme.bg} opacity-0 transition-opacity duration-300 group-hover:opacity-100`} />

            {/* Top glow on hover */}
            <div
              className="absolute inset-x-0 top-0 h-px rounded-t-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{ background: `linear-gradient(90deg, transparent, ${theme.color}, transparent)`, boxShadow: `0 0 10px ${theme.color}` }}
            />

            {/* Phase number — large background glyph */}
            <span
              className="absolute right-3 top-3 font-display text-6xl font-black opacity-8 select-none pointer-events-none leading-none"
              style={{ color: theme.color }}
            >
              {String(p.n).padStart(2, '0')}
            </span>

            {/* Number badge */}
            <div
              className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black text-white shadow-lg transition-transform duration-300 group-hover:scale-105"
              style={{ background: `linear-gradient(135deg, ${theme.color}, ${theme.color}cc)` }}
            >
              {p.n}
            </div>

            <div className="relative z-10">
              {/* Icon + Vector */}
              <div className="mb-4 flex items-end justify-between">
                <div
                  className="flex h-13 w-13 items-center justify-center rounded-2xl shadow-md transition-all duration-300 group-hover:scale-110"
                  style={{
                    background: `linear-gradient(135deg, ${theme.color}22, ${theme.color}44)`,
                    border: `1.5px solid ${theme.color}40`,
                    width: '3.25rem', height: '3.25rem',
                  }}
                >
                  <Icon className="h-6 w-6" style={{ color: theme.color }} />
                </div>
                <DentalVector
                  variant={VECTOR_MAP[p.key] || 'documents'}
                  accent={theme.color}
                  className="h-14 w-14 opacity-55 transition-opacity duration-300 group-hover:opacity-80"
                />
              </div>

              <p className="mb-1 text-[11px] font-black uppercase tracking-[0.14em]" style={{ color: theme.color }}>
                {p.clause}
              </p>
              <h3 className="mb-2 font-display text-[1rem] leading-snug text-white">{p.title}</h3>
              <p className="mb-4 line-clamp-4 text-xs leading-relaxed text-white/60">{p.desc}</p>

              <div className="flex items-center justify-between">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                  style={{ background: `${theme.color}20`, color: theme.color, border: `1px solid ${theme.color}30` }}
                >
                  {p.window}
                </span>
                {i < PROCESS_PHASES.length - 1 && (
                  <ArrowDown className="h-4 w-4 opacity-30 lg:hidden" style={{ color: theme.color }} />
                )}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
