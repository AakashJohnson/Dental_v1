import { FileCheck2, FolderLock, ShieldCheck, Hash, Upload, Zap, Lock } from 'lucide-react';
import { motion } from 'framer-motion';
import { DOCUMENT_FAMILIES } from '../../lib/data.js';
import { Stagger, StaggerItem } from './Reveal.jsx';

const FAMILY_THEMES = [
  { color: '#4F46E5', icon: FolderLock,  bg: 'from-[#4F46E5]/18 to-[#3B82F6]/8', border: 'rgba(79, 70, 229,0.35)' },
  { color: '#7C6FF0', icon: ShieldCheck,  bg: 'from-[#7C6FF0]/18 to-[#6366F1]/8', border: 'rgba(124,111,240,0.35)' },
  { color: '#FB7185', icon: Upload,       bg: 'from-[#FB7185]/18 to-[#F43F5E]/8', border: 'rgba(251,113,133,0.35)' },
  { color: '#FCD34D', icon: Lock,         bg: 'from-[#FCD34D]/18 to-[#F59E0B]/8', border: 'rgba(252,211,77,0.35)'  },
  { color: '#818CF8', icon: Hash,         bg: 'from-[#818CF8]/18 to-[#4F46E5]/8', border: 'rgba(129, 140, 248,0.35)' },
  { color: '#3B82F6', icon: Zap,          bg: 'from-[#3B82F6]/18 to-[#0284C7]/8', border: 'rgba(59, 130, 246,0.35)' },
  { color: '#F43F5E', icon: FileCheck2,   bg: 'from-[#F43F5E]/18 to-[#FB7185]/8', border: 'rgba(244,63,94,0.35)'  },
  { color: '#3730A3', icon: ShieldCheck,  bg: 'from-[#3730A3]/18 to-[#4338CA]/8', border: 'rgba(15,118,110,0.35)' },
];

export function DocumentLibrary({ compact = false, families: familiesProp }) {
  const source = familiesProp?.length ? familiesProp : DOCUMENT_FAMILIES;
  const families = compact ? source.slice(0, 8) : source;

  return (
    <Stagger className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4" stagger={0.07}>
      {families.map((f, i) => {
        const theme = FAMILY_THEMES[i % FAMILY_THEMES.length];
        const FamilyIcon = theme.icon;
        const cardClass = compact
          ? 'group relative flex w-full flex-col overflow-hidden rounded-3xl p-5 shadow-glass backdrop-blur transition-all duration-350'
          : 'group relative flex w-full flex-col overflow-hidden rounded-3xl border border-white/70 bg-white/85 p-5 shadow-glass backdrop-blur transition-all duration-350';
        const cardStyle = compact
          ? {
              background: 'linear-gradient(145deg, rgba(255,255,255,0.12), rgba(255,255,255,0.055))',
              border: `1px solid ${theme.color}35`,
            }
          : { borderColor: theme.border };
        return (
          <StaggerItem key={f.family} className="flex">
            <motion.div
              className={cardClass}
              style={cardStyle}
              whileHover={{ y: -8, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
            >
              {/* Gradient glow bg on hover */}
              <div
                className={`absolute inset-0 rounded-3xl bg-gradient-to-br ${theme.bg} opacity-0 transition-opacity duration-300 group-hover:opacity-100`}
              />
              {/* Top accent border */}
              <div
                className="absolute inset-x-0 top-0 h-px rounded-t-3xl"
                style={{ background: `linear-gradient(90deg, transparent, ${theme.color}80, transparent)` }}
              />
              <div
                className="absolute inset-x-0 top-0 h-px rounded-t-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{
                  background: `linear-gradient(90deg, transparent, ${theme.color}, transparent)`,
                  boxShadow: `0 0 10px ${theme.color}`,
                }}
              />

              <div className="relative z-10 flex flex-1 flex-col">
                {/* Header */}
                <div className="mb-4 flex items-start justify-between">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 group-hover:shadow-lg"
                    style={{
                      background: `linear-gradient(135deg, ${theme.color}28, ${theme.color}14)`,
                      border: `1.5px solid ${theme.color}40`,
                    }}
                  >
                    <FamilyIcon className="h-5 w-5" style={{ color: theme.color }} />
                  </div>

                  {/* Document count badge */}
                  <div
                    className="flex h-10 w-10 flex-col items-center justify-center rounded-xl"
                    style={{ background: `${theme.color}18`, border: `1px solid ${theme.color}30` }}
                  >
                    <span className="font-display text-lg font-black leading-none" style={{ color: theme.color }}>
                      {f.count}
                    </span>
                    <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: `${theme.color}90` }}>
                      docs
                    </span>
                  </div>
                </div>

                {/* Family name */}
                <h3 className={`mb-1 text-sm font-bold leading-snug ${compact ? 'text-white' : 'text-navy'}`}>{f.family}</h3>

                {/* Clause reference */}
                <p
                  className="mb-3 font-mono text-[10px] font-semibold"
                  style={{ color: `${theme.color}cc` }}
                >
                  {f.clause}
                </p>

                {/* Document items */}
                {!compact && (
                  <ul className="mt-auto space-y-1.5">
                    {(f.items || []).map((it) => {
                      const label = typeof it === 'string' ? it : it.name;
                      return (
                        <li key={it.id || label} className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-slate-600">
                          <FileCheck2
                            className="mt-0.5 h-3 w-3 flex-shrink-0"
                            style={{ color: theme.color }}
                          />
                          {label}
                        </li>
                      );
                    })}
                  </ul>
                )}

                {compact && (
                  <div className="mt-auto flex items-center gap-2 pt-2">
                    <div
                      className="h-px flex-1 rounded-full"
                      style={{ background: `linear-gradient(90deg, ${theme.color}50, transparent)` }}
                    />
                    <span className={`text-[9px] font-bold uppercase tracking-widest ${compact ? 'text-white/60' : 'text-slate-500'}`}>
                      {f.count} docs
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          </StaggerItem>
        );
      })}
    </Stagger>
  );
}
