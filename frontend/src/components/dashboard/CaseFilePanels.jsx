// ──────────────────────────────────────────────────────────────────
// CaseFilePanels — heavy regulatory UI blocks for the application
// case-file view (Applications.jsx imports & places these).
//   · DecisionBanner       — DARB decision vocabulary + condition chips
//   · SlaChip              — statutory clock (D-n / OVERDUE) per app.sla
//   · GatePanel            — eligibility-gate failure (submit blocked)
//   · DeficiencyPanel      — severity-grouped deficiency memo
//   · CollegeHistoryPanel  — Reg 19 due-diligence (prior record)
//   · OutcomeBadge         — compact DARB outcome dot+label for queue rows
// ──────────────────────────────────────────────────────────────────
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Check,
  X,
  Timer,
  ShieldAlert,
  Gavel,
  Landmark,
  FileSignature,
  History,
  ArrowRight,
  AlertTriangle,
  Ban,
  ScanSearch,
} from 'lucide-react';
import { WORKFLOWS } from '../../lib/data.js';
import { DECISION_OUTCOMES, COLLEGE_HISTORY } from '../../lib/regulatory.js';

const fadeIn = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');


// ── 2 · Decision banner ─────────────────────────────────────────────
function ConditionChip({ className, icon: Icon, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${className}`}>
      <Icon className="h-3 w-3 flex-shrink-0" /> {children}
    </span>
  );
}

export function DecisionBanner({ app }) {
  const outcome = DECISION_OUTCOMES[app?.decisionOutcome];
  if (!outcome) return null;
  return (
    <motion.div
      {...fadeIn}
      className="relative w-full overflow-hidden rounded-xl border p-4"
      style={{ borderColor: `${outcome.color}45`, background: `${outcome.color}0D` }}
    >
      <div className="absolute bottom-0 left-0 top-0 w-1" style={{ background: outcome.color }} />
      <div className="flex flex-wrap items-center gap-2">
        <Gavel className="h-4 w-4 flex-shrink-0" style={{ color: outcome.color }} />
        <span className="font-display text-sm font-bold" style={{ color: outcome.color }}>{outcome.label}</span>
        <span className="rounded-full border border-slate-200 bg-white/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">DARB outcome</span>
      </div>
      <p className="mt-1.5 text-xs text-slate-600">{outcome.desc}</p>
      {app.decision?.remarks && (
        <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-xs leading-relaxed text-slate-700">
          <strong className="text-navy">Remarks:</strong> {app.decision.remarks}
        </p>
      )}
      {(app.intakeCap || app.fraudFlag || app.guarantee || app.undertaking) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {app.intakeCap != null && (
            <ConditionChip icon={Ban} className="border-orange-200 bg-orange-50 text-orange-700">
              Intake capped at {app.intakeCap}
            </ConditionChip>
          )}
          {app.fraudFlag && (
            <ConditionChip icon={ShieldAlert} className="border-red-300 bg-red-900/90 text-red-100">
              FRAUD INDICATORS — withdrawal track u/s 25(1)(f)
            </ConditionChip>
          )}
          {app.guarantee && (
            <ConditionChip icon={Landmark} className="border-sky-200 bg-sky-50 text-sky-700">
              {app.guarantee.amount} PBG · {app.guarantee.bank}
            </ConditionChip>
          )}
          {app.undertaking && (
            <ConditionChip icon={FileSignature} className="border-emerald-200 bg-emerald-50 text-emerald-700">
              Principal’s undertaking on file ({fmtDate(app.undertaking.uploadedAt)})
            </ConditionChip>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ── 3 · SLA timer chip ──────────────────────────────────────────────
export function SlaChip({ sla }) {
  if (!sla?.dueAt) return null;
  const days = Math.ceil((new Date(sla.dueAt).getTime() - Date.now()) / 86400000);
  const overdue = days < 0;
  const tight = !overdue && days <= 3;
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        overdue ? 'border-red-300 bg-red-50 text-red-600' : tight ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white/70 text-slate-600'
      }`}
    >
      <Timer className="h-3 w-3 flex-shrink-0" />
      {sla.label}
      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${overdue ? 'bg-red-600 text-white' : tight ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
        {overdue ? `OVERDUE ${Math.abs(days)}d` : `D-${days}`}
      </span>
      {sla.kind === 'compliance-window' && sla.windowDays && (
        <span className="text-[10px] font-medium text-slate-500">
          {sla.windowDays}-day {sla.windowDays === 3 ? 'MDS' : 'UG'} statutory window
        </span>
      )}
    </span>
  );
}

// ── 4 · Eligibility gate panel ──────────────────────────────────────
export function GatePanel({ gate }) {
  if (!gate || gate.ok) return null;
  return (
    <motion.div {...fadeIn} className="rounded-xl border border-amber-300/70 bg-amber-50 p-4">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 flex-shrink-0 text-amber-600" />
        <h4 className="text-sm font-semibold text-amber-900">Eligibility gate — {gate.rule || 'qualifying criteria not met'}</h4>
      </div>
      <ul className="mt-2 space-y-1.5">
        {(gate.reasons || []).map((reason) => (
          <li key={reason} className="flex items-start gap-2 text-xs leading-relaxed text-amber-800">
            <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-500" />
            {reason}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-[11px] font-semibold text-amber-700">
        Submission is blocked until this gate clears — the portal will reject submit attempts (422).
      </p>
    </motion.div>
  );
}

// ── 5 · Deficiency list (severity-grouped) ──────────────────────────
const SEVERITY_RANK = { critical: 0, major: 1, minor: 2 };
const SEVERITY_PILL = {
  critical: 'bg-red-50 text-red-600 border border-red-200',
  major: 'bg-amber-50 text-amber-700 border border-amber-200',
  minor: 'bg-slate-100 text-slate-500 border border-slate-200',
};

export function DeficiencyPanel({ deficiencies }) {
  const items = deficiencies || [];
  if (!items.length) return null;
  const open = items
    .filter((d) => d.status === 'Open')
    .sort((a, b) => (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3));
  const closed = items.filter((d) => d.status !== 'Open');

  return (
    <motion.section {...fadeIn} className="mt-4 rounded-xl border border-coral/20 bg-coral/5 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-coral" />
        <h4 className="text-sm font-semibold text-navy">Deficiency memo</h4>
        <span className="ml-auto rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-semibold text-coral-dark">
          {open.length} open · {closed.length} closed
        </span>
      </div>
      <div className="space-y-2">
        {open.map((d) => (
          <div key={d._id || d.code || d.description} className="flex flex-wrap items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${SEVERITY_PILL[d.severity] || SEVERITY_PILL.minor}`}>
              {d.severity || 'minor'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-700">
                {d.code && <span className="mr-1.5 font-mono text-[10px] font-bold text-navy">{d.code}</span>}
                {d.description}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {d.clause && <span className="rounded-full border border-clinic-200 bg-clinic-50 px-2 py-0.5 text-[9px] font-semibold text-clinic-700">{d.clause}</span>}
                {d.raisedAt && <span className="text-[10px] text-slate-400">Raised {fmtDate(d.raisedAt)}</span>}
              </div>
            </div>
          </div>
        ))}
        {closed.map((d) => (
          <div key={d._id || d.code || d.description} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 opacity-70">
            <Check className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" />
            <p className="min-w-0 flex-1 text-xs text-slate-500 line-through">{d.description}</p>
            <span className="text-[10px] font-semibold text-emerald-600">{d.status}</span>
          </div>
        ))}
      </div>
    </motion.section>
  );
}

// ── 6 · College 360° history (Reg 19 due-diligence) ─────────────────
const VERDICT_TONE = {
  Recommended: 'text-emerald-600',
  Conditional: 'text-amber-600',
  Deficient: 'text-red-600',
};

export function CollegeHistoryPanel({ app }) {
  const collegeId = app?.collegeId?._id;
  if (!collegeId || app?.workflowKey === 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG') return null;
  const history = COLLEGE_HISTORY[collegeId];
  if (!history) return null;
  const inspections = [...history.inspections].slice(-3).reverse();

  return (
    <motion.section {...fadeIn} className="mt-4 rounded-xl border border-slate-200 bg-white/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-clinic" />
          <div>
            <h4 className="text-sm font-semibold text-navy">College history (Reg 19 due-diligence)</h4>
            <p className="text-[11px] text-slate-500">{app.collegeId?.name} — full prior record must be weighed before any seat-increase / renewal decision.</p>
          </div>
        </div>
        <Link
          to={`/colleges/${collegeId}`}
          className="inline-flex items-center gap-1 rounded-lg border border-clinic-200 bg-clinic-50 px-2.5 py-1.5 text-[11px] font-semibold text-clinic-700 transition hover:bg-clinic-100"
        >
          Full College 360° <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Prior applications</p>
          <div className="space-y-2">
            {history.applications.map((prior) => (
              <div key={prior.id} className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                <span className="font-mono text-[10px] font-bold text-slate-400">{prior.year}</span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700" title={prior.label}>{prior.label}</span>
                {prior.decision?.outcome && <OutcomeBadge outcome={prior.decision.outcome} />}
                <span className="text-[10px] text-slate-400">{fmtDate(prior.decision?.date)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <ScanSearch className="h-3 w-3" /> Last {inspections.length} inspection{inspections.length === 1 ? '' : 's'}
          </p>
          <div className="space-y-2">
            {inspections.map((ins) => (
              <div key={ins.id} className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                <span className="text-[10px] text-slate-400">{fmtDate(ins.date)}</span>
                <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">{ins.type}</span>
                <span className={`font-mono text-xs font-bold ${ins.score >= 85 ? 'text-emerald-600' : ins.score >= 65 ? 'text-amber-600' : 'text-red-600'}`}>{ins.score}/100</span>
                <span className={`text-[10px] font-semibold ${VERDICT_TONE[ins.verdict] || 'text-slate-500'}`}>{ins.verdict}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.section>
  );
}

// ── 7 · Compact DARB outcome badge (queue rows) ─────────────────────
export function OutcomeBadge({ outcome }) {
  const o = DECISION_OUTCOMES[outcome];
  if (!o) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
      style={{ borderColor: `${o.color}4D`, background: `${o.color}14`, color: o.color }}
      title={o.desc}
    >
      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: o.color, boxShadow: `0 0 6px ${o.color}80` }} />
      {o.label}
    </span>
  );
}
