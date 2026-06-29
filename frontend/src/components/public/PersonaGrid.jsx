import * as Icons from '../../lib/icons.js';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { PERSONAS } from '../../lib/data.js';

const ROLE_LABELS = {
  applicant:  'Trust / Society',
  college:    'Institution',
  inspector:  'AI Powered',
  assessor:   'Field Team',
  observer:   'Independent',
  dci:        'Regulatory Body',
  committee:  'Governance',
  govt:       'Government',
  university: 'Academia',
  admin:      'Command Centre',
};

const PERSONA_FEATURES = {
  applicant:  ['File Form I', 'Upload documents', 'Track scheme'],
  college:    ['Manage chairs', 'Faculty records', 'Annual returns'],
  inspector:  ['Live detection', 'Annexure II', 'Auto report'],
  assessor:   ['On-site verify', 'Proforma sign', 'Evidence log'],
  observer:   ['Live watch', 'Independent note', 'Audit trail'],
  dci:        ['Scrutiny', 'Defect memos', 'EC notes'],
  committee:  ['Deliberate', 'Annexure V', 'Recommend'],
  govt:       ['Issue LoI', 'Grant LoP', 'Policy'],
  university: ['Affiliation', 'Form 5', 'Validate'],
  admin:      ['Audit trail', 'AI ops', 'Analytics'],
};

function SparkDot({ color }) {
  return (
    <span
      className="absolute h-1 w-1 rounded-full"
      style={{ background: color, boxShadow: `0 0 6px ${color}` }}
    />
  );
}

export function PersonaGrid() {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      {PERSONAS.map((p, i) => {
        const Icon = Icons[p.icon] || Icons.User;
        const roleLabel = ROLE_LABELS[p.key] || p.key;
        const features = PERSONA_FEATURES[p.key] || [];
        const accent = ['#3730A3', '#1E1B4B', '#312E81'].includes(p.color.toUpperCase())
          ? '#5EEAD4'
          : p.color;

        return (
          <motion.div
            key={p.key}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="group relative overflow-hidden rounded-3xl p-5 cursor-default hover:-translate-y-2"
            style={{
              background: `linear-gradient(145deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.07) 100%)`,
              border: `1px solid rgba(255,255,255,0.12)`,
              backdropFilter: 'blur(14px)',
              transition: 'all 0.35s cubic-bezier(0.22,1,0.36,1)',
            }}
          >
            {/* Radial colour glow on hover */}
            <div
              className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-350 group-hover:opacity-100"
              style={{ background: `radial-gradient(circle at 50% 0%, ${accent}30, transparent 68%)` }}
            />

            {/* Coloured dot grid on hover */}
            <div
              className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-350 group-hover:opacity-100"
              style={{
                backgroundImage: `radial-gradient(circle, ${accent}16 1px, transparent 1px)`,
                backgroundSize: '14px 14px',
              }}
            />

            {/* Glowing top border on hover */}
            <div
              className="absolute inset-x-0 top-0 h-0.5 rounded-t-3xl"
              style={{ background: `linear-gradient(90deg, transparent, ${accent}60, transparent)` }}
            />
            <div
              className="absolute inset-x-0 top-0 h-0.5 rounded-t-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{
                background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                boxShadow: `0 0 12px ${accent}`,
              }}
            />

            {/* Border glow */}
            <div
              className="absolute inset-0 rounded-3xl opacity-0 transition-all duration-350 group-hover:opacity-100"
              style={{ boxShadow: `inset 0 0 0 1px ${accent}45, 0 20px 50px rgba(0,0,0,0.3)` }}
            />

            <div className="relative z-10">
              {/* Icon + role badge */}
              <div className="mb-3 flex items-start justify-between gap-2">
                <div
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl shadow-md transition-all duration-300 group-hover:scale-110 group-hover:shadow-xl"
                  style={{
                    background: `linear-gradient(135deg, ${accent}30, ${accent}16)`,
                    border: `1.5px solid ${accent}55`,
                  }}
                >
                  <Icon className="h-5 w-5" style={{ color: accent }} />
                </div>
                <span
                  className="mt-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider leading-tight text-center"
                  style={{ background: `${accent}22`, color: accent, border: `1px solid ${accent}45` }}
                >
                  {roleLabel}
                </span>
              </div>

              {/* Name */}
              <h3 className="mb-1.5 text-[13px] font-bold leading-snug text-white">{p.name}</h3>

              {/* Description */}
              <p className="mb-3 text-[11px] font-medium leading-relaxed text-white/75">{p.desc}</p>

              {/* Feature pills */}
              <div className="flex flex-wrap gap-1">
                {features.map((feat) => (
                  <span
                    key={feat}
                    className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                    style={{ background: `${accent}20`, color: accent }}
                  >
                    {feat}
                  </span>
                ))}
              </div>

              {/* Animated arrow reveal */}
              <div
                className="mt-3 flex items-center gap-1.5 opacity-0 transition-all duration-300 group-hover:opacity-100 group-hover:translate-x-1"
              >
                <div
                  className="h-px flex-1 rounded-full"
                  style={{ background: `linear-gradient(90deg, ${accent}80, transparent)` }}
                />
                <ArrowUpRight className="h-3.5 w-3.5" style={{ color: accent }} />
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
