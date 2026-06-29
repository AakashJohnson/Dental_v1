// ──────────────────────────────────────────────────────────────────
// RoleDashboards — SEVEN genuinely-tailored role command centres, each
// composing the shared dashboard widgets (InspectionCalendar, ActivityStream,
// ObserverRegister, IndiaOriginMap, DrillStat) with bespoke panels.
//
// Each export is function({ user, applications=[], inspections=[], colleges=[] }).
// Arrays are already role-scoped (global queue for committee/govt/etc.).
// Read every field DEFENSIVELY — collegeId may be object/string/null, and
// sla/window/decision/guarantee may be absent. Never render undefined/NaN.
//
// (College dashboard is built separately — NOT exported here.)
// ──────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Gavel, Eye, ScanEye, ClipboardCheck, ShieldCheck, Landmark, FilePlus2,
  CalendarClock, ArrowRight, AlertTriangle, ShieldAlert, Award, Timer,
  ChevronDown, CheckCircle2, BadgeCheck, Building2, ListChecks,
} from 'lucide-react';
import InspectionCalendar from './InspectionCalendar.jsx';
import ObserverRegister from './ObserverRegister.jsx';
import { buildDecisionMix } from '../../lib/orgData.js';
import {
  DECISION_OUTCOMES, COLLEGE_HISTORY, TIME_SCHEDULE_BDS,
} from '../../lib/regulatory.js';
import { WORKFLOWS } from '../../lib/data.js';

// ── shared helpers (all defensive) ──────────────────────────────────
const DAY = 86400000;
const daysUntil = (d) => {
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? null : Math.ceil((t - Date.now()) / DAY);
};
const fmtDate = (d) => {
  if (!d) return null;
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? null : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
const fmtWindow = (w) => {
  const s = fmtDate(w?.start);
  if (!s) return 'TBD';
  const e = fmtDate(w?.end);
  return e && e !== s ? `${s} – ${e}` : s;
};
const collegeIdOf = (x) => {
  const c = x?.collegeId;
  if (c && typeof c === 'object') return c._id || c.id || null;
  return typeof c === 'string' ? c : null;
};
const collegeNameOf = (x) => {
  const c = x?.collegeId;
  if (c && typeof c === 'object') return c.name || '—';
  // For blind observer reviews, collegeId is stripped — show the case code instead.
  if (x?.blind && x?.caseCode) return `${x.caseCode} walkthrough`;
  if (x?.inspectionNo) return `${x.inspectionNo} walkthrough`;
  return x?.purpose || '—';
};
const wfShort = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';
const openDefs = (a) => (a?.deficiencies || []).filter((d) => ['Open', 'open'].includes(d?.status));
const scoreTone = (s) =>
  typeof s !== 'number' ? { c: '#64748B', bg: 'rgba(100,116,139,0.10)' }
    : s >= 80 ? { c: '#059669', bg: 'rgba(16,185,129,0.12)' }
      : s >= 50 ? { c: '#B45309', bg: 'rgba(245,158,11,0.12)' }
        : { c: '#B91C1C', bg: 'rgba(220,38,38,0.10)' };

// ── tiny presentational atoms ───────────────────────────────────────
function SectionCard({ eyebrow, icon: Icon, accent = '#4F46E5', count, action, children }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}
      className="dashboard-panel p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl" style={{ background: `${accent}14`, color: accent }}>
            {Icon && <Icon className="h-[18px] w-[18px]" />}
          </span>
          <h3 className="font-display text-base text-navy">{eyebrow}</h3>
          {count != null && <span className="pill bg-slate-100 font-mono text-[11px] text-slate-600">{count}</span>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

function OutcomePill({ outcome, small }) {
  const o = DECISION_OUTCOMES[outcome];
  if (!o) return null;
  return (
    <span
      className={`pill border ${small ? 'text-[10px]' : ''}`}
      style={{ color: o.color, borderColor: `${o.color}40`, background: `${o.color}12` }}
      title={o.desc}
    >
      {o.label}
    </span>
  );
}

function SlaPill({ sla }) {
  if (!sla?.dueAt) return null;
  const d = daysUntil(sla.dueAt);
  if (d == null) return null;
  const tone = d < 0 ? 'bg-red-100 text-red-700' : d < 4 ? 'bg-coral/10 text-coral-dark' : d < 10 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600';
  return (
    <span className={`pill ${tone} font-mono text-[10px]`} title={sla.label}>
      <Timer className="h-3 w-3" />{d < 0 ? `D+${Math.abs(d)}` : `D-${d}`}
    </span>
  );
}

function DecisionMixBar({ applications }) {
  const mix = buildDecisionMix(applications);
  const total = mix.reduce((s, m) => s + m.count, 0);
  if (!total) return <p className="text-xs text-slate-400">No DARB outcomes recorded yet.</p>;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
        {mix.map((m) => (
          <span key={m.key} title={`${m.label} · ${m.count}`} style={{ width: `${(m.count / total) * 100}%`, background: m.color }} />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
        {mix.map((m) => (
          <span key={m.key} className="inline-flex items-center gap-1.5 text-[10px] text-slate-500" title={DECISION_OUTCOMES[m.key]?.desc}>
            <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />
            {m.label} <strong className="font-mono text-navy">{m.count}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function EmptyHint({ children }) {
  return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3 py-5 text-center text-xs text-slate-400">{children}</p>;
}

// ════════════════════════════════════════════════════════════════════
// 1 · CommitteeDashboard — EC / DARB agenda
// ════════════════════════════════════════════════════════════════════
export function CommitteeDashboard({ user, applications = [], inspections = [] }) {
  const agenda = applications.filter((a) => a.status === 'EC Review');
  const decided = applications
    .filter((a) => a.decision?.decidedAt)
    .sort((a, b) => new Date(b.decision.decidedAt) - new Date(a.decision.decidedAt));

  return (
    <div className="space-y-6">
      <SectionCard eyebrow="EC / DARB agenda — decision-ready" icon={Gavel} accent="#FCD34D" count={agenda.length}>
        {agenda.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {agenda.map((a) => {
              const from = a.currentIntake ?? '—';
              const to = a.proposedIntake ?? '—';
              return (
                <Link
                  key={a._id}
                  to={`/dashboard/applications/${a._id}`}
                  className="card-denta block transition hover:border-clinic-200 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(a)}>{collegeNameOf(a)}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{a.applicationNo}</p>
                    </div>
                    <SlaPill sla={a.sla} />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="pill bg-clinic-50 text-clinic-700">{wfShort(a.workflowKey)}</span>
                    <span className="pill bg-azure/10 font-mono text-azure-dark">intake {from} → {to}</span>
                  </div>
                  {a.decisionOutcome && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                      Prior signal <OutcomePill outcome={a.decisionOutcome} small />
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        ) : <EmptyHint>No applications placed before the committee.</EmptyHint>}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard eyebrow="DARB decision vocabulary" icon={Award} accent="#7C6FF0">
          <div className="space-y-2">
            {Object.entries(DECISION_OUTCOMES).map(([k, v]) => (
              <div key={k} className="flex items-start gap-2.5">
                <span className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: v.color }} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold" style={{ color: v.color }}>{v.label}</p>
                  <p className="truncate text-[11px] text-slate-500" title={v.desc}>{v.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <div className="space-y-6">
          <SectionCard eyebrow="Outcome mix" icon={ListChecks} accent="#3B82F6">
            <DecisionMixBar applications={applications} />
          </SectionCard>
          <SectionCard eyebrow="Recent decisions" icon={Gavel} accent="#10B981" count={decided.length}>
            {decided.length ? (
              <div className="space-y-2">
                {decided.slice(0, 5).map((a) => (
                  <div key={a._id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-navy" title={collegeNameOf(a)}>
                      <span className="font-mono text-[10px] text-slate-400">{a.applicationNo}</span> · {collegeNameOf(a)}
                    </span>
                    <span className="flex flex-shrink-0 items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-400">{fmtDate(a.decision.decidedAt)}</span>
                      <OutcomePill outcome={a.decisionOutcome} small />
                    </span>
                  </div>
                ))}
              </div>
            ) : <EmptyHint>No decisions recorded.</EmptyHint>}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 2 · ObserverDashboard — My review queue
// ════════════════════════════════════════════════════════════════════
export function ObserverDashboard({ user, applications = [], inspections = [] }) {
  const queue = inspections.filter((s) => s.status === 'AIAnalysed');
  const signed = inspections
    .filter((s) => s.observerReview?.signedAt)
    .sort((a, b) => new Date(b.observerReview.signedAt) - new Date(a.observerReview.signedAt));
  const storms = inspections.filter((s) => (s.aiAnalysis?.anomalies?.length || 0) > 2);

  return (
    <div className="space-y-6">
      {storms.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="rounded-2xl border border-red-300/70 bg-gradient-to-r from-red-50 to-coral/10 p-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 text-red-600" />
            <p className="text-sm font-bold text-red-700">Anomaly storm — {storms.length} session{storms.length === 1 ? '' : 's'} need a careful replay</p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {storms.map((s) => (
              <Link key={s._id} to={`/dashboard/observer?session=${s._id}`} className="pill bg-red-100 font-semibold text-red-700 transition hover:bg-red-200">
                {s.inspectionNo || 'Session'} · {s.aiAnalysis.anomalies.length} flags <ArrowRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
        </motion.div>
      )}

      <SectionCard eyebrow="My review queue — AI-analysed" icon={Eye} count={queue.length}>
        {queue.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {queue.map((s) => {
              const tone = scoreTone(s.score);
              const anomalies = s.aiAnalysis?.anomalies?.length || 0;
              return (
                <Link
                  key={s._id}
                  to={`/dashboard/observer?session=${s._id}`}
                  className="card-denta block transition hover:border-clinic-200 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy" title={s.blind ? s.caseCode : collegeNameOf(s)}>{s.blind ? `${s.caseCode} walkthrough` : collegeNameOf(s)}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.blind ? 'Blind review' : s.inspectionNo}</p>
                    </div>
                    <span className="pill font-mono text-[11px] font-bold" style={{ color: tone.c, background: tone.bg }}>
                      {typeof s.score === 'number' ? `${s.score}%` : '—'}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="pill bg-clinic-50 text-clinic-700">{wfShort(s.workflowKey)}</span>
                    {s.verdict && <span className="pill bg-slate-100 text-slate-600">{s.verdict}</span>}
                    <span className={`pill ${anomalies > 2 ? 'bg-red-100 text-red-700' : anomalies ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {anomalies} anomal{anomalies === 1 ? 'y' : 'ies'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : <EmptyHint>No AI-analysed sessions awaiting your sign-off.</EmptyHint>}
      </SectionCard>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(22rem,0.9fr)]">
        <InspectionCalendar applications={applications} inspections={inspections} statutory={false} title="My schedule" />
        <SectionCard eyebrow="Signed history" icon={BadgeCheck} accent="#10B981" count={signed.length}>
          {signed.length ? (
            <div className="max-h-[28rem] space-y-2.5 overflow-y-auto pr-1">
              {signed.slice(0, 6).map((s) => {
                const dec = s.observerReview?.decision || s.observerReview?.ownVerdict || 'Signed';
                return (
                  <div key={s._id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-navy" title={collegeNameOf(s)}>
                      <span className="font-mono text-[10px] text-slate-400">{s.inspectionNo}</span>{s.blind ? '' : ` · ${collegeNameOf(s)}`}
                    </span>
                    <span className="flex flex-shrink-0 items-center gap-1.5">
                      <span className="font-mono text-[10px] text-slate-400">{fmtDate(s.observerReview.signedAt)}</span>
                      <span className={`pill ${dec === 'Rejected' ? 'bg-coral/15 text-coral-dark' : 'bg-emerald-50 text-emerald-700'} text-[10px]`}>{dec}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : <EmptyHint>No signed reviews on record.</EmptyHint>}
        </SectionCard>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 3 · InspectorDashboard — Allocated walkthroughs
// ════════════════════════════════════════════════════════════════════
export function InspectorDashboard({ user, applications = [], inspections = [] }) {
  const allocated = inspections.filter((s) => ['Scheduled', 'AwaitingWalkthrough'].includes(s.status));
  const awaitingAi = inspections.filter((s) => ['Started', 'WalkthroughDone', 'Submitted', 'Completed'].includes(s.status));
  const scores = inspections.map((s) => s.score).filter((n) => typeof n === 'number');
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
  const avgTone = scoreTone(avg);

  return (
    <div className="space-y-6">
      <SectionCard
        eyebrow="Allocated walkthroughs" icon={ScanEye} accent="#FB7185" count={allocated.length}
        action={avg != null && (
          <span className="pill font-mono text-xs font-bold" style={{ color: avgTone.c, background: avgTone.bg }}>
            <Award className="h-3.5 w-3.5" /> avg {avg}%
          </span>
        )}
      >
        {allocated.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {allocated.map((s) => (
              <div key={s._id} className="card-denta">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(s)}>{collegeNameOf(s)}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.inspectionNo}</p>
                  </div>
                  <span className={`pill ${s.status === 'AwaitingWalkthrough' ? 'bg-azure/10 text-azure-dark' : 'bg-slate-100 text-slate-600'} text-[10px]`}>
                    {s.status === 'AwaitingWalkthrough' ? 'awaiting recording' : 'scheduled'}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="pill bg-clinic-50 text-clinic-700">{wfShort(s.workflowKey)}</span>
                  <span className="inline-flex items-center gap-1 text-slate-500"><CalendarClock className="h-3.5 w-3.5" />{fmtWindow(s.window || (s.scheduledAt ? { start: s.scheduledAt } : null))}</span>
                </div>
                <Link to={`/walkthrough?session=${s._id}`} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-700 transition hover:text-clinic-800">
                  Open walkthrough <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        ) : <EmptyHint>No walkthroughs allocated to you.</EmptyHint>}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <InspectionCalendar applications={applications} inspections={inspections} statutory={false} title="Walkthrough calendar" />
        <SectionCard eyebrow="Awaiting AI analysis" icon={Timer} accent="#3B82F6" count={awaitingAi.length}>
          {awaitingAi.length ? (
            <div className="space-y-2.5">
              {awaitingAi.slice(0, 7).map((s) => (
                <div key={s._id} className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-navy" title={collegeNameOf(s)}>
                    <span className="font-mono text-[10px] text-slate-400">{s.inspectionNo}</span> · {collegeNameOf(s)}
                  </span>
                  <span className="pill bg-slate-100 text-slate-600 text-[10px]">{s.status}</span>
                </div>
              ))}
            </div>
          ) : <EmptyHint>Nothing pending AI analysis.</EmptyHint>}
        </SectionCard>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 4 · AssessorDashboard — joint-assessment verification
// ════════════════════════════════════════════════════════════════════
export function AssessorDashboard({ user, applications = [], inspections = [] }) {
  const allocated = inspections.filter((s) => ['Scheduled', 'AwaitingWalkthrough'].includes(s.status));
  const reviewed = inspections.filter((s) => ['AIAnalysed', 'Reviewed', 'Accepted', 'Rejected', 'Completed', 'Submitted'].includes(s.status));
  const accepted = inspections.filter((s) => s.status === 'Accepted' || s.observerReview?.decision === 'Accepted');

  return (
    <div className="space-y-6">
      <SectionCard
        eyebrow="Joint verification — pending walkthroughs" icon={ClipboardCheck} accent="#FCD34D" count={allocated.length}
        action={(
          <div className="flex items-center gap-1.5">
            <span className="pill bg-clinic-50 text-clinic-700 text-[10px]"><ScanEye className="h-3 w-3" /> {reviewed.length} reviewed</span>
            <span className="pill bg-emerald-50 text-emerald-700 text-[10px]"><CheckCircle2 className="h-3 w-3" /> {accepted.length} accepted</span>
          </div>
        )}
      >
        {allocated.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {allocated.map((s) => (
              <div key={s._id} className="card-denta">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(s)}>{collegeNameOf(s)}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">{s.inspectionNo}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500"><CalendarClock className="h-3.5 w-3.5" />{fmtWindow(s.window || (s.scheduledAt ? { start: s.scheduledAt } : null))}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="pill bg-clinic-50 text-clinic-700">{wfShort(s.workflowKey)}</span>
                  <span className="pill bg-gold/15 text-amber-700 text-[10px]">joint assessment</span>
                </div>
                <Link to={`/walkthrough?session=${s._id}`} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-700 transition hover:text-clinic-800">
                  Verify on camera <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        ) : <EmptyHint>No joint assessments allocated.</EmptyHint>}
      </SectionCard>

      <InspectionCalendar applications={applications} inspections={inspections} statutory={false} title="Assessment calendar" />

      <SectionCard eyebrow="Objectivity register" icon={ShieldCheck} accent="#7C6FF0">
        <ObserverRegister inspections={inspections} compact />
      </SectionCard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 5 · GovtDashboard — Letter of Permission desk
// ════════════════════════════════════════════════════════════════════
export function GovtDashboard({ user, applications = [], inspections = [] }) {
  const awaiting = applications.filter((a) => a.status === 'Letter of Intent');
  const issued = applications
    .filter((a) => a.status === 'Letter of Permission')
    .sort((a, b) => new Date(b.decision?.decidedAt || 0) - new Date(a.decision?.decidedAt || 0));
  const lop = TIME_SCHEDULE_BDS.find((s) => /Letter of Permission/i.test(s.stage));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard eyebrow="Awaiting Letter of Permission" icon={ShieldCheck} accent="#312E81" count={awaiting.length}>
          {awaiting.length ? (
            <div className="space-y-3">
              {awaiting.map((a) => (
                <Link key={a._id} to={`/dashboard/applications/${a._id}`} className="card-denta block transition hover:border-clinic-200 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(a)}>{collegeNameOf(a)}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{a.applicationNo} · {wfShort(a.workflowKey)}</p>
                    </div>
                    {a.guarantee?.amount
                      ? <span className="pill pill-gold text-[10px]" title={a.guarantee.bank}><Landmark className="h-3 w-3" /> PBG {a.guarantee.amount}</span>
                      : <span className="pill bg-slate-100 text-slate-500 text-[10px]">PBG pending</span>}
                  </div>
                </Link>
              ))}
            </div>
          ) : <EmptyHint>No Letters of Intent awaiting permission.</EmptyHint>}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard
            eyebrow="Permission issued this cycle" icon={BadgeCheck} accent="#10B981" count={issued.length}
            action={lop && (
              <span className="pill bg-gold/15 text-amber-700 text-[10px]" title="BDS statutory time schedule">
                <CalendarClock className="h-3 w-3" /> LOP by {lop.lastDate}
              </span>
            )}
          >
            {issued.length ? (
              <div className="space-y-2">
                {issued.slice(0, 5).map((a) => (
                  <div key={a._id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-navy" title={collegeNameOf(a)}>
                      <span className="font-mono text-[10px] text-slate-400">{a.applicationNo}</span> · {collegeNameOf(a)}
                    </span>
                    <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">{wfShort(a.workflowKey)}</span>
                  </div>
                ))}
              </div>
            ) : <EmptyHint>No permissions issued this cycle.</EmptyHint>}
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
              Statutory deadline — the Letter of Permission must issue by <span className="font-semibold text-navy">31 May</span> (BDS time schedule, 8th Amendment), six clear weeks before the 1 Aug session.
            </p>
          </SectionCard>

          <SectionCard eyebrow="Decision mix" icon={Gavel} accent="#3B82F6">
            <DecisionMixBar applications={applications} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 6 · UniversityDashboard — Affiliation desk (Reg 6(2)(f))
// ════════════════════════════════════════════════════════════════════
export function UniversityDashboard({ user, applications = [], inspections = [] }) {
  const affil = applications.filter((a) =>
    a.workflowKey === 'WORKFLOW_4_RECOGNITION_BDS_MDS'
    || (a.deficiencies || []).some((d) => /affiliation/i.test(`${d?.description || ''} ${d?.code || ''} ${d?.clause || ''} ${d?.section || ''}`)),
  );

  // Affiliation validity from college history certificates.
  const certRows = [];
  const seen = new Set();
  applications.forEach((a) => {
    const cid = collegeIdOf(a);
    if (!cid || seen.has(cid)) return;
    const cert = COLLEGE_HISTORY[cid]?.certificates?.find((c) => c.key === 'affiliation');
    if (!cert) return;
    seen.add(cid);
    certRows.push({ cid, college: collegeNameOf(a), cert });
  });

  const CERT_TONE = {
    valid: 'bg-emerald-50 text-emerald-700',
    expiring: 'bg-amber-50 text-amber-700',
    expired: 'bg-red-100 text-red-700',
    invalid: 'bg-red-100 text-red-700',
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard eyebrow="Affiliation actions" icon={Landmark} accent="#3730A3" count={affil.length}>
          {affil.length ? (
            <div className="space-y-3">
              {affil.map((a) => {
                const flagged = openDefs(a).filter((d) => /affiliation/i.test(`${d?.description || ''} ${d?.code || ''} ${d?.clause || ''} ${d?.section || ''}`));
                return (
                  <Link key={a._id} to={`/dashboard/applications/${a._id}`} className="card-denta block transition hover:border-clinic-200 hover:shadow-md">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(a)}>{collegeNameOf(a)}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-400">{a.applicationNo} · {wfShort(a.workflowKey)}</p>
                      </div>
                      {flagged.length
                        ? <span className="pill pill-coral text-[10px]"><AlertTriangle className="h-3 w-3" /> Form 5 deficiency</span>
                        : <span className="pill bg-clinic-50 text-clinic-700 text-[10px]">recognition</span>}
                    </div>
                    {flagged[0]?.description && (
                      <p className="mt-2 truncate text-[11px] text-slate-500" title={flagged[0].description}>{flagged[0].description}</p>
                    )}
                  </Link>
                );
              })}
            </div>
          ) : <EmptyHint>No affiliation actions pending.</EmptyHint>}
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500">
            <span className="font-semibold text-navy">Reg 6(2)(f):</span> the Form 5 university affiliation must cover the <span className="font-semibold text-navy">current</span> academic year — prior-year letters are treated as deficiencies.
          </p>
        </SectionCard>

        <SectionCard eyebrow="Affiliation validity register" icon={BadgeCheck} accent="#7C6FF0" count={certRows.length}>
          {certRows.length ? (
            <div className="space-y-2.5">
              {certRows.map(({ cid, college, cert }) => (
                <div key={cid} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-navy" title={college}>{college}</p>
                    <p className="truncate font-mono text-[10px] text-slate-400" title={cert.ref}>{cert.ref || '—'}</p>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    <span className={`pill ${CERT_TONE[cert.status] || 'bg-slate-100 text-slate-600'} text-[10px] capitalize`}>{cert.status || '—'}</span>
                    <span className="font-mono text-[10px] text-slate-400">till {cert.validTill || '—'}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyHint>No affiliation certificates on record.</EmptyHint>}
        </SectionCard>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// 7 · ApplicantDashboard — portfolio + statutory window
// ════════════════════════════════════════════════════════════════════
export function ApplicantDashboard({ user, applications = [], inspections = [] }) {
  const [showSchedule, setShowSchedule] = useState(false);

  const opensIn = daysUntil('2026-06-15');
  const closesIn = daysUntil('2026-07-07');
  const windowState = opensIn != null && opensIn > 0
    ? { label: `Opens in ${opensIn} day${opensIn === 1 ? '' : 's'}`, color: '#1E1B4B', open: false }
    : closesIn != null && closesIn >= 0
      ? { label: `Open · closes in ${closesIn} day${closesIn === 1 ? '' : 's'}`, color: '#059669', open: true }
      : { label: 'Window closed', color: '#B91C1C', open: false };

  const byStatus = applications.reduce((acc, a) => {
    const s = a.status || 'Draft';
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});
  const needy = applications
    .filter((a) => openDefs(a).length || (a.sla?.dueAt && (daysUntil(a.sla.dueAt) ?? 99) < 12))
    .sort((a, b) => (daysUntil(a.sla?.dueAt) ?? 1e9) - (daysUntil(b.sla?.dueAt) ?? 1e9));

  return (
    <div className="space-y-6">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
        <SectionCard
          eyebrow="Statutory window — Form 1" icon={CalendarClock} accent="#4F46E5"
          action={<Link to="/dashboard/applications/new" className="btn-primary px-3 py-1.5 text-xs"><FilePlus2 className="h-3.5 w-3.5" /> New application</Link>}
        >
          <p className="font-display text-3xl leading-none" style={{ color: windowState.color }}>{windowState.label}</p>
          <p className="mt-2 text-xs text-slate-500">BDS filing window <span className="font-semibold text-navy">15 Jun – 7 Jul 2026</span> (8th Amendment time schedule). Session commences 1 Aug.</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: windowState.open ? '60%' : opensIn != null && opensIn > 0 ? '0%' : '100%', background: windowState.color, transition: 'width 0.5s' }} />
          </div>
        </SectionCard>

        <SectionCard eyebrow="My portfolio" icon={Building2} accent="#3B82F6" count={applications.length}>
          {applications.length ? (
            <div className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
              {Object.entries(byStatus).map(([s, n]) => (
                <div key={s} className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-slate-600">{s}</span>
                  <span className="font-mono text-xs font-bold text-navy">{n}</span>
                </div>
              ))}
            </div>
          ) : <EmptyHint>No applications on file yet — start with a new Form 1.</EmptyHint>}
        </SectionCard>
      </div>

      <SectionCard eyebrow="Action needed" icon={AlertTriangle} accent="#FB7185" count={needy.length}>
        {needy.length ? (
          <div className="grid max-h-[32rem] gap-3 overflow-y-auto pr-1 md:grid-cols-2">
            {needy.map((a) => {
              const open = openDefs(a).length;
              return (
                <Link key={a._id} to={`/dashboard/applications/${a._id}`} className="card-denta block transition hover:border-coral/30 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy" title={collegeNameOf(a)}>{collegeNameOf(a)}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-400">{a.applicationNo} · {wfShort(a.workflowKey)}</p>
                    </div>
                    <SlaPill sla={a.sla} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {open > 0 && <span className="pill pill-coral text-[10px]"><AlertTriangle className="h-3 w-3" /> {open} open deficienc{open === 1 ? 'y' : 'ies'}</span>}
                    {a.sla?.label && <span className="truncate text-[10px] text-slate-500" title={a.sla.label}>{a.sla.label}</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : <EmptyHint>Nothing needs your attention — no open deficiencies or tightening windows.</EmptyHint>}
      </SectionCard>

      <SectionCard
        eyebrow="BDS statutory time schedule" icon={ListChecks} accent="#FCD34D"
        action={(
          <button type="button" onClick={() => setShowSchedule((v) => !v)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-clinic-700 transition hover:text-clinic-800">
            {showSchedule ? 'Hide' : 'View'} dates <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showSchedule ? 'rotate-180' : ''}`} />
          </button>
        )}
      >
        {showSchedule ? (
          <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {TIME_SCHEDULE_BDS.map((r) => (
              <div key={r.stage} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 text-xs last:border-0">
                <span className="min-w-0 truncate text-slate-600" title={r.stage}>{r.stage}</span>
                <span className="flex-shrink-0 font-mono text-[11px] font-semibold text-navy">{r.lastDate}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Receipt (15 Jun – 7 Jul) → scrutiny (31 Dec) → compliance hearing (31 Jan) → recommendation (30 Apr) → Letter of Permission (31 May) → session (1 Aug).</p>
        )}
      </SectionCard>
    </div>
  );
}
