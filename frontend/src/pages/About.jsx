import { Link } from 'react-router-dom';
import { ScanEye, Cpu, Eye, ShieldCheck, ArrowRight, Workflow } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Atmosphere } from '../components/public/Atmosphere.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { EQUIPMENT_CHECKLIST } from '../lib/data.js';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';

const STEPS = [
  { icon: Eye, t: '1 · Capture', s: 'A live video walkthrough is streamed in the browser via the device camera (or a drone/phone feed).', accent: '#4F46E5' },
  { icon: Cpu, t: '2 · Detect', s: 'A COCO-SSD object-detection model runs fully in-browser (TensorFlow.js) on each frame — no video leaves the device.', accent: '#3B82F6' },
  { icon: Workflow, t: '3 · Map', s: 'Detected objects are mapped to DCI Annexure-II requirements: chairs → dental chairs, beds → hospital beds, persons → faculty, and so on.', accent: '#FB7185' },
  { icon: ShieldCheck, t: '4 · Score & sign', s: 'Counts are compared to statutory minimums, a compliance score is computed and a tamper-evident inspection report is generated.', accent: '#FCD34D' },
];

export default function About() {
  return (
    <div>
      <PageHero eyebrow="About" title="How DantaDrishti inspects, online"
        imageSrc="/images/dentist-consultation.webp"
        imageAlt="Dentist consulting with a patient in a modern dental clinic"
        description="DantaDrishti replaces the manual on-site equipment count with a transparent, AI-assisted video inspection that anyone can audit." />

      {/* steps section */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-14">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-20" />
        <div className="pointer-events-none absolute top-10 right-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-56 w-56 rounded-full bg-azure/10 blur-xl float-slower" />

        <div className="relative max-w-5xl mx-auto px-6">
          <Stagger className="grid sm:grid-cols-2 gap-5 mb-14" stagger={0.1}>
            {STEPS.map((x, i) => (
              <StaggerItem key={x.t} className="group glow-card overflow-hidden p-6">
                <div className="h-1 w-full rounded-full mb-4" style={{ background: `linear-gradient(90deg, ${x.accent}, ${x.accent}66)` }} />
                <div className="flex items-start gap-4">
                  <div className="step-badge step-badge-pulse h-12 w-12 flex-shrink-0" style={{ background: `linear-gradient(135deg, ${x.accent}, ${x.accent}cc)`, '--step-color': `${x.accent}66` }}>
                    <span className="text-white font-display text-lg font-bold">{i + 1}</span>
                  </div>
                  <div>
                    <h3 className="mb-1.5 font-display text-lg text-navy">{x.t}</h3>
                    <p className="text-sm leading-relaxed text-slate-600">{x.s}</p>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          {/* divider */}
          <div className="section-divider mb-10">
            <span className="divider-dot" />
          </div>

          <h2 className="font-display text-2xl text-navy mb-1">What it detects &amp; the rule it checks</h2>
          <p className="text-sm text-slate-500 mb-4">Each detected object is mapped to a DCI Annexure-II clause with a statutory minimum.</p>
          <div className="glass-table mb-10">
            <table>
              <thead>
                <tr><th>Equipment</th><th>DCI clause</th><th>Minimum</th></tr>
              </thead>
              <tbody>
                {EQUIPMENT_CHECKLIST.map((e) => (
                  <tr key={e.key}>
                    <td>{e.label}</td>
                    <td className="font-mono text-xs text-clinic-700">{e.clause}</td>
                    <td>{e.min > 1 ? `${e.min}+` : 'Present'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-clinic-800 p-8 md:p-10 text-center text-white shadow-glass-lg">
            <div className="absolute inset-0 dot-grid opacity-25" />
            <FloatingSparkles count={6} dotCount={3} />
            <div className="pointer-events-none absolute -top-10 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-clinic/20 blur-xl" />
            <div className="pointer-events-none absolute bottom-0 right-1/4 h-32 w-32 rounded-full bg-gold/15 blur-xl" />
            <div className="relative">
              <div className="mb-4 flex justify-center">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-gold/20 to-gold/10 flex items-center justify-center border border-gold/20">
                  <ScanEye className="h-8 w-8 text-gold" />
                </div>
              </div>
              <h3 className="mb-2 font-display text-2xl md:text-3xl">Ready to see it in action?</h3>
              <p className="mx-auto mb-6 max-w-xl text-sm text-white/80 leading-relaxed">
                The live module loads the model in your browser and uses your webcam. No video is uploaded — detection runs entirely on-device.
              </p>
              <Link to="/inspection" className="btn-sheen btn-sheen-animated bg-gold px-6 py-3 text-navy">
                Launch DantaDrishti <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
