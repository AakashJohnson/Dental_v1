import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, MapPin, FileText, ScanEye, Workflow, ArrowRight, ArrowUpRight, ShieldCheck, Sparkles,
  Building2, Award, Armchair, BedDouble,
  MonitorPlay, CheckCircle2, Languages, Cpu,
} from 'lucide-react';
import { ToothCheckIcon } from '../components/icons/Tooth.jsx';
import { SectionHeading } from '../components/public/SectionHeading.jsx';
import { AnimatedCounter } from '../components/public/AnimatedCounter.jsx';
import { WorkflowJourney } from '../components/public/WorkflowJourney.jsx';
import { DocumentLibrary } from '../components/public/DocumentLibrary.jsx';
import { PersonaGrid } from '../components/public/PersonaGrid.jsx';
import { AiAgentShowcase } from '../components/public/AiAgentShowcase.jsx';
import { Badge } from '../components/public/Badge.jsx';
import { Atmosphere } from '../components/public/Atmosphere.jsx';
import { Reveal } from '../components/public/Reveal.jsx';
import { OrbitShowcase } from '../components/public/OrbitShowcase.jsx';
import { FeaturePillars } from '../components/public/FeaturePillars.jsx';
import { ComplianceCard } from '../components/public/ComplianceCard.jsx';
import { ApprovalWorkflow } from '../components/public/ApprovalWorkflow.jsx';
import { Typewriter } from '../components/public/Typewriter.jsx';
import { AcrossBharatSection } from '../components/public/AcrossBharatSection.jsx';
import { DentalVector } from '../components/public/DentalVector.jsx';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';
import { StatutoryPathways } from '../components/public/StatutoryPathways.jsx';
import { Deferred } from '../components/public/Deferred.jsx';
import { shouldReduceEffects } from '../lib/perf.js';
import {
  TAGLINES as FB_TAGLINES,
  TRUST_BAR as FB_TRUST_BAR,
  KPIS as FB_KPIS,
  STATE_DISTRIBUTION as FB_STATE_DISTRIBUTION,
  COLLEGES as FB_COLLEGES,
  WORKFLOWS as FB_WORKFLOWS,
} from '../lib/data.js';
import { getHome } from '../api/homeApi.js';
import { useApiData } from '../hooks/useApiData.js';
import * as LucideIcons from '../lib/icons.js';

const HERO_CHIPS = [
  { label: 'AI video inspection', icon: ScanEye },
  { label: 'DCI 2006 compliant', icon: ShieldCheck },
  { label: 'In-browser detection', icon: Cpu },
  { label: '9 Indian languages', icon: Languages },
  { label: 'Clause-cited workflows', icon: Workflow },
  { label: 'Tamper-evident vault', icon: FileText },
];

const heroContainer = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
};
const heroItem = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

const HOME_FALLBACK = {
  taglines: FB_TAGLINES,
  trustBar: FB_TRUST_BAR,
  kpis: FB_KPIS,
  stateDistribution: FB_STATE_DISTRIBUTION,
  featuredColleges: FB_COLLEGES,
  workflows: FB_WORKFLOWS,
};

export default function Home() {
  const { data } = useApiData(getHome, HOME_FALLBACK, []);
  // On mobile/low-end, skip the hero's enter animation so the headline +
  // subheadline (the LCP text) paint the instant React commits, instead of
  // fading in from opacity:0 after the JS-driven stagger runs.
  const reduceFx = shouldReduceEffects();

  // Live values from /public/home, each guarded by the static fallback.
  const TAGLINES = data?.taglines?.length ? data.taglines : FB_TAGLINES;
  const TRUST_BAR = data?.trustBar?.length ? data.trustBar : FB_TRUST_BAR;
  const KPIS = data?.kpis || FB_KPIS;
  const STATE_DISTRIBUTION = data?.stateDistribution?.length ? data.stateDistribution : FB_STATE_DISTRIBUTION;
  const COLLEGES = data?.featuredColleges?.length ? data.featuredColleges : FB_COLLEGES;
  const WORKFLOWS = data?.workflows?.length ? data.workflows : FB_WORKFLOWS;

  const gradeA = COLLEGES.filter((c) => c.grade === 'A');
  const leaderboard = (gradeA.length ? gradeA : COLLEGES).slice(0, 6);

  return (
    <div className="overflow-hidden">
      <section className="mobile-home-banner public-banner-opaque relative overflow-hidden bg-white">
        {/* Responsive LCP image: phones get a 65 KB / 960px variant instead of
            the 208 KB / 1916px desktop master, so the largest paint downloads
            fast on throttled mobile. */}
        <picture>
          <source media="(max-width: 768px)" srcSet="/images/hero-banner-mobile.webp" width="960" height="411" />
          <img
            src="/images/hero-banner.webp"
            alt="AI Video-based Inspection for dental college approval"
            className="block h-auto w-full"
            width="1916"
            height="821"
            loading="eager"
            fetchpriority="high"
            decoding="async"
          />
        </picture>
        {/* Lightweight CSS shine sweep — restores the cinematic motion the
            old 4 MB animated SVG carried, at zero network cost. */}
        <span className="banner-shine pointer-events-none absolute inset-0" aria-hidden="true" />
      </section>

      {/* ─────────────── STATUTORY PATHWAYS · APPLY / SIGN IN ─────────────── */}
      <section className="section-glow-border relative z-10 overflow-hidden py-16 md:py-20" style={{ background: 'linear-gradient(175deg, #EEF4FB 0%, #F0EEFF 55%, #E8F8F5 100%)' }}>
        <div className="absolute inset-0 grid-light pointer-events-none opacity-60" />
        <div className="pointer-events-none absolute -top-20 right-0 h-80 w-80 rounded-full bg-clinic/15 blur-xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/4 h-64 w-64 rounded-full bg-iris/12 blur-xl" />
        <div className="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(79, 70, 229,0.4), rgba(124,111,240,0.3), rgba(79, 70, 229,0.4), transparent)' }} />
        <div className="relative z-10 mx-auto max-w-7xl px-6">
          <SectionHeading
            eyebrow="Apply online · Sign in to file"
            title="Choose the statutory pathway"
            description="All 7 inspection workflows under the DCI Establishment Regulations, 2006 — each carries its own form, fee and statutory window. Pick a pathway and sign in to start filing your application."
            className="mb-10"
          />
          <StatutoryPathways />
        </div>
      </section>

      {/* ─────────────── HERO ─────────────── */}
      <section className="public-banner-opaque relative overflow-hidden hero-mesh text-navy">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg pointer-events-none opacity-20" />
        <Atmosphere variant="light" />
        {/* Rich multi-layer glow blobs */}
        <div className="pointer-events-none absolute top-10 right-1/4 h-96 w-96 rounded-full bg-clinic/15 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-80 w-80 rounded-full bg-azure/12 blur-xl float-slower" />
        <div className="pointer-events-none absolute top-1/3 left-1/4 h-64 w-64 rounded-full bg-iris/10 blur-xl float-1" />
        <div className="pointer-events-none absolute bottom-1/4 right-1/3 h-56 w-56 rounded-full bg-coral/10 blur-xl float-2" />
        {/* Floating sparkles */}
        <FloatingSparkles count={14} dotCount={8} />

        {/* revolving connected instrument orbit */}
        <OrbitShowcase />

        <div className="relative z-10 mx-auto max-w-7xl px-6 pt-16 pb-16 md:pt-24 md:pb-20">
          <motion.div variants={heroContainer} initial={reduceFx ? false : 'hidden'} animate="show" className="max-w-[760px]">
            <motion.div variants={heroItem}>
              <Badge tone="coral" icon={Sparkles} className="mb-6">AI Video-based Inspection</Badge>
            </motion.div>
            <motion.h1
              variants={heroItem}
              className="mb-5 font-display text-[clamp(2.4rem,6vw,4.25rem)] font-black leading-[1.02] tracking-tight text-navy"
            >
              Dental college approval,
              <span className="text-gradient-animate block bg-gradient-to-r from-clinic via-azure to-clinic-700 bg-clip-text text-transparent">
                inspected by AI.
              </span>
            </motion.h1>
            <motion.div variants={heroItem} className="mb-6 flex items-center gap-2">
              <span className="tricolor-underline h-1.5 w-24 rounded-full" />
              <span className="h-1.5 w-6 rounded-full bg-[#138808]/70" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff9933]" />
            </motion.div>
            <motion.p
              variants={heroItem}
              className="mb-7 min-h-[2rem] text-base font-medium text-slate-600 md:text-lg"
            >
              <Typewriter texts={TAGLINES} className="text-clinic-700" />
            </motion.p>

            <motion.div variants={heroItem} className="mobile-cta-group mb-9 flex flex-wrap gap-3">
              <Link to="/inspection" className="btn-sheen btn-sheen-animated bg-gradient-to-r from-coral to-coral-dark px-6 py-3 text-white shadow-[0_18px_38px_rgba(251,113,133,0.32)]">
                <ScanEye className="h-5 w-5" /> Launch DantaDrishti <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link to="/colleges" className="glass-card-hover inline-flex items-center gap-2 px-6 py-3 font-semibold text-navy">
                <Search className="h-5 w-5 text-clinic-600" /> Find a college
              </Link>
              <Link to="/process" className="glass-card-hover inline-flex items-center gap-2 px-6 py-3 font-semibold text-navy">
                <Workflow className="h-5 w-5 text-clinic-600" /> Approval process
              </Link>
            </motion.div>

            {/* feature chips */}
            <motion.div variants={heroItem} className="mb-9 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-3">
              {HERO_CHIPS.map(({ label, icon: Icon }, i) => (
                <div key={label} className="glass-tile flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-navy sm:text-[13px]">
                  <DentalVector
                    variant={['inspection', 'regulation', 'ai', 'education', 'documents', 'hospital'][i]}
                    className="h-8 w-8 flex-shrink-0"
                  />
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </motion.div>

            {/* KPI strip */}
            <motion.div variants={heroItem} className="grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { icon: Building2, value: KPIS.colleges, label: 'Dental colleges', color: '#4F46E5', vector: 'hospital' },
                { icon: MapPin, value: KPIS.states, label: 'States covered', color: '#3B82F6', vector: 'education' },
                { icon: Armchair, value: KPIS.chairsInspected, label: 'Chairs inspected', color: '#3730A3', vector: 'chair' },
                { icon: ScanEye, value: KPIS.inspectionsAi, label: 'AI inspections', color: '#3B82F6', vector: 'inspection' },
              ].map(({ icon: Icon, value, label, color, vector }, i) => (
                <motion.div
                  key={label}
                  className="group gradient-card sheen-card relative overflow-hidden px-4 py-4"
                  whileHover={{ y: -4, transition: { type: 'spring', stiffness: 300, damping: 20 } }}
                >
                  {/* Top accent bar (canonical card language) */}
                  <div className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-3xl transition-transform duration-500 group-hover:scale-x-100" style={{ background: color }} />
                  {/* Tinted bg on hover */}
                  <div
                    className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ background: `linear-gradient(135deg, ${color}10, ${color}05)` }}
                  />
                  {/* Glow */}
                  <div
                    className="absolute inset-0 rounded-3xl opacity-0 transition-all duration-300 group-hover:opacity-100"
                    style={{ boxShadow: `0 16px 36px ${color}22` }}
                  />
                  <DentalVector
                    variant={vector}
                    accent={color}
                    className="absolute -right-2 -top-2 h-16 w-16 opacity-50 transition-all duration-300 group-hover:scale-110 group-hover:opacity-75"
                  />
                  <div className="relative z-10">
                    <p className="font-display text-3xl font-black leading-none md:text-4xl counter-glow" style={{ color, '--counter-color': `${color}66` }}>
                      <AnimatedCounter value={value} />
                    </p>
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p>
                    <div className="mt-2 h-0.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full w-2/3 rounded-full origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100" style={{ background: `${color}40` }} />
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </motion.div>
        </div>

        {/* trust strip */}
        <div className="relative z-10 border-t border-navy/8 backdrop-blur-sm" style={{ background: 'linear-gradient(90deg, rgba(79, 70, 229,0.08), rgba(59, 130, 246,0.06), rgba(79, 70, 229,0.08))' }}>
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 py-3 text-[11px] tracking-[0.06em] text-navy/65">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-3.5 w-3.5 text-clinic-600" /> Governed under
            </span>
            {TRUST_BAR.map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-clinic-500" /> {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────── FEATURE PILLARS ─────────────── */}
      <section className="section-glow-border relative z-10 overflow-hidden py-20" style={{ background: 'linear-gradient(175deg, #E8F8F5 0%, #EEF4FB 40%, #F0EEFF 100%)' }}>
        {/* Grid texture */}
        <div className="absolute inset-0 grid-light pointer-events-none opacity-60" />
        {/* Radial color accents */}
        <div className="pointer-events-none absolute -top-20 left-0 h-80 w-80 rounded-full bg-clinic/18 blur-xl" />
        <div className="pointer-events-none absolute top-1/2 right-0 h-72 w-72 rounded-full bg-iris/12 blur-xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-azure/14 blur-xl" />
        {/* Top divider glow */}
        <div className="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(79, 70, 229,0.4), rgba(124,111,240,0.3), rgba(79, 70, 229,0.4), transparent)' }} />
        <div className="relative z-10 mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="Why DCI portal" title="Built different. Built for India." description="Four pillars that make dental college approval transparent, fast, and tamper-proof." className="mb-10" />
          <FeaturePillars />
        </div>
      </section>

      {/* ─────────────── SMART APPROVAL WORKFLOW ─────────────── */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh-warm py-20">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <Atmosphere variant="light" />
        <div className="pointer-events-none absolute top-10 right-1/4 h-72 w-72 rounded-full bg-iris/15 blur-xl float-slow" />
        <div className="relative z-10 mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="End-to-end · AI-driven" title="Smart Approval Workflow"
            description="From a secure video walkthrough to a transparent decision — five AI-assisted stages that compress months of manual inspection into an auditable, clause-cited pipeline." />
          <ApprovalWorkflow />
        </div>
      </section>

      {/* ─────────────── FEATURE: AI INSPECTION ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden bg-gradient-to-br from-navy via-[#0F2E45] to-clinic-900 py-20 text-white">
        <div className="absolute inset-0 dot-grid opacity-20" />
        <div className="absolute inset-0 neural-bg opacity-15" />
        <FloatingSparkles count={10} dotCount={6} />
        <div className="pointer-events-none absolute top-0 right-0 h-96 w-96 rounded-full bg-coral/25 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-80 w-80 rounded-full bg-clinic/25 blur-xl float-slower" />
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-64 w-64 rounded-full bg-iris/15 blur-xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2">
          <div>
            <Badge tone="coral" icon={ScanEye} className="mb-5 badge-glow">DantaDrishti · दंतदृष्टि</Badge>
            <h2 className="mb-5 font-display text-3xl leading-tight md:text-5xl">
              Online video inspection that{' '}
              <span className="text-neon-gold">sees</span>{' '}
              the equipment.
            </h2>
            <p className="mb-7 text-lg leading-relaxed text-white/80">
              Instead of a manual on-site count, DantaDrishti runs a live video walkthrough in the browser and detects each
              <strong className="text-white"> dental chair, X-ray unit, autoclave, hospital bed</strong> and faculty member in real time —
              ticking them against DCI Annexure-II and computing a live compliance score.
            </p>
            <div className="mb-8 grid gap-3 sm:grid-cols-2">
              {[
                { icon: Armchair, t: 'Counts dental chairs', s: 'Min. 10 (Annexure II)', color: '#4F46E5', vec: 'chair' },
                { icon: BedDouble, t: 'Verifies hospital beds', s: '100-bed requirement', color: '#3B82F6', vec: 'hospital' },
                { icon: MonitorPlay, t: 'Detects radiology units', s: 'IOPA / OPG displays', color: '#FB7185', vec: 'inspection' },
                { icon: CheckCircle2, t: 'Live compliance score', s: 'Auto-authenticated report', color: '#FCD34D', vec: 'ai' },
              ].map((f, i) => (
                <div
                  key={f.t}
                  className="group neon-card holo-shimmer flex items-start gap-3 p-3.5 cursor-default"
                  style={{ '--accent': f.color }}
                >
                  <div
                    className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ background: `radial-gradient(circle at 20% 50%, ${f.color}20, transparent 70%)` }}
                  />
                  <DentalVector
                    variant={f.vec}
                    accent={f.color}
                    className="relative z-10 h-14 w-14 flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className="relative z-10">
                    <p className="text-sm font-semibold">{f.t}</p>
                    <p className="text-xs text-white/55">{f.s}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link to="/inspection" className="btn-sheen btn-sheen-animated btn-spring bg-gradient-to-r from-gold to-gold-dark px-6 py-3 text-navy shadow-[0_18px_38px_rgba(252,211,77,0.4)]">
                <ScanEye className="h-5 w-5" /> Start a live inspection <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* live compliance analysis card */}
          <ComplianceCard />
        </div>
      </section>

      {/* ─────────────── 7 INSPECTION TYPES ─────────────── */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden mesh-light py-20">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <Atmosphere variant="light" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 h-80 w-80 rounded-full bg-azure/10 blur-xl float-slower" />
        <div className="pointer-events-none absolute top-10 left-1/4 h-64 w-64 rounded-full bg-iris/8 blur-xl float-1" />
        <div className="relative z-10 mx-auto max-w-7xl px-6">
          <SectionHeading eyebrow="All seven covered" title="Seven inspection &amp; approval types"
            description="Every DCI dental approval is an inspection type — from a new college to a 5-yearly periodic review. Each is a clause-cited workflow wired to DantaDrishti." />
          <Reveal as="div" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOWS.map((w, i) => {
              const Icon = LucideIcons[w.icon] || LucideIcons.Workflow;
              // Fixed brand accents (teal/azure only) for a cohesive light grid.
              const accent = ['#4F46E5', '#3B82F6', '#3730A3', '#4F46E5', '#4338CA', '#3B82F6', '#4F46E5'][i % 7];
              return (
                <Link
                  key={w.key}
                  to={`/workflows/${w.key}`}
                  className="group gradient-card sheen-card card-3d-hover overflow-hidden p-5 transition-all duration-300"
                >
                  {/* Accent bar */}
                  <div className="absolute inset-x-0 top-0 h-1 rounded-t-3xl origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100" style={{ background: accent }} />
                  {/* Tinted bg */}
                  <div className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `linear-gradient(135deg, ${accent}12, transparent 60%)` }} />

                  <div className="relative mb-3 flex items-center justify-between">
                    <DentalVector
                      variant={['hospital', 'education', 'chair', 'inspection', 'regulation', 'documents', 'dentist'][i % 7]}
                      accent={accent}
                      className="h-16 w-16 transition-transform duration-300 group-hover:scale-108"
                    />
                    <div className="text-right">
                      <span className="font-display text-2xl font-black" style={{ color: accent }}>{String(w.n).padStart(2, '0')}</span>
                    </div>
                  </div>
                  <h3 className="mb-1.5 text-sm font-semibold leading-snug text-navy transition-colors duration-200 group-hover:text-clinic-700">{w.short}</h3>
                  <p className="line-clamp-3 text-xs leading-relaxed text-slate-500">{w.summary}</p>
                </Link>
              );
            })}
            <Link
              to="/workflows"
              className="group relative flex flex-col items-start justify-center overflow-hidden rounded-3xl p-5 text-white shadow-glass transition-all duration-300 hover:-translate-y-1.5 hover:shadow-glass-xl"
              style={{ background: 'linear-gradient(135deg, #4F46E5 0%, #3B82F6 50%, #0284C7 100%)' }}
            >
              {/* Animated grid inside CTA card */}
              <div className="absolute inset-0 neural-bg opacity-25" />
              <FloatingSparkles count={4} dotCount={2} className="opacity-60" />
              <div className="relative z-10">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                  <ScanEye className="h-5 w-5 text-white" />
                </div>
                <h3 className="font-display text-lg leading-snug">Explore all workflows</h3>
                <p className="mt-1 text-sm text-white/75">All 7 DCI approval types</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold transition-transform group-hover:translate-x-1">
                  View all <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ─────────────── PROCESS ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden bg-gradient-to-br from-[#0A2E2B] via-[#0D3D57] to-[#1E1B4B] py-20">
        <div className="absolute inset-0 dot-grid opacity-20" />
        <div className="absolute inset-0 neural-bg opacity-12" />
        <FloatingSparkles count={12} dotCount={6} />
        <div className="pointer-events-none absolute top-0 right-0 h-96 w-96 rounded-full bg-gold/18 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-clinic/20 blur-xl float-2" />
        <div className="pointer-events-none absolute top-1/3 right-1/3 h-56 w-56 rounded-full bg-azure/15 blur-xl float-3" />
        <div className="relative mx-auto max-w-7xl px-6">
          <SectionHeading dark eyebrow="How it works" title="The four-phase approval journey"
            description="Every new dental college passes through a transparent, clause-cited pipeline grounded in the DCI Establishment Regulations, 2006 — from Form I to the Letter of Permission." />
          <WorkflowJourney />
          <div className="mt-10 text-center">
            <Link
              to="/process"
              className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-5 py-2.5 font-semibold text-gold backdrop-blur-sm transition-all hover:bg-gold/20 hover:border-gold/50"
            >
              Read the full process walkthrough <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────── DOCUMENTS ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden py-20" style={{ background: 'linear-gradient(150deg, #071428 0%, #0A2840 35%, #0D3D57 70%, #0A2E2B 100%)' }}>
        <div className="absolute inset-0 dot-grid opacity-20" />
        <div className="absolute inset-0 neural-bg opacity-18" />
        <FloatingSparkles count={14} dotCount={7} />
        <div className="pointer-events-none absolute top-0 left-0 h-80 w-80 rounded-full bg-azure/22 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-10 right-10 h-72 w-72 rounded-full bg-gold/18 blur-xl float-2" />
        <div className="pointer-events-none absolute top-1/2 left-1/3 h-64 w-64 rounded-full bg-clinic/16 blur-xl float-3" />

        <div className="relative mx-auto max-w-7xl px-6">
          <SectionHeading dark eyebrow="Documents required" title="39 documents. Eight families. One vault."
            description="Each upload is SHA-256 hashed, virus-scanned and AI-validated against the cited DCI clause — tamper-evident from day one." />

          {/* 3 trust cards above the grid */}
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: '🔐', label: 'SHA-256 Hashed', desc: 'Every file gets a unique tamper-proof fingerprint', color: '#4F46E5' },
              { icon: '🦠', label: 'Virus + OCR Scanned', desc: 'Automated malware scan and text extraction on upload', color: '#3B82F6' },
              { icon: '⚖️', label: 'Clause-Validated', desc: 'AI checks each document against its exact DCI regulation', color: '#FCD34D' },
            ].map((c) => (
              <div
                key={c.label}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/6 px-4 py-3 backdrop-blur-sm"
              >
                <span className="text-2xl">{c.icon}</span>
                <div>
                  <p className="text-sm font-bold text-white">{c.label}</p>
                  <p className="text-xs text-white/50">{c.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <DocumentLibrary compact />

          <div className="mt-10 text-center">
            <Link
              to="/documents"
              className="btn-sheen btn-spring group bg-gradient-to-r from-gold to-gold-dark px-6 py-3 text-navy shadow-[0_14px_36px_rgba(252,211,77,0.35)]"
            >
              <FileText className="h-4 w-4" /> View the full document library
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────── PERSONAS … CTA (deferred until scrolled near) ─────────────── */}
      <Deferred minHeight={2400}>
      {/* ─────────────── PERSONAS ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden py-20" style={{ background: 'linear-gradient(155deg, #0A0F1E 0%, #1B1040 35%, #1E1B4B 70%, #071428 100%)' }}>
        <div className="absolute inset-0 dot-grid opacity-22" />
        <div className="absolute inset-0 neural-bg opacity-20" />
        <FloatingSparkles count={16} dotCount={9} />
        <div className="pointer-events-none absolute -top-10 left-1/4 h-80 w-80 rounded-full bg-iris/22 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-plum/18 blur-xl float-slower" />
        <div className="pointer-events-none absolute top-1/2 right-0 h-64 w-64 rounded-full bg-azure/18 blur-xl float-1" />
        <div className="pointer-events-none absolute bottom-1/3 left-0 h-56 w-56 rounded-full bg-clinic/16 blur-xl float-3" />

        <div className="relative mx-auto max-w-7xl px-6">
          <SectionHeading dark eyebrow="Built for everyone" title="Ten personas. Ten crafted dashboards."
            description="From the applicant Trust to the AI inspector and the Central Government, every stakeholder gets a role-shaped portal with live data." />

          {/* Role stats bar */}
          <div className="mb-10 flex flex-wrap items-center justify-center gap-3">
            {[
              { label: '4 Applicant roles', color: '#4F46E5' },
              { label: '3 Inspection roles', color: '#FB7185' },
              { label: '2 Government roles', color: '#FCD34D' },
              { label: '1 Admin role',       color: '#7C6FF0' },
            ].map((s) => (
              <div
                key={s.label}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/6 px-3.5 py-1.5 text-xs font-semibold text-white/70 backdrop-blur-sm"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: s.color, boxShadow: `0 0 6px ${s.color}` }} />
                {s.label}
              </div>
            ))}
          </div>

          <PersonaGrid />
        </div>
      </section>

      {/* ─────────────── AI AGENTS ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden bg-gradient-to-br from-[#0A1628] via-[#0F2E45] to-[#0A2E2B] py-20 text-white">
        <div className="absolute inset-0 dot-grid opacity-20" />
        <div className="absolute inset-0 neural-bg opacity-20" />
        <FloatingSparkles count={16} dotCount={8} />
        <div className="pointer-events-none absolute top-10 right-10 h-72 w-72 rounded-full bg-coral/22 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-1/4 h-64 w-64 rounded-full bg-iris/18 blur-xl float-2" />
        <div className="pointer-events-none absolute top-1/2 left-0 h-56 w-56 rounded-full bg-clinic/18 blur-xl float-3" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-12 text-center">
            <div className="mb-4 flex justify-center">
              <Badge tone="gold" icon={Sparkles} className="badge-glow">DCI portal Intelligence</Badge>
            </div>
            <h2 className="font-display text-3xl tracking-tight md:text-5xl">
              Six AI agents,<br />
              <span className="text-gradient-teal">trained on the DCI regulations.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-white/75">
              From live vision inspection to clause-cited drafting — AI proposes, the human officer disposes.
            </p>
          </div>
          <AiAgentShowcase />
        </div>
      </section>

      {/* ─────────────── ACROSS BHARAT ─────────────── */}
      <AcrossBharatSection />

      {/* ─────────────── PREMIER INSTITUTIONS ─────────────── */}
      <section className="edge-glow-top relative overflow-hidden bg-gradient-to-br from-[#0A1628] via-[#1E1B4B] to-[#0A2E45] py-20">
        <div className="absolute inset-0 dot-grid opacity-20" />
        <FloatingSparkles count={10} dotCount={5} />
        <div className="pointer-events-none absolute top-0 right-0 h-80 w-80 rounded-full bg-gold/15 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-clinic/18 blur-xl float-2" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <div>
              <Badge tone="gold" icon={Award} className="mb-4 badge-glow">Excellence in Dental Education</Badge>
              <h2 className="mb-3 font-display text-4xl text-white md:text-5xl">
                Premier{' '}
                <span className="text-neon-gold">Institutions</span>
              </h2>
              <p className="max-w-2xl text-lg text-white/70">A-grade dental colleges setting the benchmark per DCI standards.</p>
            </div>
            <Link to="/colleges" className="btn-sheen btn-spring group bg-gradient-to-r from-gold to-gold-dark px-6 py-3 text-navy">
              View All Institutions <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
          <Reveal as="div" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {leaderboard.map((c, idx) => {
              const accents = ['#4F46E5', '#3B82F6', '#FB7185', '#FCD34D', '#818CF8', '#3730A3'];
              const a = accents[idx % accents.length];
              return (
                <Link key={c.id} to="/colleges" className="group">
                  <div className="neon-card holo-shimmer relative overflow-hidden rounded-3xl transition-all duration-350">
                    {/* Gradient bg on hover */}
                    <div className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `radial-gradient(circle at 20% 10%, ${a}18, transparent 60%)` }} />

                    {/* Colored top border */}
                    <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${a}, ${a}77, transparent)` }} />

                    {/* Grade badge */}
                    <div className="absolute right-4 top-4 z-10">
                      <div
                        className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl border border-white/20 shadow-xl transition-transform duration-300 group-hover:scale-110"
                        style={{ background: `linear-gradient(135deg, ${a}cc, ${a})` }}
                      >
                        <span className="text-[9px] font-bold uppercase leading-none tracking-widest text-white/75">Grade</span>
                        <span className="mt-0.5 text-xl font-extrabold leading-none text-white">{c.grade}</span>
                      </div>
                    </div>

                    <div className="relative p-6 pr-24" style={{ background: `${a}0a` }}>
                      <h3 className="mb-2 line-clamp-2 font-display text-lg text-white">{c.name}</h3>
                      <div className="flex items-center gap-1.5 text-white/55">
                        <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate text-sm">{c.city}, {c.state}</span>
                      </div>
                    </div>

                    <div className="relative p-6 pt-0">
                      <div className="mb-4 grid grid-cols-3 gap-2">
                        {[{ v: c.intake, l: 'Intake' }, { v: c.chairs, l: 'Chairs' }, { v: c.beds, l: 'Beds' }].map((m) => (
                          <div key={m.l} className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-center backdrop-blur-sm">
                            <p className="font-display text-xl font-bold" style={{ color: a }}>{m.v}</p>
                            <p className="mt-1 text-[9px] uppercase tracking-wider text-white/45">{m.l}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between border-t border-white/10 pt-3">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/55">
                          <span className="relative flex h-2 w-2">
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                          </span>
                          {c.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-sm font-semibold transition-transform duration-200 group-hover:translate-x-1" style={{ color: a }}>
                          View <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </Reveal>
        </div>
      </section>

      {/* ─────────────── CTA ─────────────── */}
      <section className="relative py-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0A1628] via-[#1E1B4B] to-[#0D2E4A]" />
        <div className="absolute inset-0 neural-bg opacity-18" />
        <FloatingSparkles count={18} dotCount={10} />
        <div className="pointer-events-none absolute top-0 left-1/4 h-96 w-96 rounded-full bg-gold/15 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 right-1/4 h-80 w-80 rounded-full bg-clinic/18 blur-xl float-2" />
        <div className="pointer-events-none absolute top-1/2 right-0 h-64 w-64 rounded-full bg-iris/12 blur-xl float-3" />
        <div className="relative mx-auto max-w-7xl px-6">
          <div className="relative grid items-center gap-12 overflow-hidden rounded-3xl border border-white/12 bg-white/5 p-10 shadow-glass-xl backdrop-blur-md md:grid-cols-2 md:p-14">
            {/* Inner sparkles for CTA box */}
            <div className="pointer-events-none absolute top-0 right-0 h-48 w-48 rounded-full bg-gold/12 blur-xl" />
            <div className="pointer-events-none absolute bottom-0 left-0 h-40 w-40 rounded-full bg-clinic/12 blur-xl" />

            <div className="relative z-10">
              <Badge tone="gold" icon={Sparkles} className="mb-6 badge-glow">Get Started Today</Badge>
              <h2 className="mb-6 font-display text-4xl leading-tight text-white md:text-5xl">
                Begin your dental college{' '}
                <span className="text-neon-gold">journey</span>
              </h2>
              <p className="mb-8 text-lg leading-relaxed text-white/75">
                Trusts, Societies, Universities &amp; State Governments — file Form I, run an AI video inspection and track your scheme end-to-end.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link
                  to="/process"
                  className="btn-sheen btn-spring group bg-gradient-to-r from-gold via-gold to-gold-dark px-8 py-4 text-navy shadow-[0_18px_40px_rgba(252,211,77,0.38)]"
                >
                  Start an application <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/inspection"
                  className="inline-flex items-center gap-3 rounded-2xl border border-clinic/40 bg-clinic/10 px-8 py-4 font-semibold text-white backdrop-blur-sm transition-all hover:bg-clinic/20 hover:border-clinic/60"
                >
                  <ScanEye className="h-5 w-5 text-clinic-300" /> Try DantaDrishti
                </Link>
              </div>
            </div>

            <div className="relative z-10 space-y-4">
              <h3 className="mb-5 font-display text-xl text-white/80">
                <span className="text-neon-teal">Government-Grade</span> Excellence
              </h3>
              {[
                { icon: ScanEye, title: 'AI Video Inspection', desc: 'Equipment detected live, no manual count', color: '#FB7185', vec: 'inspection' },
                { icon: ShieldCheck, title: 'Zero Paperwork', desc: 'Every form digital, every clause cited', color: '#4F46E5', vec: 'documents' },
                { icon: ToothCheckIcon, title: 'DCI 2006 Compliant', desc: 'Grounded in the Establishment Regulations', color: '#3B82F6', vec: 'regulation' },
                { icon: Award, title: 'Tamper-evident', desc: 'SHA-256 hashed, audit-chained', color: '#FCD34D', vec: 'ai' },
              ].map((f, i) => (
                <div
                  key={f.title}
                  className="group neon-card flex items-start gap-4 p-4 hover:-translate-y-1 cursor-default"
                >
                  <div
                    className="absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ background: `radial-gradient(circle at 10% 50%, ${f.color}18, transparent 60%)` }}
                  />
                  <DentalVector
                    variant={f.vec}
                    accent={f.color}
                    className="relative z-10 h-14 w-14 flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className="relative z-10">
                    <h4 className="mb-0.5 font-semibold text-white">{f.title}</h4>
                    <p className="text-sm text-white/55">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      </Deferred>
    </div>
  );
}
