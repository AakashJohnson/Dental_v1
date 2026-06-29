import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { BarChart3, TrendingUp, Activity, ScanEye } from 'lucide-react';
import { SectionHeading } from './SectionHeading.jsx';
import { AnimatedCounter } from './AnimatedCounter.jsx';
import { Atmosphere } from './Atmosphere.jsx';
import { STATE_DISTRIBUTION, KPIS } from '../../lib/data.js';
import { DentalVector } from './DentalVector.jsx';

/* ─── single animated bar row ─── */
function AnimatedBarRow({ state, gradeA, total, maxTotal, index, isInView }) {
  const safeMaxTotal = Number.isFinite(maxTotal) && maxTotal > 0 ? maxTotal : 1;
  const pct = Math.min(100, Math.max(0, (total / safeMaxTotal) * 100));
  const delay = index * 0.1; // 100ms stagger per row

  return (
    <motion.div
      className="group"
      initial={{ opacity: 0, x: -16 }}
      animate={isInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -16 }}
      transition={{ duration: 0.4, delay: delay, ease: 'easeOut' }}
    >
      <div className="mb-1 flex items-center gap-3">
        <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-clinic-50 text-xs font-bold text-clinic-700">
          {index + 1}
        </span>
        <span className="flex-1 truncate text-sm font-medium text-navy">{state}</span>
        <span className="text-[11px] text-slate-500">{gradeA} A-grade</span>
        <motion.span
          className="w-8 text-right font-display text-lg tabular-nums text-clinic-700"
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 0.3, delay: delay + 0.3 }}
        >
          {total}
        </motion.span>
      </div>

      {/* bar track */}
      <div className="ml-10 h-2 overflow-hidden rounded-full bg-slate-200">
        <motion.div
          className="h-full origin-left rounded-full bg-gradient-to-r from-clinic-400 to-azure"
          style={{ width: `${pct}%` }}
          initial={{ scaleX: 0 }}
          animate={isInView ? { scaleX: 1 } : { scaleX: 0 }}
          transition={{
            duration: 1.1,
            delay: delay + 0.15,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
      </div>
    </motion.div>
  );
}

/* ─── sidebar stat card ─── */
const statCardVariants = {
  hidden: { opacity: 0, x: 30, scale: 0.95 },
  visible: (i) => ({
    opacity: 1,
    x: 0,
    scale: 1,
    transition: { duration: 0.5, delay: i * 0.12, ease: 'easeOut' },
  }),
};

/* ─── main section ─── */
export function AcrossBharatSection() {
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { once: true, margin: '-80px' });
  const maxTotal = Math.max(...STATE_DISTRIBUTION.map(({ total }) => Number(total) || 0), 1);

  const stats = [
    { icon: BarChart3, label: 'Total Colleges', value: KPIS.colleges, color: '#4F46E5' },
    { icon: TrendingUp, label: 'Rated Institutions', value: KPIS.rated, color: '#3B82F6' },
    { icon: Activity, label: 'Applications this cycle', value: KPIS.applicationsThisCycle, color: '#FB7185' },
    { icon: ScanEye, label: 'AI inspections done', value: KPIS.inspectionsAi, color: '#FCD34D' },
  ];

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-mint via-white to-clinic-50 py-20">
      <div className="absolute inset-0 tooth-bg opacity-40" />
      <div className="pointer-events-none absolute top-20 left-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
      <div className="relative mx-auto max-w-7xl px-6" ref={sectionRef}>
        <SectionHeading
          eyebrow="Across Bharat"
          title="Every state. Every college. Live."
          description="Real-time distribution of dental institutions across the nation, by state and grade."
        />
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_400px]">
          {/* bars */}
          <div className="glass-card p-6 md:p-8">
            <motion.div
              className="mb-6 flex items-center justify-between"
              initial={{ opacity: 0, y: -10 }}
              animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.5 }}
            >
              <div>
                <h3 className="font-display text-xl text-clinic-700">College density across India</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Shaded by total dental colleges per State/UT.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-clinic-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-clinic-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-clinic-600" /> Live
              </span>
            </motion.div>
            <div className="space-y-3">
              {STATE_DISTRIBUTION.map((s, i) => (
                <AnimatedBarRow
                  key={s.state}
                  state={s.state}
                  gradeA={s.gradeA}
                  total={s.total}
                  maxTotal={maxTotal}
                  index={i}
                  isInView={isInView}
                />
              ))}
            </div>
          </div>

          {/* stats sidebar */}
          <div className="space-y-4">
            {stats.map((s, i) => (
              <motion.div
                key={s.label}
                className="glass-card flex items-center gap-4 p-5"
                custom={i}
                variants={statCardVariants}
                initial="hidden"
                animate={isInView ? 'visible' : 'hidden'}
              >
                <DentalVector
                  variant={['hospital', 'education', 'chair', 'inspection'][i]}
                  accent={s.color}
                  className="h-16 w-16"
                />
                <div>
                  <p className="font-display text-3xl leading-none text-navy">
                    <AnimatedCounter value={s.value} />
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{s.label}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
