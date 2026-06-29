import { ScanEye, ShieldCheck, Timer, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Stagger, StaggerItem } from './Reveal.jsx';
import { DentalVector } from './DentalVector.jsx';

const PILLARS = [
  {
    icon: ScanEye,
    title: 'AI Video Inspection',
    sub: 'Real-time · Intelligent · Accurate',
    desc: 'Live browser-based video detection identifies dental chairs, X-ray units, autoclaves and faculty in real time.',
    color: '#4F46E5',
    border: 'border-clinic-200',
    bgFrom: 'from-clinic-50',
    bgTo: 'to-white',
    iconBg: 'bg-clinic-50',
    stat: '99.4%',
    statLabel: 'detection accuracy',
    statColor: '#4F46E5',
    vector: 'inspection',
  },
  {
    icon: ShieldCheck,
    title: 'Transparent & Objective',
    sub: 'Fair · Unbiased · Reliable',
    desc: 'Every decision is clause-cited, auditable and grounded in DCI Establishment Regulations 2006.',
    color: '#3B82F6',
    border: 'border-azure/30',
    bgFrom: 'from-sky-50',
    bgTo: 'to-white',
    iconBg: 'bg-sky-50',
    stat: '100%',
    statLabel: 'audit-chained',
    statColor: '#3B82F6',
    vector: 'regulation',
  },
  {
    icon: Timer,
    title: 'Faster Approvals',
    sub: 'Time-saving · Efficient',
    desc: 'Compress months of manual on-site inspection into days with AI-assisted clause verification.',
    color: '#3730A3',
    border: 'border-clinic-200',
    bgFrom: 'from-clinic-50',
    bgTo: 'to-white',
    iconBg: 'bg-clinic-50',
    stat: '75%',
    statLabel: 'time reduction',
    statColor: '#3730A3',
    vector: 'documents',
  },
  {
    icon: BarChart3,
    title: 'Quality Assurance',
    sub: 'Better Standards · Better Healthcare',
    desc: 'Consistent national standards applied uniformly across every institution, every inspection cycle.',
    color: '#3B82F6',
    border: 'border-azure/30',
    bgFrom: 'from-sky-50',
    bgTo: 'to-white',
    iconBg: 'bg-sky-50',
    stat: '28+',
    statLabel: 'states covered',
    statColor: '#3B82F6',
    vector: 'hospital',
  },
];

export function FeaturePillars() {
  return (
    <Stagger className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4" stagger={0.1}>
      {PILLARS.map((p) => (
        <StaggerItem key={p.title} className="flex">
          <motion.div
            className={`group relative flex w-full flex-col overflow-hidden rounded-3xl border ${p.border} bg-gradient-to-b ${p.bgFrom} ${p.bgTo} p-6 shadow-sm transition-all duration-300 hover:shadow-lg`}
            whileHover={{ y: -6, transition: { type: 'spring', stiffness: 280, damping: 20 } }}
          >
            {/* Colored accent line at top */}
            <div
              className="absolute inset-x-0 top-0 h-1 rounded-t-3xl"
              style={{ background: `linear-gradient(90deg, ${p.color}, ${p.color}66)` }}
            />

            {/* Glow on hover */}
            <div
              className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
              style={{ boxShadow: `0 0 0 1px ${p.color}30, 0 20px 50px ${p.color}18` }}
            />

            {/* Icon + DentalVector row */}
            <div className="relative mb-5 flex items-start justify-between">
              <div
                className={`flex h-13 w-13 items-center justify-center rounded-2xl ${p.iconBg} shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:shadow-md`}
                style={{ width: '3.25rem', height: '3.25rem', border: `1px solid ${p.color}25` }}
              >
                <p.icon className="h-6 w-6" style={{ color: p.color }} />
              </div>
              <DentalVector
                variant={p.vector}
                accent={p.color}
                className="h-14 w-14 opacity-55 transition-all duration-300 group-hover:scale-108 group-hover:opacity-80"
              />
            </div>

            {/* Text content */}
            <div className="relative flex flex-1 flex-col">
              <h3 className="mb-1.5 font-display text-[1.05rem] leading-snug text-navy">{p.title}</h3>
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{p.sub}</p>
              <p className="mb-5 flex-1 text-sm leading-relaxed text-slate-500">{p.desc}</p>

              {/* Stat */}
              <div className="mt-auto">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl font-black" style={{ color: p.statColor }}>
                    {p.stat}
                  </span>
                  <span className="text-xs font-medium text-slate-400">{p.statLabel}</span>
                </div>
                {/* Progress bar */}
                <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100"
                    style={{ background: `linear-gradient(90deg, ${p.color}, ${p.color}66)` }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </StaggerItem>
      ))}
    </Stagger>
  );
}
