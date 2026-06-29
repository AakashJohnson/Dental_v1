import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, ScanEye, Workflow } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Reveal } from '../components/public/Reveal.jsx';
import {
  PROCESS_PHASES as FB_PROCESS_PHASES,
  LAND_REQUIREMENTS as FB_LAND_REQUIREMENTS,
  DENTAL_CHAIR_PLAN as FB_DENTAL_CHAIR_PLAN,
} from '../lib/data.js';
import { getApprovalProcess } from '../api/homeApi.js';
import { useApiData } from '../hooks/useApiData.js';

const PHASE_ACCENTS = ['#4F46E5', '#3B82F6', '#FB7185', '#FCD34D'];

const PROCESS_FALLBACK = {
  phases: FB_PROCESS_PHASES,
  landRequirements: FB_LAND_REQUIREMENTS,
  chairPlan: FB_DENTAL_CHAIR_PLAN,
};

export default function Process() {
  const { data } = useApiData(getApprovalProcess, PROCESS_FALLBACK, []);
  const PROCESS_PHASES = data?.phases?.length ? data.phases : FB_PROCESS_PHASES;
  const LAND_REQUIREMENTS = data?.landRequirements?.length ? data.landRequirements : FB_LAND_REQUIREMENTS;
  const DENTAL_CHAIR_PLAN = data?.chairPlan?.length ? data.chairPlan : FB_DENTAL_CHAIR_PLAN;
  return (
    <div>
      <PageHero eyebrow="Approval workflow" title="From Form I to Letter of Permission"
        imageSrc="/images/dental-inspection.webp"
        imageAlt="Dental college inspection team reviewing a clinic"
        description="The DCI Establishment of New Dental Colleges Regulations, 2006 define a four-phase, time-bound pipeline. Here is the establishment journey end-to-end.">
        <Link to="/workflows" className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-semibold hover:bg-white/20 transition">
          <Workflow className="w-4 h-4" /> See all 7 inspection &amp; approval types <ArrowRight className="w-4 h-4" />
        </Link>
      </PageHero>

      {/* phases timeline */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-14">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-15" />
        <div className="pointer-events-none absolute top-10 right-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-10 left-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-5xl mx-auto px-6">
          <div className="relative">
            <div className="absolute left-6 md:left-1/2 top-0 bottom-0 w-1 md:-translate-x-1/2 rounded-full overflow-hidden">
              <div className="h-full w-full bg-gradient-to-b from-clinic via-azure to-gold" />
              {/* animated flow effect */}
              <div className="timeline-flow-line absolute inset-0" style={{ background: 'transparent' }} />
            </div>
            <div className="space-y-10">
              {PROCESS_PHASES.map((p, i) => {
                const accent = PHASE_ACCENTS[i % PHASE_ACCENTS.length];
                return (
                  <Reveal as="div" key={p.key} x={i % 2 ? 48 : -48} y={0} amount={0.4}
                    className={`relative flex flex-col md:flex-row gap-6 ${i % 2 ? 'md:flex-row-reverse' : ''}`}>
                    <div className="pl-16 md:w-1/2 md:px-8 md:pl-0">
                      <div className="glow-card p-6">
                        <div className="h-1 w-16 rounded-full mb-3" style={{ background: `linear-gradient(90deg, ${accent}, ${accent}66)` }} />
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded bg-coral/10 px-2 py-0.5 font-mono text-[11px] font-bold text-coral">{p.clause}</span>
                          <span className="rounded-full bg-clinic-50 px-2 py-0.5 text-[11px] font-semibold text-clinic-700">{p.window}</span>
                        </div>
                        <h3 className="mb-2 font-display text-xl text-navy">{p.title}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed mb-4">{p.desc}</p>
                        <ul className="space-y-1.5">
                          {p.items.map((it) => (
                            <li key={it} className="flex items-start gap-2 text-sm text-slate-700">
                              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: accent }} /> {it}
                            </li>
                          ))}
                        </ul>
                        {p.key === 'inspection' && (
                          <Link to="/inspection" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-coral hover:text-coral-dark transition">
                            <ScanEye className="w-4 h-4" /> Launch the live inspection demo <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                    <div className="step-badge-pulse absolute left-6 flex h-12 w-12 -translate-y-0 items-center justify-center rounded-full border-4 border-white font-bold text-white shadow-glass md:left-1/2 md:-translate-x-1/2"
                      style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)`, '--step-color': `${accent}66` }}>
                      {p.n}
                    </div>
                    <div className="hidden md:block md:w-1/2" />
                  </Reveal>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* requirement tables */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh-warm border-y border-white/40 py-14">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="pointer-events-none absolute top-0 right-0 h-64 w-64 rounded-full bg-gold/8 blur-xl" />
        <div className="max-w-5xl mx-auto px-6 grid md:grid-cols-2 gap-10">
          <Reveal as="div" x={-40} y={0}>
            <h3 className="font-display text-2xl text-navy mb-1">Land &amp; built-up area</h3>
            <p className="text-sm text-slate-500 mb-4">Reg. 6(2)(c) — phased construction targets.</p>
            <div className="glass-table">
              <table>
                <thead>
                  <tr><th>Intake</th><th>Land</th><th>1st yr</th><th>3rd yr</th></tr>
                </thead>
                <tbody>
                  {LAND_REQUIREMENTS.map((r) => (
                    <tr key={r.intake}>
                      <td>{r.intake}</td>
                      <td>{r.land}</td><td>{r.y1}</td><td>{r.y3}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
          <Reveal as="div" x={40} y={0} delay={0.1}>
            <h3 className="font-display text-2xl text-navy mb-1">Dental chairs (phased)</h3>
            <p className="text-sm text-slate-500 mb-4">Reg. 6(2)(k) — units of prescribed specification.</p>
            <div className="glass-table">
              <table>
                <thead>
                  <tr><th>Year</th><th>50 admissions</th><th>100 admissions</th></tr>
                </thead>
                <tbody>
                  {DENTAL_CHAIR_PLAN.map((r) => (
                    <tr key={r.year}>
                      <td>{r.year}</td>
                      <td>{r.i50}</td><td>{r.i100}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
