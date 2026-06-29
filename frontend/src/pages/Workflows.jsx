import { Link } from 'react-router-dom';
import * as Icons from '../lib/icons.js';
import { ArrowRight, ScanEye } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { WORKFLOWS as FB_WORKFLOWS } from '../lib/data.js';
import { getWorkflows } from '../api/workflowApi.js';
import { useApiData } from '../hooks/useApiData.js';
import { DentalVector } from '../components/public/DentalVector.jsx';

export default function Workflows() {
  const { data: WORKFLOWS } = useApiData(getWorkflows, FB_WORKFLOWS, []);
  return (
    <div>
      <PageHero eyebrow="Approval & inspection types" title="All 7 dental approval workflows"
        imageSrc="/images/dental-inspection.webp"
        imageAlt="Dental inspection team checking clinical equipment"
        description="Per the DCI, dental approvals run through seven inspection types — all sharing one proforma with a purpose flag. Each is wired to the DantaDrishti AI video inspection." />

      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-12">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-15" />
        <div className="pointer-events-none absolute top-20 left-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-10 right-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-7xl mx-auto px-6">
          <Stagger className="grid md:grid-cols-2 lg:grid-cols-3 gap-6" stagger={0.06}>
            {WORKFLOWS.map((w) => {
              const Icon = Icons[w.icon] || Icons.Workflow;
              return (
                <StaggerItem key={w.key}>
                  <Link to={`/workflows/${w.key}`}
                    className="group glow-card card-3d-hover flex flex-col overflow-hidden h-full">
                    {/* neon accent bar on hover */}
                    <div className="public-accent-bar" style={{ background: w.accent }} />
                    {/* shimmer accent line */}
                    <div className="h-1.5 relative overflow-hidden" style={{ background: w.accent }}>
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{
                        background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.5) 50%, transparent 100%)`,
                        animation: 'shimmer 2s linear infinite',
                        backgroundSize: '200% 100%',
                      }} />
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <div className="mb-3 flex items-center justify-between">
                        <DentalVector
                          variant={['hospital', 'education', 'chair', 'inspection', 'regulation', 'documents', 'dentist'][(w.n - 1) % 7]}
                          accent={w.accent}
                          className="h-20 w-20 transition-transform duration-300 group-hover:scale-105"
                        />
                        <span className="font-display text-3xl font-black transition group-hover:scale-110 stat-pulse" style={{ color: w.accent }}>{String(w.n).padStart(2, '0')}</span>
                      </div>
                      <h3 className="mb-2 font-display text-lg leading-snug text-navy group-hover:text-clinic-700 transition-colors">{w.name}</h3>
                      <p className="flex-1 text-sm leading-relaxed text-slate-600">{w.summary}</p>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-gradient-to-r from-clinic-50 to-clinic-50/60 px-2.5 py-0.5 font-mono text-[11px] text-clinic-700 border border-clinic-100/50">{w.clause}</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-coral/10 px-2 py-0.5 text-[11px] font-semibold text-coral">
                          <ScanEye className="h-3 w-3" /> AI inspection
                        </span>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold transition-transform group-hover:translate-x-1" style={{ color: w.accent }}>
                        View workflow <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>
    </div>
  );
}
