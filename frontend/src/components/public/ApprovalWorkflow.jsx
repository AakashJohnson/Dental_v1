import { Fragment } from 'react';
import { Video, BrainCircuit, ShieldCheck, ClipboardCheck, BadgeCheck, CheckCircle2, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Stagger, StaggerItem } from './Reveal.jsx';

const STEPS = [
  {
    n: 1,
    icon: Video,
    title: 'AI Video Capture',
    sub: 'Secure live / recorded walkthrough',
    color: '#4F46E5',
    bg: 'from-[#4F46E5]/15 to-[#3B82F6]/8',
    glyph: '01',
  },
  {
    n: 2,
    icon: BrainCircuit,
    title: 'AI Analysis',
    sub: 'Intelligent evaluation & verification',
    color: '#3B82F6',
    bg: 'from-[#3B82F6]/15 to-[#0284C7]/8',
    glyph: '02',
  },
  {
    n: 3,
    icon: ShieldCheck,
    title: 'Compliance Check',
    sub: 'Standards matching & risk assessment',
    color: '#3B82F6',
    bg: 'from-[#3B82F6]/15 to-[#0284C7]/8',
    glyph: '03',
  },
  {
    n: 4,
    icon: ClipboardCheck,
    title: 'AI Recommendation',
    sub: 'Objective report & scoring',
    color: '#818CF8',
    bg: 'from-[#818CF8]/15 to-[#4F46E5]/8',
    glyph: '04',
  },
  {
    n: 5,
    icon: BadgeCheck,
    title: 'Approval Decision',
    sub: 'Faster, transparent & effective',
    color: '#3730A3',
    bg: 'from-[#3730A3]/15 to-[#4338CA]/8',
    glyph: '05',
  },
];

export function ApprovalWorkflow() {
  return (
    <div>
      {/* Steps */}
      <Stagger className="flex flex-col gap-4 lg:flex-row lg:items-stretch" stagger={0.1}>
        {STEPS.map((s, i) => (
          <Fragment key={s.n}>
            <StaggerItem className="flex flex-1">
              <motion.div
                className={`group gradient-card sheen-card relative flex flex-1 flex-col items-center p-6 text-center overflow-hidden`}
                whileHover={{ y: -5, transition: { type: 'spring', stiffness: 280, damping: 18 } }}
              >
                {/* Tinted bg */}
                <div className={`absolute inset-0 rounded-3xl bg-gradient-to-br ${s.bg} opacity-0 transition-opacity duration-300 group-hover:opacity-100`} />

                {/* Colored top bar */}
                <div
                  className="absolute inset-x-0 top-0 h-1 rounded-t-3xl origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100"
                  style={{ background: s.color }}
                />

                {/* Glow */}
                <div
                  className="absolute inset-0 rounded-3xl opacity-0 transition-all duration-300 group-hover:opacity-100"
                  style={{ boxShadow: `0 16px 40px ${s.color}25` }}
                />

                <div className="relative z-10 flex flex-col items-center">
                  {/* Step number + icon */}
                  <div className="relative mb-4">
                    {/* Large faint number background — decorative watermark
                        (8% opacity); hidden from a11y/contrast audits. */}
                    <span
                      className="absolute -right-3 -top-4 font-display text-5xl font-black opacity-8 select-none"
                      style={{ color: s.color }}
                      aria-hidden="true"
                    >
                      {s.glyph}
                    </span>

                    {/* Icon circle */}
                    <div
                      className="relative flex h-16 w-16 items-center justify-center rounded-2xl shadow-md transition-all duration-300 group-hover:scale-110 group-hover:shadow-lg"
                      style={{
                        background: `linear-gradient(135deg, ${s.color}22, ${s.color}44)`,
                        border: `1.5px solid ${s.color}40`,
                      }}
                    >
                      <s.icon className="h-8 w-8" style={{ color: s.color }} />
                    </div>

                    {/* Step badge */}
                    <span
                      className="absolute -right-2 -bottom-2 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black text-white shadow-lg"
                      style={{ background: `linear-gradient(135deg, ${s.color}, ${s.color}cc)` }}
                    >
                      {s.n}
                    </span>
                  </div>

                  <h3 className="font-display text-base leading-snug text-navy">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{s.sub}</p>
                </div>
              </motion.div>
            </StaggerItem>

            {i < STEPS.length - 1 && (
              <StaggerItem className="flex items-center justify-center lg:w-6">
                <div className="flex flex-col items-center gap-1 lg:flex-row">
                  <div className="flow-connector h-8 w-0.5 rounded-full lg:h-0.5 lg:w-8" />
                  <ArrowRight className="h-3.5 w-3.5 text-clinic-400 opacity-60 hidden lg:block" />
                </div>
              </StaggerItem>
            )}
          </Fragment>
        ))}
      </Stagger>

      {/* Approval ribbon */}
      <motion.div
        className="mt-8 relative overflow-hidden rounded-3xl border border-white/70 bg-white/80 p-5 shadow-glass backdrop-blur"
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay: 0.4, duration: 0.5 }}
      >
        {/* Rainbow shimmer bg */}
        <div className="absolute inset-0 iridescent rounded-3xl opacity-40" />

        <div className="relative flex flex-col items-center justify-between gap-5 md:flex-row">
          <div className="flex items-center gap-3">
            <span className="tricolor-bar h-10 w-1.5 flex-shrink-0 rounded-full" />
            <p className="text-sm font-semibold text-navy">
              <span className="text-gradient-teal font-bold">Technology for Transparency</span>
              <span className="text-slate-400"> · </span>
              <span className="text-emerald-700 font-bold">AI for a Better Tomorrow</span>
              <span className="mt-0.5 block text-xs font-medium text-slate-600">#AIForHealthcare · #DigitalIndia · #DCIPortal</span>
            </p>
          </div>

          <span className="inline-flex items-center gap-2.5 rounded-2xl border-2 border-emerald-500/30 bg-gradient-to-r from-emerald-50 to-clinic-50 px-5 py-3 font-display text-lg text-emerald-700 shadow-lg">
            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            <span>Approved by AI</span>
          </span>
        </div>
      </motion.div>
    </div>
  );
}
