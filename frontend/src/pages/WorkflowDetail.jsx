import { Link, useParams, Navigate } from 'react-router-dom';
import * as Icons from '../lib/icons.js';
import {
  ArrowLeft, ArrowRight, ScanEye, CheckCircle2, Banknote, Clock, Armchair, FileText, Scale,
} from 'lucide-react';
import { WORKFLOWS as FB_WORKFLOWS, DOCUMENT_FAMILIES as FB_DOCUMENT_FAMILIES } from '../lib/data.js';
import { getWorkflow } from '../api/workflowApi.js';
import { useApiData } from '../hooks/useApiData.js';
import { Atmosphere } from '../components/public/Atmosphere.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { Reveal } from '../components/public/Reveal.jsx';
import { DentalVector } from '../components/public/DentalVector.jsx';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';

export default function WorkflowDetail() {
  const { key } = useParams();
  const fallback = FB_WORKFLOWS.find((x) => x.key === key) || null;
  const { data: w, loading } = useApiData(() => getWorkflow(key), fallback, [key]);

  // Still loading and no static match yet — render nothing to avoid a flash.
  if (!w && loading) return null;
  if (!w) return <Navigate to="/workflows" replace />;

  const DOCUMENT_FAMILIES = w.documentFamilies?.length ? w.documentFamilies : FB_DOCUMENT_FAMILIES;
  const Icon = Icons[w.icon] || Icons.Workflow;

  return (
    <div>
      {/* hero */}
      <section className="public-banner-opaque relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${w.accent}, #1E1B4B)` }}>
        <img
          src="/images/dental-inspection.webp"
          alt="Dental inspection team reviewing a modern clinic"
          className="absolute inset-y-0 right-0 h-full w-full object-cover opacity-25 hero-ken-burns lg:w-[58%] lg:opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/80 to-navy/20" />
        <div className="absolute inset-0 dot-grid opacity-25" />
        <Atmosphere variant="dark" />
        <div className="pointer-events-none absolute -top-10 right-1/4 h-80 w-80 rounded-full bg-white/10 blur-xl float-slower" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-56 w-56 rounded-full bg-white/5 blur-xl float-slow" />
        <div className="relative mx-auto max-w-6xl px-6 py-14">
          <Link to="/workflows" className="inline-flex items-center gap-1.5 text-white/80 hover:text-white text-sm mb-6 transition">
            <ArrowLeft className="w-4 h-4" /> All workflows
          </Link>
          <div className="flex items-start gap-4">
            <DentalVector variant="inspection" accent={w.accent} className="h-20 w-20 flex-shrink-0" />
            <div>
              <p className="text-xs uppercase tracking-widest text-white/70 mb-1">Inspection type {String(w.n).padStart(2, '0')} · purpose: {w.purpose}</p>
              <h1 className="font-display text-3xl md:text-4xl leading-tight">{w.name}</h1>
              <p className="mt-3 text-white/85 max-w-2xl">{w.summary}</p>
              {/* decorative line */}
              <div className="mt-4 flex items-center gap-2">
                <span className="h-1 w-16 rounded-full bg-white/30" />
                <span className="h-1 w-4 rounded-full bg-white/20" />
                <span className="h-1 w-1.5 rounded-full bg-white/15" />
              </div>
            </div>
          </div>
          <div className="mt-6">
            <Link to={`/inspection?process=${w.key}`} className="btn-sheen btn-sheen-animated bg-white px-5 py-2.5 text-navy shadow-glass">
              <ScanEye className="h-4 w-4" /> Launch DantaDrishti for this inspection <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-12" />
        <div className="pointer-events-none absolute top-20 right-10 h-72 w-72 rounded-full bg-clinic/8 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-10 left-1/4 h-56 w-56 rounded-full bg-azure/6 blur-xl float-slower" />

        <div className="relative max-w-6xl mx-auto px-6 py-12 grid lg:grid-cols-[1fr_320px] gap-10">
          {/* stages */}
          <div>
            <h2 className="font-display text-2xl text-navy mb-1">Workflow stages</h2>
            <div className="flex items-center gap-1.5 mb-6">
              <span className="h-0.5 w-8 rounded-full" style={{ background: `linear-gradient(90deg, ${w.accent}, ${w.accent}66)` }} />
              <span className="h-0.5 w-2 rounded-full" style={{ background: `${w.accent}40` }} />
            </div>
            <div className="relative pl-8">
              {/* animated flow line */}
              <div className="absolute left-3 top-1 bottom-1 w-0.5 rounded-full overflow-hidden">
                <div className="h-full w-full" style={{ background: `${w.accent}40` }} />
                <div className="timeline-flow-line absolute inset-0" style={{ background: 'transparent' }} />
              </div>
              <Stagger className="space-y-6" stagger={0.07}>
                {w.stages.map((s, i) => {
                  const isInspection = /DantaDrishti/.test(s.label);
                  return (
                    <StaggerItem key={i} className="relative">
                      <span className="step-badge-pulse absolute -left-[1.45rem] top-0.5 w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-md"
                        style={{ background: `linear-gradient(135deg, ${w.accent}, ${w.accent}cc)`, '--step-color': `${w.accent}66` }}>{i + 1}</span>
                      <div className={`glow-card p-4 ${isInspection ? 'ring-1 ring-coral/30' : ''}`}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-navy">{s.label}</h3>
                          {isInspection && <span className="text-[10px] font-bold uppercase tracking-wider text-coral bg-coral/10 px-1.5 py-0.5 rounded inline-flex items-center gap-1"><ScanEye className="w-3 h-3" /> AI</span>}
                        </div>
                        <p className="text-sm text-slate-600 mt-1 leading-relaxed">{s.desc}</p>
                        {isInspection && (
                          <Link to={`/inspection?process=${w.key}`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-coral hover:text-coral-dark transition">
                            Run this inspection <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </StaggerItem>
                  );
                })}
              </Stagger>
            </div>

            {/* what it checks */}
            <h2 className="font-display text-2xl text-navy mt-10 mb-1">What this inspection checks</h2>
            <div className="flex items-center gap-1.5 mb-4">
              <span className="h-0.5 w-8 rounded-full" style={{ background: `linear-gradient(90deg, ${w.accent}, ${w.accent}66)` }} />
              <span className="h-0.5 w-2 rounded-full" style={{ background: `${w.accent}40` }} />
            </div>
            <Stagger className="grid sm:grid-cols-2 gap-2.5" stagger={0.04}>
              {w.checks.map((c) => (
                <StaggerItem key={c} className="glass-tile flex items-start gap-2 p-3 transition hover:-translate-y-0.5 hover:shadow-glass">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: w.accent }} />
                  <span className="text-sm text-slate-700">{c}</span>
                </StaggerItem>
              ))}
            </Stagger>

            {/* documents */}
            <h2 className="font-display text-2xl text-navy mt-10 mb-1">Key documents verified</h2>
            <div className="flex items-center gap-1.5 mb-4">
              <span className="h-0.5 w-8 rounded-full" style={{ background: `linear-gradient(90deg, ${w.accent}, ${w.accent}66)` }} />
              <span className="h-0.5 w-2 rounded-full" style={{ background: `${w.accent}40` }} />
            </div>
            <div className="flex flex-wrap gap-2">
              {DOCUMENT_FAMILIES.map((f) => (
                <span key={f.family} className="text-xs px-3 py-1.5 rounded-full bg-gradient-to-r from-clinic-50 to-clinic-50/60 text-clinic-700 border border-clinic-100/50 transition hover:border-clinic-200 hover:-translate-y-0.5">
                  {f.family}
                </span>
              ))}
            </div>
            <Link to="/documents" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-clinic-700 hover:text-clinic-600 transition">
              <FileText className="w-4 h-4" /> Full document vault <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* facts sidebar */}
          <aside className="space-y-4">
            <div className="glass-card space-y-4 p-5">
              <Fact icon={Scale} label="Legal basis" value={w.clause} mono accent={w.accent} />
              <Fact icon={Banknote} label="Fee" value={w.fee} accent={w.accent} />
              <Fact icon={Clock} label="Timing / SLA" value={w.sla} accent={w.accent} />
              <Fact icon={Armchair} label="Dental chairs" value={w.chairs} accent={w.accent} />
            </div>
            <div className="relative overflow-hidden rounded-3xl p-5 text-white shadow-glass-lg" style={{ background: `linear-gradient(135deg, ${w.accent}, #1E1B4B)` }}>
              <div className="absolute inset-0 dot-grid opacity-20" />
              <FloatingSparkles count={4} dotCount={2} />
              <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
              <div className="relative">
                <div className="h-12 w-12 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center mb-3">
                  <ScanEye className="w-6 h-6 text-white/90" />
                </div>
                <h3 className="font-display text-lg mb-1">Conduct this inspection</h3>
                <p className="text-sm text-white/80 mb-4 leading-relaxed">Run DantaDrishti with this workflow's purpose &amp; equipment thresholds pre-loaded.</p>
                <Link to={`/inspection?process=${w.key}`} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-navy font-semibold text-sm hover:bg-slate-100 transition hover:-translate-y-0.5">
                  Launch DantaDrishti <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function Fact({ icon: Icon, label, value, mono, accent }) {
  return (
    <div className="group flex items-start gap-3">
      <DentalVector variant="documents" accent={accent} className="h-12 w-12 flex-shrink-0 transition-transform group-hover:scale-105" />
      <div>
        <p className="text-[11px] uppercase tracking-wider text-slate-400">{label}</p>
        <p className={`text-sm text-navy ${mono ? 'font-mono' : 'font-medium'}`}>{value}</p>
      </div>
    </div>
  );
}
