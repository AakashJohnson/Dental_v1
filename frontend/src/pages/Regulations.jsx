import { Link } from 'react-router-dom';
import { ArrowRight, Workflow } from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { Reveal } from '../components/public/Reveal.jsx';
import { ELIGIBILITY } from '../lib/data.js';
import { DentalVector } from '../components/public/DentalVector.jsx';
import { FloatingSparkles } from '../components/public/FloatingSparkles.jsx';

const REG_SECTIONS = [
  { n: '5', title: 'Application for establishment', body: 'Any eligible person may establish a dental college after prior permission of the Central Government by submitting a scheme in Form I.', accent: '#4F46E5' },
  { n: '6', title: 'Eligibility & qualifying criteria', body: 'Defines who may apply and the land (≥5 acres), built-up area, hostel, essentiality, affiliation, medical-college attachment (≤10 km, relaxable to 30 km), ≥10 dental chairs and phased-expansion conditions.', accent: '#3B82F6' },
  { n: '7', title: 'Submission & application fee', body: 'Form I is submitted to the Secretary (Health), MoHFW between 1 Aug – 30 Sep with a non-refundable fee of ₹3.00 lakh (DD in favour of DCI), covering registration, scrutiny and three inspections.', accent: '#FB7185' },
  { n: '8', title: 'Evaluation of the scheme', body: 'DCI evaluates desirability, prima-facie feasibility and applicant capability; may seek clarifications and carry out physical inspection (now via DantaDrishti AI video inspection).', accent: '#FCD34D' },
  { n: '9', title: 'Report of the Council', body: 'DCI sends its recommendation in Annexure V with the authenticated inspection report and Executive Committee minutes to the Central Government.', accent: '#4F46E5' },
  { n: '10', title: 'Grant of permission', body: 'Central Government issues a Letter of Intent, then formal Permission on a performance bank guarantee (₹100 lakh for 50, ₹200 lakh for 100 admissions). Valid 1 year, renewable.', accent: '#3B82F6' },
  { n: '11 / 11A', title: 'Renewal & stop of admissions', body: 'Renewal is sought six months before session expiry; the Council may recommend withdrawal of recognition and stoppage of admissions where requirements are not met.', accent: '#FB7185' },
];

const GUARANTEES = [
  { intake: '50 admissions', land: '₹100 lakh', chairs: 'min. 10 chairs' },
  { intake: '100 admissions', land: '₹200 lakh', chairs: 'min. 10 chairs' },
];

export default function Regulations() {
  return (
    <div>
      <PageHero eyebrow="Legal basis" title="DCI Establishment Regulations, 2006"
        imageSrc="/images/dental-education.webp"
        imageAlt="Dental education and clinical training laboratory"
        description="The Dental Council of India (Establishment of New Dental Colleges) Regulations, 2006 and amendments, under §10A of the Dentists Act, 1948." />

      {/* eligibility */}
      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh py-14">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-15" />
        <div className="pointer-events-none absolute top-10 right-1/4 h-72 w-72 rounded-full bg-clinic/10 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-5xl mx-auto px-6">
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <DentalVector variant="education" className="h-16 w-16" />
              <div>
                <h2 className="font-display text-2xl text-navy">Who is eligible (Reg. 6)</h2>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="h-0.5 w-8 rounded-full bg-gradient-to-r from-clinic to-azure" />
                  <span className="h-0.5 w-2 rounded-full bg-clinic-300" />
                </div>
              </div>
            </div>
            <Stagger className="grid sm:grid-cols-2 gap-3" stagger={0.05}>
              {ELIGIBILITY.map((e) => (
                <StaggerItem key={e.clause} className="glow-card flex gap-3 p-4">
                  <span className="h-fit rounded-lg bg-gradient-to-br from-coral/15 to-coral/5 px-2.5 py-1 font-mono text-[11px] font-bold text-coral border border-coral/10">{e.clause}</span>
                  <p className="text-sm text-slate-700">{e.text}</p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>

          {/* divider */}
          <div className="section-divider my-10">
            <span className="divider-dot" />
          </div>

          {/* sections */}
          <div className="flex items-center gap-3 mb-6">
            <DentalVector variant="regulation" className="h-16 w-16" />
            <div>
              <h2 className="font-display text-2xl text-navy">Key regulations</h2>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="h-0.5 w-8 rounded-full bg-gradient-to-r from-clinic to-azure" />
                <span className="h-0.5 w-2 rounded-full bg-clinic-300" />
              </div>
            </div>
          </div>
          <Stagger className="space-y-3 mb-10" stagger={0.05}>
            {REG_SECTIONS.map((r) => (
              <StaggerItem key={r.n} className="group glow-card flex gap-4 p-5 overflow-hidden">
                <div className="public-accent-bar" style={{ background: r.accent }} />
                <span className="icon-tile icon-anim h-11 w-11 flex-shrink-0 font-display text-lg text-white shadow-md" style={{ background: `linear-gradient(135deg, ${r.accent}, ${r.accent}cc)` }}>
                  {r.n}
                </span>
                <div>
                  <h3 className="mb-1 font-semibold text-navy">{r.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{r.body}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>

          {/* divider */}
          <div className="section-divider my-10">
            <span className="divider-dot" />
          </div>

          {/* bank guarantee */}
          <div className="flex items-center gap-3 mb-6">
            <DentalVector variant="documents" className="h-16 w-16" />
            <div>
              <h2 className="font-display text-2xl text-navy">Performance bank guarantee (Reg. 10)</h2>
              <div className="mt-1 flex items-center gap-1.5">
                <span className="h-0.5 w-8 rounded-full bg-gradient-to-r from-clinic to-azure" />
                <span className="h-0.5 w-2 rounded-full bg-clinic-300" />
              </div>
            </div>
          </div>
          <div className="glass-table mb-6">
            <table>
              <thead>
                <tr><th>Intake</th><th>Bank guarantee</th><th>Dental clinic</th></tr>
              </thead>
              <tbody>
                {GUARANTEES.map((g) => (
                  <tr key={g.intake}>
                    <td>{g.intake}</td>
                    <td>{g.land}</td>
                    <td>{g.chairs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400 mb-10">
            Source: Dental Council of India (Establishment of New Dental Colleges) Regulations, 2006, incl. 4th (2012), 9th &amp; 11th (2017) amendments. Summarised for demonstration.
          </p>

          {/* CTA card */}
          <Reveal as="div">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-clinic-800 p-8 md:p-10 text-white shadow-glass-lg">
              <div className="absolute inset-0 dot-grid opacity-25" />
              <FloatingSparkles count={6} dotCount={3} />
              <div className="pointer-events-none absolute -top-10 right-1/4 h-48 w-48 rounded-full bg-gold/15 blur-xl" />
              <div className="pointer-events-none absolute bottom-0 left-1/4 h-32 w-32 rounded-full bg-clinic/20 blur-xl" />
              <div className="relative flex flex-col md:flex-row items-center gap-8">
                <div className="flex-1">
                  <h3 className="mb-2 font-display text-2xl md:text-3xl">Understand the full approval journey</h3>
                  <p className="text-sm text-white/80 leading-relaxed max-w-lg">
                    See how these regulations translate into a four-phase, time-bound pipeline — from Form I submission to the Letter of Permission.
                  </p>
                </div>
                <Link to="/process" className="btn-sheen btn-sheen-animated bg-gold px-6 py-3 text-navy flex-shrink-0">
                  <Workflow className="h-4 w-4" /> View the process <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
