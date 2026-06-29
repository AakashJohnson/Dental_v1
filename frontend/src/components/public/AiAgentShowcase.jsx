import * as Icons from '../../lib/icons.js';
import { motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { AI_AGENTS } from '../../lib/data.js';

const AGENT_GRADIENTS = [
  'from-[#FB7185]/25 via-[#F43F5E]/10 to-transparent',
  'from-[#4F46E5]/25 via-[#3B82F6]/10 to-transparent',
  'from-[#3B82F6]/25 via-[#0284C7]/10 to-transparent',
  'from-[#FCD34D]/25 via-[#F59E0B]/10 to-transparent',
  'from-[#818CF8]/25 via-[#4F46E5]/10 to-transparent',
  'from-[#3730A3]/25 via-[#4338CA]/10 to-transparent',
];

export function AiAgentShowcase() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {AI_AGENTS.map((a, i) => {
        const Icon = Icons[a.icon] || Icons.Sparkles;
        const gradient = AGENT_GRADIENTS[i % AGENT_GRADIENTS.length];
        return (
          <motion.div
            key={a.key}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className={`group neon-card holo-shimmer relative p-6 overflow-hidden`}
            style={{ '--accent': a.accent }}
          >
            {/* Gradient glow bg */}
            <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-0 transition-opacity duration-400 group-hover:opacity-100`} />

            {/* Animated accent top border */}
            <div
              className="absolute inset-x-0 top-0 h-px transition-all duration-500"
              style={{
                background: `linear-gradient(90deg, transparent, ${a.accent}, transparent)`,
                opacity: 0.3,
              }}
            />
            <div
              className="absolute inset-x-0 top-0 h-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{ background: `linear-gradient(90deg, transparent, ${a.accent}, ${a.accent}, transparent)`, boxShadow: `0 0 8px ${a.accent}` }}
            />

            <div className="relative z-10">
              {/* Header: icon + tag */}
              <div className="mb-5 flex items-start justify-between gap-3">
                <div
                  className="relative flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 group-hover:shadow-2xl"
                  style={{
                    background: `linear-gradient(135deg, ${a.accent}30, ${a.accent}18)`,
                    border: `1px solid ${a.accent}45`,
                    boxShadow: `0 0 0 0 ${a.accent}40`,
                  }}
                >
                  <Icon className="h-7 w-7" style={{ color: a.accent }} />
                  {/* Glow ring on hover */}
                  <div
                    className="absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ boxShadow: `0 0 20px ${a.accent}60, inset 0 0 12px ${a.accent}20` }}
                  />
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest"
                    style={{
                      background: `${a.accent}22`,
                      color: a.accent,
                      border: `1px solid ${a.accent}40`,
                    }}
                  >
                    {a.tag}
                  </span>
                  <div className="flex items-center gap-1 opacity-60">
                    <span className="h-1 w-1 animate-pulse rounded-full" style={{ background: a.accent }} />
                    <span className="h-1 w-1 animate-pulse rounded-full" style={{ background: a.accent, animationDelay: '0.2s' }} />
                    <span className="h-1 w-1 animate-pulse rounded-full" style={{ background: a.accent, animationDelay: '0.4s' }} />
                  </div>
                </div>
              </div>

              <h3 className="mb-2 font-display text-xl font-bold text-white">{a.name}</h3>
              <p className="mb-5 text-sm leading-relaxed text-white/68">{a.desc}</p>

              {/* Footer separator line */}
              <div className="flex items-center gap-3">
                <div
                  className="h-px flex-1 rounded-full"
                  style={{ background: `linear-gradient(90deg, ${a.accent}60, transparent)` }}
                />
                <Zap className="h-3.5 w-3.5 opacity-40" style={{ color: a.accent }} />
                <div
                  className="h-px flex-1 rounded-full"
                  style={{ background: `linear-gradient(90deg, transparent, ${a.accent}60)` }}
                />
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
