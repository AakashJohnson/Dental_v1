import { Link, useParams } from 'react-router-dom';
import {
  AlertOctagon, AlertTriangle, ArrowLeft, Armchair, Award, BadgeCheck, Banknote, BedDouble,
  Building2, CheckCircle2, FileCheck2, GraduationCap, History, Landmark, MapPin, Route,
  ScanEye, SearchX, ShieldCheck, Users, XCircle,
} from 'lucide-react';
import { PageHero } from '../components/public/PageHero.jsx';
import { Reveal, Stagger, StaggerItem } from '../components/public/Reveal.jsx';
import { COLLEGES } from '../lib/data.js';
import {
  DECISION_OUTCOMES, GEO_RULE, buildCollegeTimeline, evaluateGeoCompliance, getCollegeHistory,
} from '../lib/regulatory.js';

// ── helpers ─────────────────────────────────────────────────────────

/** "2026-05-21" → "21 May 2026"; passes through 'Permanent', '—', null… */
function fmtDate(iso) {
  if (!iso) return '—';
  if (!/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return iso;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const CERT_PILL = {
  valid: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
  expiring: 'bg-amber-50 text-amber-700 border border-amber-200/70',
  expired: 'bg-red-50 text-red-700 border border-red-200/70',
  invalid: 'bg-red-50 text-red-700 border border-red-200/70',
};
const GUARANTEE_PILL = {
  active: 'bg-sky-50 text-sky-700 border border-sky-200/70',
  released: 'bg-slate-100 text-slate-600 border border-slate-200/70',
  pending: 'bg-amber-50 text-amber-700 border border-amber-200/70',
};
const SEVERITY_PILL = {
  critical: 'bg-red-50 text-red-700 border border-red-200/70',
  major: 'bg-amber-50 text-amber-700 border border-amber-200/70',
  minor: 'bg-slate-100 text-slate-600 border border-slate-200/70',
};
const DEFICIENCY_STATUS_PILL = {
  open: 'bg-red-50 text-red-600',
  cured: 'bg-emerald-50 text-emerald-700',
  'compliance-submitted': 'bg-sky-50 text-sky-700',
};
const ATTACHMENT_MODE = {
  'medical-college': 'Attached medical college',
  'own-hospital': 'Own campus hospital',
  'govt-tieup': 'Govt hospital tie-up',
};

function scoreClass(score) {
  if (score >= 85) return 'text-emerald-600';
  if (score >= 70) return 'text-amber-600';
  return 'text-red-600';
}

function GradeBadge({ grade }) {
  const color = { A: '#10B981', B: '#F59E0B', C: '#F97316', D: '#64748B' }[grade] || '#64748B';
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold text-white shadow-md"
      style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}>
      {grade}
    </span>
  );
}

function DecisionBadge({ outcome }) {
  const meta = DECISION_OUTCOMES[outcome];
  if (!meta) return null;
  return (
    <span className="pill font-semibold" style={{ background: `${meta.color}14`, color: meta.color, boxShadow: `inset 0 0 0 1px ${meta.color}33` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />
      {meta.label}
    </span>
  );
}

function SectionHeading({ icon: Icon, title, sub }) {
  return (
    <Reveal className="mb-6">
      <div className="flex items-start gap-3">
        <span className="icon-tile h-10 w-10 flex-shrink-0 bg-gradient-to-br from-clinic to-azure text-white">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="font-display text-2xl text-navy leading-tight">{title}</h2>
          {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
        </div>
      </div>
    </Reveal>
  );
}

// ── page ────────────────────────────────────────────────────────────

export default function CollegeProfile() {
  const { id } = useParams();
  const college = COLLEGES.find((c) => c.id === id);

  if (!college) {
    return (
      <div>
        <PageHero eyebrow="College 360°" title="College not found"
          description="We couldn't match that identifier to any dental college in the registry." />
        <section className="relative overflow-hidden surface-mesh py-16">
          <div className="absolute inset-0 grid-light pointer-events-none" />
          <div className="relative max-w-7xl mx-auto px-6">
            <div className="glass-card flex flex-col items-center justify-center py-16 px-8 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
                <SearchX className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="font-display text-xl text-navy mb-2">No college with id “{id}”</h3>
              <p className="mb-6 max-w-md text-sm text-slate-500">The link may be stale, or the college may have been removed from the public registry.</p>
              <Link to="/colleges" className="btn-primary">
                <ArrowLeft className="h-4 w-4" /> Back to the directory
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const history = getCollegeHistory(id);
  const heroChips = [
    { icon: GraduationCap, label: 'Intake', value: college.intake },
    { icon: Armchair, label: 'Dental Chairs', value: college.chairs },
    { icon: BedDouble, label: 'Hospital Beds', value: college.beds },
    { icon: Award, label: 'Grade', value: college.grade },
  ];

  const hero = (
    <PageHero eyebrow="College 360°" title={college.name}
      imageSrc="/images/dental-hospital.webp"
      imageAlt={`${college.name} campus and teaching hospital`}
      description={`${college.city}, ${college.state} · est. ${college.established} · ${college.status}`}>
      <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
        {heroChips.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 shadow-glass backdrop-blur">
            <s.icon className="mb-1.5 h-4 w-4 text-gold" />
            <p className="font-display text-2xl leading-none text-white">{s.value}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-white/60">{s.label}</p>
          </div>
        ))}
      </div>
    </PageHero>
  );

  // Defensive: dc-001..dc-010 all have history, but guard anyway.
  if (!history) {
    return (
      <div>
        {hero}
        <section className="relative overflow-hidden surface-mesh py-16">
          <div className="absolute inset-0 grid-light pointer-events-none" />
          <div className="relative max-w-7xl mx-auto px-6">
            <div className="glass-card flex flex-col items-center gap-4 p-8 text-center sm:flex-row sm:text-left">
              <span className="icon-tile h-14 w-14 flex-shrink-0 bg-gradient-to-br from-clinic to-azure text-white">
                <Building2 className="h-7 w-7" />
              </span>
              <div className="flex-1">
                <h3 className="font-display text-xl text-navy">Regulatory history not yet digitised</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {college.name} is on the registry ({college.programs.join(' · ')}, {college.status.toLowerCase()}), but its application,
                  certificate and inspection records have not been migrated to the College 360° ledger yet.
                </p>
              </div>
              <Link to="/colleges" className="btn-primary flex-shrink-0">
                <ArrowLeft className="h-4 w-4" /> All colleges
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const applications = [...history.applications].reverse(); // most recent first
  const timeline = buildCollegeTimeline(history);
  const geo = evaluateGeoCompliance(history.attachment);
  const attachment = history.attachment;
  const committees = history.committees;

  const withdrawal = history.applications.find((a) => a.decision?.outcome === 'WITHDRAWAL_INITIATED');
  const capped = history.applications.find((a) => a.decision?.outcome === 'NOT_CONSIDERED_THIS_STAGE');
  const badCerts = history.certificates.filter((c) => c.status === 'expired' || c.status === 'invalid');

  const committeeChips = [
    { label: 'Anti-ragging committee', ok: !!committees.antiRagging },
    { label: committees.ethics ? `Ethics committee · ${committees.ethics}` : 'Ethics committee', ok: !!committees.ethics },
    { label: 'POSH committee', ok: !!committees.posh },
    { label: 'Tobacco Cessation Centre', ok: !!committees.tcc },
  ];

  return (
    <div>
      {hero}

      <section className="section-glow-border edge-glow-top relative overflow-hidden surface-mesh">
        <div className="absolute inset-0 grid-light pointer-events-none" />
        <div className="absolute inset-0 tooth-bg opacity-10" />
        <div className="pointer-events-none absolute top-24 right-10 h-72 w-72 rounded-full bg-clinic/8 blur-xl float-slow" />
        <div className="pointer-events-none absolute bottom-20 left-1/4 h-56 w-56 rounded-full bg-azure/8 blur-xl float-slower" />

        <div className="relative max-w-7xl mx-auto px-6 py-12 space-y-14">

          {/* back link + grade context */}
          <Reveal className="-mb-8 flex items-center justify-between">
            <Link to="/colleges" className="inline-flex items-center gap-1.5 text-sm font-semibold text-clinic-700 transition hover:text-clinic-600">
              <ArrowLeft className="h-4 w-4" /> All colleges
            </Link>
            <span className="inline-flex items-center gap-2 text-sm text-slate-500">
              DCI grade <GradeBadge grade={college.grade} />
            </span>
          </Reveal>

          {/* ── 2 · alert ribbons ──────────────────────────────────── */}
          {(withdrawal || capped || badCerts.length > 0) && (
            <Stagger className="space-y-3" stagger={0.08}>
              {withdrawal && (
                <StaggerItem className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 shadow-lift backdrop-blur">
                  <AlertOctagon className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
                  <div>
                    <p className="text-sm font-bold text-red-700">Withdrawal of recognition initiated · {fmtDate(withdrawal.decision.date)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-red-700/90">“{withdrawal.decision.notes}”</p>
                  </div>
                </StaggerItem>
              )}
              {capped && (
                <StaggerItem className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50/90 p-4 shadow-lift backdrop-blur">
                  <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-orange-600" />
                  <div>
                    <p className="text-sm font-bold text-orange-700">Intake capped — request not considered at this stage · {fmtDate(capped.decision.date)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-orange-700/90">“{capped.decision.notes}”</p>
                  </div>
                </StaggerItem>
              )}
              {badCerts.length > 0 && (
                <StaggerItem className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 shadow-lift backdrop-blur">
                  <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
                  <div>
                    <p className="text-sm font-bold text-amber-700">Certificates need attention</p>
                    <p className="mt-1 text-sm leading-relaxed text-amber-700/90">
                      {badCerts.map((c) => `${c.label} (${c.status})`).join(' · ')}
                    </p>
                  </div>
                </StaggerItem>
              )}
            </Stagger>
          )}

          {/* ── 3 · geo-compliance — Reg 6(2)(h) ───────────────────── */}
          <div>
            <SectionHeading icon={Route} title="Geo-compliance" sub="Medical-college attachment under Reg 6(2)(h) · 4th & 11th Amendments" />
            <Reveal>
              <div className={`glass-card overflow-hidden border-l-4 ${geo.ok ? 'border-l-emerald-400' : 'border-l-red-400'}`}>
                <div className="grid gap-6 p-6 lg:grid-cols-[1fr_320px]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pill bg-clinic-50 text-clinic-700">
                        <Landmark className="h-3 w-3" /> {ATTACHMENT_MODE[attachment?.mode] || 'No attachment on record'}
                      </span>
                      {attachment?.verified && (
                        <span className="pill bg-slate-100 text-slate-600"><MapPin className="h-3 w-3" /> {attachment.verified}</span>
                      )}
                    </div>
                    <h3 className="mt-3 font-display text-xl text-navy">{attachment?.name || '—'}</h3>
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="glass-tile p-3">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">Road distance</p>
                        <p className="font-display text-lg text-navy">{attachment ? `${attachment.distanceKm} km` : '—'}</p>
                      </div>
                      <div className="glass-tile p-3">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">MOU valid till</p>
                        <p className="font-display text-lg text-navy">{fmtDate(attachment?.mouValidTill)}</p>
                      </div>
                      <div className="glass-tile p-3">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">Rule applied</p>
                        <p className="font-display text-lg text-navy">{geo.rule}</p>
                      </div>
                    </div>
                    <p className="mt-4 text-xs leading-relaxed text-slate-400">{GEO_RULE.text}</p>
                  </div>
                  <div className={`flex flex-col justify-center rounded-2xl border p-5 ${geo.ok ? 'border-emerald-200 bg-emerald-50/70' : 'border-red-200 bg-red-50/70'}`}>
                    <div className="flex items-center gap-2">
                      {geo.ok
                        ? <BadgeCheck className="h-6 w-6 text-emerald-600" />
                        : <XCircle className="h-6 w-6 text-red-600" />}
                      <p className={`font-display text-lg ${geo.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                        {geo.ok ? 'Geo-compliant' : 'Non-compliant'}
                      </p>
                    </div>
                    <p className={`mt-2 text-sm leading-relaxed ${geo.ok ? 'text-emerald-700/90' : 'text-red-700/90'}`}>{geo.reason}</p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* ── 4 · certificate registry ───────────────────────────── */}
          <div>
            <SectionHeading icon={FileCheck2} title="Certificate registry" sub="Statutory certificates validated by Document Detective OCR" />
            <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.06}>
              {history.certificates.map((cert) => (
                <StaggerItem key={cert.key} className="glass-card-hover flex flex-col p-5">
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <span className="icon-tile h-9 w-9 flex-shrink-0 bg-clinic-50 text-clinic-600"><FileCheck2 className="h-4 w-4" /></span>
                    <span className={`pill capitalize ${CERT_PILL[cert.status] || CERT_PILL.invalid}`}>{cert.status}</span>
                  </div>
                  <h3 className="text-sm font-semibold leading-snug text-navy">{cert.label}</h3>
                  <p className="mt-2 font-mono text-xs text-slate-500">{cert.ref}</p>
                  <p className="mt-auto pt-3 text-xs text-slate-500">
                    Valid till <span className="font-semibold text-navy">{fmtDate(cert.validTill)}</span>
                  </p>
                </StaggerItem>
              ))}
            </Stagger>
          </div>

          {/* ── 5 · bank guarantees ────────────────────────────────── */}
          {history.guarantees.length > 0 && (
            <div>
              <SectionHeading icon={Banknote} title="Performance bank guarantees" sub="Reg 10 / 17 / 23 — scheduled commercial banks only" />
              <Reveal>
                <div className="glass-card overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="px-5 py-3.5 font-semibold">Purpose</th>
                        <th className="px-5 py-3.5 font-semibold">Amount</th>
                        <th className="px-5 py-3.5 font-semibold">Bank</th>
                        <th className="px-5 py-3.5 font-semibold">Furnished</th>
                        <th className="px-5 py-3.5 font-semibold">Valid till</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.guarantees.map((g, i) => (
                        <tr key={i} className="border-b border-slate-50 last:border-0 transition hover:bg-clinic-50/40">
                          <td className="px-5 py-3.5 font-medium text-navy">{g.purpose}</td>
                          <td className="px-5 py-3.5 font-display text-navy">{g.amount}</td>
                          <td className="px-5 py-3.5 text-slate-600">{g.bank}</td>
                          <td className="px-5 py-3.5 text-slate-600">{fmtDate(g.furnished)}</td>
                          <td className="px-5 py-3.5 text-slate-600">{fmtDate(g.validTill)}</td>
                          <td className="px-5 py-3.5"><span className={`pill capitalize ${GUARANTEE_PILL[g.status] || GUARANTEE_PILL.pending}`}>{g.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
            </div>
          )}

          {/* ── 6 · statutory committees ───────────────────────────── */}
          <div>
            <SectionHeading icon={Users} title="Statutory committees" sub="Boards that must be constituted and displayed on campus" />
            <Stagger className="flex flex-wrap gap-2.5" stagger={0.05}>
              {committeeChips.map((c) => (
                <StaggerItem key={c.label}
                  className={`pill px-3 py-1.5 ${c.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70' : 'bg-red-50 text-red-700 border border-red-200/70'}`}>
                  {c.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />} {c.label}
                </StaggerItem>
              ))}
              {committees.raggingCases > 0 && (
                <StaggerItem className="pill border border-red-200/70 bg-red-50 px-3 py-1.5 font-bold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> ⚠ {committees.raggingCases} ragging case{committees.raggingCases > 1 ? 's' : ''}
                </StaggerItem>
              )}
            </Stagger>
          </div>

          {/* ── 7 · application history ────────────────────────────── */}
          <div>
            <SectionHeading icon={History} title="Application history"
              sub="Every application ever filed — fees, decisions, intake changes and deficiency memos" />
            <Stagger className="space-y-6" stagger={0.08}>
              {applications.map((app) => (
                <StaggerItem key={app.id} className="glass-card overflow-hidden">
                  <div className="border-b border-slate-100/80 bg-gradient-to-r from-clinic-50/50 to-transparent p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] text-slate-400">{app.id}</p>
                        <h3 className="font-display text-lg text-navy">{app.label}</h3>
                      </div>
                      <DecisionBadge outcome={app.decision?.outcome} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="pill bg-white/80 text-slate-600 border border-slate-200/70">AY {app.year}</span>
                      <span className="pill bg-white/80 text-slate-600 border border-slate-200/70">{app.form !== '—' ? app.form : 'No form'}</span>
                      <span className="pill bg-white/80 text-slate-600 border border-slate-200/70">Fee {app.fee}</span>
                      <span className="pill bg-clinic-50 text-clinic-700">{app.status}</span>
                      {app.currentIntake != null && app.proposedIntake != null && app.currentIntake !== app.proposedIntake && (
                        <span className="pill bg-gold/10 text-gold-dark font-bold">
                          <GraduationCap className="h-3 w-3" /> Intake {app.currentIntake} → {app.proposedIntake}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-6 p-5 lg:grid-cols-[1fr_360px]">
                    <div>
                      {app.decision?.notes && (
                        <p className="text-sm leading-relaxed text-slate-600">
                          <span className="font-semibold text-navy">
                            {app.decision.body ? `${app.decision.body}` : 'Decision'}
                            {app.decision.date ? ` · ${fmtDate(app.decision.date)}` : ''} —{' '}
                          </span>
                          {app.decision.notes}
                        </p>
                      )}

                      {app.deficiencies.length > 0 ? (
                        <div className="mt-4 space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Deficiencies ({app.deficiencies.length})</p>
                          {app.deficiencies.map((d, i) => (
                            <div key={i} className="glass-tile flex flex-wrap items-start gap-x-3 gap-y-1.5 p-3">
                              <span className={`pill capitalize ${SEVERITY_PILL[d.severity] || SEVERITY_PILL.minor}`}>{d.severity}</span>
                              <div className="min-w-[200px] flex-1">
                                <p className="text-sm font-semibold text-navy">{d.section} <span className="font-mono text-[10px] font-normal text-slate-400">· {d.clause}</span></p>
                                <p className="text-xs text-slate-500">Found: {d.found} · Required: {d.required}</p>
                              </div>
                              <span className={`pill capitalize ${DEFICIENCY_STATUS_PILL[d.status] || DEFICIENCY_STATUS_PILL.open}`}>{d.status.replace(/-/g, ' ')}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" /> No deficiencies recorded
                        </p>
                      )}
                    </div>

                    {/* per-application milestones */}
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Milestones</p>
                      <ul className="space-y-2.5">
                        {app.timeline.map((t, i) => (
                          <li key={i} className="flex gap-2.5 text-xs">
                            <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-clinic" />
                            <div>
                              <p className="font-semibold text-navy">{fmtDate(t.date)} — <span className="font-normal text-slate-600">{t.event}</span></p>
                              <p className="text-[11px] text-slate-400">{t.actor}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </div>

          {/* ── 8 · unified timeline ───────────────────────────────── */}
          <div>
            <SectionHeading icon={ShieldCheck} title="Unified regulatory timeline"
              sub="Applications, decisions and inspections merged into a single dated ledger" />
            <Reveal>
              <div className="glass-card p-6">
                <div className="relative pl-8">
                  <div className="absolute left-[9px] top-1 bottom-1 w-0.5 rounded-full bg-gradient-to-b from-clinic/40 via-azure/30 to-transparent" />
                  <Stagger className="space-y-5" stagger={0.04}>
                    {timeline.map((t, i) => {
                      const dot = t.kind === 'decision'
                        ? (DECISION_OUTCOMES[t.outcome]?.color || '#4F46E5')
                        : t.kind === 'inspection' ? '#FB7185' : '#4F46E5';
                      return (
                        <StaggerItem key={`${t.date}-${i}`} className="relative">
                          <span className="absolute -left-8 top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-md"
                            style={{ background: dot }}>
                            {t.kind === 'inspection' && <ScanEye className="h-2.5 w-2.5 text-white" />}
                          </span>
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <p className="w-28 flex-shrink-0 text-xs font-bold text-slate-400">{fmtDate(t.date)}</p>
                            <div className="min-w-[220px] flex-1">
                              <p className="text-sm font-semibold text-navy">{t.event}</p>
                              <p className="text-xs text-slate-500">
                                {t.actor}
                                {t.kind !== 'inspection' && t.label ? ` · ${t.label}` : ''}
                              </p>
                            </div>
                            {t.kind === 'inspection' && (
                              <span className="flex flex-shrink-0 gap-1.5">
                                <span className={`pill bg-white border border-slate-200/70 font-bold ${scoreClass(t.score)}`}>{t.score}/100</span>
                                <span className={`pill ${t.anomalies > 0 ? 'bg-rose-50 text-rose-600 border border-rose-200/70' : 'bg-emerald-50 text-emerald-600 border border-emerald-200/70'}`}>
                                  {t.anomalies} anomal{t.anomalies === 1 ? 'y' : 'ies'}
                                </span>
                              </span>
                            )}
                          </div>
                        </StaggerItem>
                      );
                    })}
                  </Stagger>
                </div>
              </div>
            </Reveal>
          </div>

          {/* ── 9 · inspection record ──────────────────────────────── */}
          <div>
            <SectionHeading icon={ScanEye} title="Inspection record" sub="Every assessment ever conducted — legacy physical visits and DantaDrishti AI walkthroughs" />
            <Reveal>
              <div className="glass-card overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-3.5 font-semibold">Date</th>
                      <th className="px-5 py-3.5 font-semibold">Type</th>
                      <th className="px-5 py-3.5 font-semibold">Mode</th>
                      <th className="px-5 py-3.5 font-semibold">Assessors</th>
                      <th className="px-5 py-3.5 font-semibold">Score</th>
                      <th className="px-5 py-3.5 font-semibold">Verdict</th>
                      <th className="px-5 py-3.5 font-semibold">Anomalies</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.inspections.map((ins) => (
                      <tr key={ins.id} className="border-b border-slate-50 last:border-0 transition hover:bg-clinic-50/40">
                        <td className="whitespace-nowrap px-5 py-3.5 font-medium text-navy">{fmtDate(ins.date)}</td>
                        <td className="px-5 py-3.5 text-slate-600">{ins.type}</td>
                        <td className="px-5 py-3.5 text-slate-600">{ins.mode}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">{ins.assessors.join(' · ')}</td>
                        <td className={`px-5 py-3.5 font-display text-base ${scoreClass(ins.score)}`}>{ins.score}<span className="text-xs text-slate-400">/100</span></td>
                        <td className="px-5 py-3.5">
                          <span className={`pill ${ins.verdict === 'Recommended'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                            : ins.verdict === 'Conditional'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                              : 'bg-red-50 text-red-700 border border-red-200/70'}`}>
                            {ins.verdict}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`font-bold ${ins.anomalies > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{ins.anomalies}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>

        </div>
      </section>
    </div>
  );
}
