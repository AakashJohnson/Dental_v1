// RoleSpotlight — a persona-specific "mission strip" rendered directly under
// the Overview hero. One glass-card row of 3-4 compact panels whose content is
// derived from the already-loaded user / applications / inspections props.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowRight, Award, Building2, CalendarClock, ChevronDown, ClipboardList,
  Eye, FileText, Gavel, Landmark, MapPin, ScanEye, ShieldAlert, ShieldCheck, Timer, Video,
} from 'lucide-react';
import { DECISION_OUTCOMES, COLLEGE_HISTORY, TIME_SCHEDULE_BDS, evaluateGeoCompliance } from '../../lib/regulatory.js';
import { COLLEGES } from '../../lib/data.js';

const DAY = 86400000;
const daysUntil = (d) => Math.ceil((new Date(d).getTime() - Date.now()) / DAY);
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fmtWindow = (w) => (w?.start ? `${fmtDate(w.start)} – ${fmtDate(w.end)}` : 'TBD');
const TERMINAL = ['Approved', 'Rejected', 'Letter of Permission'];

const CERT_TONE = {
  valid: 'bg-emerald-50 text-emerald-700',
  expiring: 'bg-amber-50 text-amber-700',
  expired: 'bg-red-100 text-red-700',
};

function Strip({ cols = 4, footer, children }) {
  const colCls = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }[cols] || 'lg:grid-cols-4';
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}
      className="glass-card mb-6 overflow-hidden"
    >
      <div className={`grid divide-y divide-slate-100/80 sm:grid-cols-2 lg:divide-y-0 lg:divide-x ${colCls}`}>{children}</div>
      {footer}
    </motion.section>
  );
}

function Panel({ eyebrow, icon: Icon, accent = '#4F46E5', children }) {
  return (
    <div className="min-w-0 px-5 py-4">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {Icon && <Icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: accent }} />}
        {eyebrow}
      </p>
      {children}
    </div>
  );
}

function Big({ value, sub, color = '#1E1B4B' }) {
  return (
    <div>
      <p className="font-display text-2xl leading-none" style={{ color }}>{value}</p>
      {sub && <p className="mt-1.5 truncate text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}

function Row({ left, right, mono = false, tone = 'text-slate-600' }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className={`min-w-0 truncate ${mono ? 'font-mono font-semibold' : ''} ${tone}`}>{left}</span>
      <span className="flex-shrink-0">{right}</span>
    </div>
  );
}

function SlaChip({ sla }) {
  if (!sla?.dueAt) return null;
  const d = daysUntil(sla.dueAt);
  const tone = d < 0 ? 'bg-red-100 text-red-700' : d < 5 ? 'bg-coral/10 text-coral-dark' : d < 10 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600';
  return (
    <span className={`pill ${tone} font-mono text-[10px]`} title={sla.label}>
      <Timer className="h-3 w-3" />{d < 0 ? `D+${Math.abs(d)}` : `D-${d}`}
    </span>
  );
}

function TinyLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-700 transition hover:text-clinic-800">
      {children} <ArrowRight className="h-3 w-3" />
    </Link>
  );
}

const OutcomeDot = ({ outcome }) => (
  <span className="h-2 w-2 flex-shrink-0 rounded-full" title={DECISION_OUTCOMES[outcome]?.label || outcome} style={{ background: DECISION_OUTCOMES[outcome]?.color || '#64748B' }} />
);

export default function RoleSpotlight({ user, applications = [], inspections = [] }) {
  const [showSchedule, setShowSchedule] = useState(false);
  const role = user?.role;
  if (!role) return null;

  if (role === 'college') {
    const college = COLLEGES.find((c) => c.id === user.collegeId);
    const history = COLLEGE_HISTORY[user.collegeId];
    const geo = evaluateGeoCompliance(history?.attachment);
    const capApp = applications.find((a) => a.intakeCap);
    const active = applications.find((a) => !TERMINAL.includes(a.status));
    const walk = inspections.find((i) => ['AwaitingWalkthrough', 'Scheduled'].includes(i.status));
    return (
      <Strip>
        <Panel eyebrow="My college" icon={Building2}>
          <p className="truncate text-sm font-semibold text-navy" title={college?.name}>{college?.name || 'College profile'}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="pill pill-clinic">{college?.status || '—'}</span>
            <span className="pill bg-slate-100 text-slate-600">{college?.intake ?? 0} seats</span>
            {capApp && <span className="pill pill-coral">Intake capped · {capApp.intakeCap}</span>}
          </div>
          <span className={`mt-2 inline-flex items-center gap-1 text-[11px] font-semibold ${geo.ok ? 'text-emerald-600' : 'text-red-600'}`} title={geo.reason}>
            <MapPin className="h-3 w-3" /> Geo {geo.ok ? 'compliant' : 'flag'} · {geo.rule}
          </span>
        </Panel>
        <Panel eyebrow="Certificates" icon={ShieldCheck} accent="#3B82F6">
          {history?.certificates?.length ? (
            <div className="space-y-1.5">
              {history.certificates.slice(0, 4).map((c) => (
                <Row key={c.key} left={c.label.split(' (')[0]} right={<span className={`pill ${CERT_TONE[c.status] || CERT_TONE.valid} text-[10px] capitalize`}>{c.status}</span>} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No certificates on record.</p>}
        </Panel>
        <Panel eyebrow="Active case" icon={FileText} accent="#7C6FF0">
          {active ? (
            <>
              <Row left={active.applicationNo} mono tone="text-navy" right={<SlaChip sla={active.sla} />} />
              <p className="mt-1 truncate text-[11px] text-slate-500" title={active.purpose}>{active.purpose}</p>
              <span className="pill mt-2 bg-clinic-50 text-clinic-700">{active.status}</span>
            </>
          ) : <p className="text-xs text-slate-400">No open case in the pipeline.</p>}
        </Panel>
        <Panel eyebrow="Next walkthrough" icon={Video} accent="#FB7185">
          {walk ? (
            <>
              <p className="font-display text-lg leading-tight text-navy">{fmtWindow(walk.window)}</p>
              <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">{walk.inspectionNo} · {walk.status === 'AwaitingWalkthrough' ? 'awaiting recording' : 'scheduled'}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                <TinyLink to="/dashboard/showlist">View issued show-list</TinyLink>
                <TinyLink to={walk._id ? `/walkthrough?session=${walk._id}` : '/walkthrough'}>Record now</TinyLink>
              </div>
            </>
          ) : <p className="text-xs text-slate-400">No walkthrough window allotted.</p>}
        </Panel>
      </Strip>
    );
  }

  if (role === 'applicant') {
    const dOpen = daysUntil('2026-06-15');
    const windowState = dOpen > 0 ? `Opens in ${dOpen} day${dOpen === 1 ? '' : 's'}` : daysUntil('2026-07-07') >= 0 ? 'Window open' : 'Window closed';
    const byStatus = applications.reduce((acc, a) => ((acc[a.status] = (acc[a.status] || 0) + 1), acc), {});
    const needy = applications.filter((a) => a.deficiencies?.some((d) => d.status === 'Open'));
    const footer = showSchedule ? (
      <div className="border-t border-slate-100 px-5 py-4">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">BDS statutory time schedule · 8th Amendment</p>
        <div className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
          {TIME_SCHEDULE_BDS.map((r) => (
            <Row key={r.stage} left={r.stage} right={<span className="font-mono text-[11px] font-semibold text-navy">{r.lastDate}</span>} />
          ))}
        </div>
      </div>
    ) : null;
    return (
      <Strip footer={footer}>
        <Panel eyebrow="Statutory window" icon={CalendarClock}>
          <Big value={windowState} sub="Form 1 · 15 Jun – 7 Jul 2026" color={dOpen > 0 ? '#1E1B4B' : '#059669'} />
        </Panel>
        <Panel eyebrow="My portfolio" icon={FileText} accent="#3B82F6">
          <div className="space-y-1.5">
            {Object.entries(byStatus).slice(0, 3).map(([s, n]) => (
              <Row key={s} left={s} right={<span className="font-mono text-xs font-bold text-navy">{n}</span>} />
            ))}
            {!applications.length && <p className="text-xs text-slate-400">No applications yet.</p>}
          </div>
        </Panel>
        <Panel eyebrow="Action needed" icon={AlertTriangle} accent="#FB7185">
          {needy.length ? (
            <div className="space-y-1.5">
              {needy.slice(0, 3).map((a) => (
                <Row key={a._id} left={`${a.applicationNo} · ${a.deficiencies.filter((d) => d.status === 'Open').length} open`} mono tone="text-navy" right={<SlaChip sla={a.sla} />} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No deficiency memos pending.</p>}
        </Panel>
        <Panel eyebrow="Time schedule" icon={ClipboardList} accent="#FCD34D">
          <Big value="BDS track" sub="Receipt → LoP → session (1 Aug)" />
          <button type="button" onClick={() => setShowSchedule((v) => !v)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-700 transition hover:text-clinic-800">
            {showSchedule ? 'Hide' : 'View'} statutory dates <ChevronDown className={`h-3 w-3 transition-transform ${showSchedule ? 'rotate-180' : ''}`} />
          </button>
        </Panel>
      </Strip>
    );
  }

  if (role === 'observer') {
    const allocated = inspections.filter((i) => i.status === 'AIAnalysed');
    const signed = inspections.filter((i) => i.observerReview?.signedAt);
    const now = new Date();
    const signedThisMonth = signed.filter((i) => { const d = new Date(i.observerReview.signedAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
    const storms = inspections.filter((i) => (i.aiAnalysis?.anomalies?.length || 0) > 2);
    return (
      <Strip cols={3}>
        <Panel eyebrow="Allocated reviews" icon={Eye}>
          {allocated.length ? (
            <div className="space-y-1.5">
              {allocated.slice(0, 3).map((i) => (
                <Row key={i._id} left={i.blind ? i.caseCode : (i.collegeId?.name || i.inspectionNo)} right={<span className="font-mono text-[11px] font-bold text-navy">{i.score != null ? `${i.score}%` : '—'} · {i.verdict || '—'}</span>} />
              ))}
              <TinyLink to="/dashboard/observer">Open review queue</TinyLink>
            </div>
          ) : <p className="text-xs text-slate-400">No AI-analysed sessions awaiting you.</p>}
        </Panel>
        <Panel eyebrow="Signed this month" icon={Gavel} accent="#3B82F6">
          <Big value={signedThisMonth} sub={`${signed.length} reviews signed all-time`} />
        </Panel>
        <Panel eyebrow="Integrity watch" icon={ShieldAlert} accent="#B91C1C">
          {storms.length ? (
            <div className="space-y-1.5">
              {storms.slice(0, 2).map((i) => (
                <Row key={i._id} left={`${i.inspectionNo} — anomaly storm`} mono tone="text-red-700" right={<span className="pill bg-red-100 text-red-700 text-[10px]">{i.aiAnalysis.anomalies.length} flags</span>} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No anomaly storms in your sessions.</p>}
        </Panel>
      </Strip>
    );
  }

  if (role === 'inspector' || role === 'assessor') {
    const upcoming = inspections.filter((i) => ['Scheduled', 'AwaitingWalkthrough'].includes(i.status));
    const review = inspections.filter((i) => ['Submitted', 'Completed', 'AIAnalysed'].includes(i.status));
    const scores = inspections.map((i) => i.score).filter((s) => typeof s === 'number');
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    return (
      <Strip cols={3}>
        <Panel eyebrow="Upcoming windows" icon={CalendarClock}>
          {upcoming.length ? (
            <div className="space-y-1.5">
              {upcoming.slice(0, 3).map((i) => (
                <Row key={i._id} left={i.inspectionNo} mono tone="text-navy" right={<span className="text-[11px] font-semibold text-slate-500">{fmtWindow(i.window)}</span>} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No windows scheduled.</p>}
        </Panel>
        <Panel eyebrow="Awaiting review" icon={ScanEye} accent="#3B82F6">
          <Big value={review.length} sub="submitted / completed / AI-analysed sessions" />
        </Panel>
        <Panel eyebrow="Average score" icon={Award} accent="#FCD34D">
          <span className="pill text-sm font-bold" style={{ background: avg >= 80 ? 'rgba(16,185,129,0.12)' : avg >= 50 ? 'rgba(245,158,11,0.12)' : 'rgba(220,38,38,0.10)', color: avg >= 80 ? '#059669' : avg >= 50 ? '#B45309' : '#B91C1C' }}>{avg}%</span>
          <p className="mt-1.5 text-[11px] text-slate-500">across {scores.length} scored sessions</p>
        </Panel>
      </Strip>
    );
  }

  if (role === 'dci') {
    const funnel = ['Under Scrutiny', 'Deficiency', 'EC Review', 'Letter of Intent'].map((s) => [s, applications.filter((a) => a.status === s).length]);
    const live = applications.filter((a) => !TERMINAL.includes(a.status));
    const breached = live.filter((a) => a.sla?.dueAt && daysUntil(a.sla.dueAt) < 0);
    const nextDue = live.filter((a) => a.sla?.dueAt && daysUntil(a.sla.dueAt) >= 0).sort((a, b) => new Date(a.sla.dueAt) - new Date(b.sla.dueAt));
    const geoFlags = applications.filter((a) => a.gate && !a.gate.ok);
    return (
      <Strip cols={3}>
        <Panel eyebrow="Stage funnel" icon={ClipboardList}>
          <div className="space-y-1.5">
            {funnel.map(([s, n]) => <Row key={s} left={s} right={<span className="font-mono text-xs font-bold text-navy">{n}</span>} />)}
          </div>
        </Panel>
        <Panel eyebrow="SLA breaches" icon={Timer} accent="#FB7185">
          <Big value={breached.length} sub={breached.length ? 'statutory deadline crossed' : 'no deadline crossed'} color={breached.length ? '#B91C1C' : '#059669'} />
          <div className="mt-2 space-y-1">
            {(breached.length ? breached : nextDue).slice(0, 2).map((a) => (
              <Row key={a._id} left={a.applicationNo} mono tone={breached.length ? 'text-red-700' : 'text-navy'} right={<SlaChip sla={a.sla} />} />
            ))}
          </div>
        </Panel>
        <Panel eyebrow="Geo flags" icon={MapPin} accent="#F97316">
          {geoFlags.length ? (
            <div className="space-y-1.5">
              {geoFlags.slice(0, 3).map((a) => (
                <Row key={a._id} left={a.applicationNo} mono tone="text-navy" right={<span className="truncate text-[10px] font-semibold text-amber-700" title={a.gate.reasons?.join(' · ')}>{a.gate.rule || 'eligibility gate'}</span>} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No eligibility-gate failures.</p>}
        </Panel>
      </Strip>
    );
  }

  if (role === 'committee') {
    const agenda = applications.filter((a) => a.status === 'EC Review');
    const decided = applications.filter((a) => a.decisionOutcome);
    return (
      <Strip cols={3}>
        <Panel eyebrow="EC agenda" icon={Gavel}>
          <Big value={agenda.length} sub="items placed before the committee" />
          <div className="mt-2 space-y-1">
            {agenda.slice(0, 2).map((a) => <Row key={a._id} left={`${a.applicationNo} · ${a.purpose}`} mono tone="text-navy" right={<SlaChip sla={a.sla} />} />)}
          </div>
        </Panel>
        <Panel eyebrow="Outcomes recorded" icon={ClipboardList} accent="#3B82F6">
          <div className="space-y-1.5">
            {decided.slice(0, 3).map((a) => (
              <Row key={a._id} left={<span className="inline-flex items-center gap-1.5"><OutcomeDot outcome={a.decisionOutcome} />{a.applicationNo}</span>} mono tone="text-navy" right={<span className="text-[10px] text-slate-400">{DECISION_OUTCOMES[a.decisionOutcome]?.label}</span>} />
            ))}
            {!decided.length && <p className="text-xs text-slate-400">No DARB outcomes yet.</p>}
          </div>
        </Panel>
        <Panel eyebrow="DARB outcome legend" icon={Award} accent="#FCD34D">
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {Object.entries(DECISION_OUTCOMES).map(([k, v]) => (
              <span key={k} className="inline-flex items-center gap-1 text-[9.5px] text-slate-500" title={v.desc}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: v.color }} />{v.label}
              </span>
            ))}
          </div>
        </Panel>
      </Strip>
    );
  }

  if (role === 'govt') {
    const awaiting = applications.filter((a) => a.status === 'Letter of Intent');
    const issued = applications.filter((a) => a.status === 'Letter of Permission');
    const lop = TIME_SCHEDULE_BDS.find((s) => s.stage.includes('Letter of Permission'));
    return (
      <Strip cols={3}>
        <Panel eyebrow="Awaiting LoP" icon={ShieldCheck}>
          {awaiting.length ? (
            <div className="space-y-1.5">
              {awaiting.slice(0, 3).map((a) => (
                <Row key={a._id} left={a.applicationNo} mono tone="text-navy" right={a.guarantee ? <span className="pill pill-gold text-[10px]">PBG {a.guarantee.amount}</span> : <span className="pill bg-slate-100 text-slate-500 text-[10px]">PBG pending</span>} />
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No LoI cases awaiting permission.</p>}
        </Panel>
        <Panel eyebrow="Issued this cycle" icon={Award} accent="#3B82F6">
          <Big value={issued.length} sub={issued[0] ? `latest · ${issued[0].applicationNo}` : 'no permissions issued yet'} />
        </Panel>
        <Panel eyebrow="Statutory deadline" icon={CalendarClock} accent="#FCD34D">
          <Big value={lop?.lastDate || '31 May'} sub="Letter of Permission · BDS time schedule" />
        </Panel>
      </Strip>
    );
  }

  if (role === 'university') {
    const affil = applications.filter((a) => a.deficiencies?.some((d) => d.status === 'Open' && /affiliation/i.test(`${d.description || ''} ${d.code || ''}`)));
    const recognition = applications.filter((a) => a.workflowKey === 'WORKFLOW_4_RECOGNITION_BDS_MDS');
    return (
      <Strip cols={3}>
        <Panel eyebrow="Affiliation actions" icon={Landmark}>
          {affil.length ? (
            <div className="space-y-1.5">
              {affil.slice(0, 3).map((a) => <Row key={a._id} left={a.applicationNo} mono tone="text-navy" right={<span className="pill pill-coral text-[10px]">affiliation pending</span>} />)}
            </div>
          ) : <p className="text-xs text-slate-400">No affiliation deficiencies open.</p>}
        </Panel>
        <Panel eyebrow="Recognition pipeline" icon={Award} accent="#3B82F6">
          <Big value={recognition.length} sub="recognition cases on file" />
        </Panel>
        <Panel eyebrow="Registrar note" icon={FileText} accent="#FCD34D">
          <p className="text-[11px] leading-relaxed text-slate-500">Form 5 affiliation must cover the <span className="font-semibold text-navy">current</span> academic year — Reg 6(2)(f). Prior-year letters are treated as deficiencies.</p>
        </Panel>
      </Strip>
    );
  }

  if (role === 'admin') {
    const fraud = applications.filter((a) => a.fraudFlag);
    const decided = applications.filter((a) => a.decisionOutcome);
    return (
      <Strip cols={3}>
        <Panel eyebrow="Integrity" icon={ShieldAlert} accent="#B91C1C">
          <Big value={fraud.length} sub={fraud.length ? 'fraud-flagged cases under watch' : 'no fraud flags raised'} color={fraud.length ? '#B91C1C' : '#059669'} />
          <div className="mt-2 space-y-1">
            {fraud.slice(0, 2).map((a) => <Row key={a._id} left={`${a.applicationNo} · ${a.collegeId?.name || ''}`} mono tone="text-red-700" right={<OutcomeDot outcome={a.decisionOutcome} />} />)}
          </div>
        </Panel>
        <Panel eyebrow="System" icon={Building2} accent="#3B82F6">
          <div className="space-y-1.5">
            <Row left="Applications" right={<span className="font-mono text-xs font-bold text-navy">{applications.length}</span>} />
            <Row left="Inspection sessions" right={<span className="font-mono text-xs font-bold text-navy">{inspections.length}</span>} />
            <Row left="Colleges on register" right={<span className="font-mono text-xs font-bold text-navy">{COLLEGES.length}</span>} />
          </div>
        </Panel>
        <Panel eyebrow="Decision mix" icon={Gavel} accent="#FCD34D">
          <div className="space-y-1.5">
            {Object.entries(decided.reduce((acc, a) => ((acc[a.decisionOutcome] = (acc[a.decisionOutcome] || 0) + 1), acc), {})).slice(0, 3).map(([k, n]) => (
              <Row key={k} left={<span className="inline-flex items-center gap-1.5"><OutcomeDot outcome={k} />{DECISION_OUTCOMES[k]?.label || k}</span>} right={<span className="font-mono text-xs font-bold text-navy">{n}</span>} />
            ))}
            {!decided.length && <p className="text-xs text-slate-400">No outcomes recorded.</p>}
          </div>
        </Panel>
      </Strip>
    );
  }

  return null;
}
