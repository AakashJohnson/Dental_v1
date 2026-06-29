import { motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { AnimatedCounter } from './AnimatedCounter.jsx';
import { EQUIPMENT_CHECKLIST } from '../../lib/data.js';

// Short labels for the real Annexure-II / III equipment categories.
const SHORT = {
  dental_chair: 'Dental Chairs',
  hospital_bed: 'Hospital Beds',
  faculty: 'Faculty & Staff',
  radiology: 'Radiology Units',
  scrub: 'Scrub Stations',
  sterilisation: 'Sterilisation',
  pharmacy: 'Pharmacy',
};
const CHECKS = EQUIPMENT_CHECKLIST.map((e) => SHORT[e.key] || e.label);
const SCORE = 100;
const R = 52;
const CIRC = 2 * Math.PI * R;

/**
 * "AI Analysis in Progress" card (banner-style): six checks tick in
 * sequentially while a compliance ring fills and the score counts up.
 * Tuned for dark gradient sections.
 */
export function ComplianceCard() {
  const reduce = useReducedMotion();

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-6 shadow-glass-xl backdrop-blur-md sm:p-8">
      <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-clinic/25 blur-xl" />
      <div className="pointer-events-none absolute -left-8 bottom-0 h-40 w-40 rounded-full bg-azure/20 blur-xl" />

      <div className="relative mb-6 flex items-center gap-2">
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-clinic-300" />
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-clinic-200">AI Compliance Analysis</p>
      </div>

      <div className="relative grid items-center gap-6 sm:grid-cols-[1fr_auto]">
        {/* checks tick in one-by-one */}
        <div>
          <motion.ul
            className="grid grid-cols-2 gap-x-4 gap-y-3"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.4 }}
            variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.2 } } }}
          >
            {CHECKS.map((c) => (
              <motion.li
                key={c}
                className="flex items-center gap-2 text-sm font-medium text-white/90"
                variants={{
                  hidden: reduce ? { opacity: 0 } : { opacity: 0, x: -8 },
                  show: { opacity: 1, x: 0, transition: { duration: 0.35 } },
                }}
              >
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-400" />
                {c}
              </motion.li>
            ))}
          </motion.ul>
          <p className="mt-4 text-[11px] font-medium text-white/45">
            {CHECKS.length} DCI Annexure-II / III categories · verified against statutory minimums
          </p>
        </div>

        {/* compliance ring */}
        <div className="relative mx-auto h-36 w-36">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle cx="60" cy="60" r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
            <motion.circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke="#34D399"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              initial={{ strokeDashoffset: CIRC }}
              whileInView={{ strokeDashoffset: CIRC * (1 - SCORE / 100) }}
              viewport={{ once: true, amount: 0.5 }}
              transition={{ duration: 1.6, ease: 'easeOut', delay: 0.2 }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-3xl text-white">
              <AnimatedCounter value={SCORE} />%
            </span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white/60">Compliance</span>
          </div>
        </div>
      </div>
    </div>
  );
}
