// ──────────────────────────────────────────────────────────────────
// AdminDashboard — the SUPER ADMIN command centre. A dense, drill-down
// heavy oversight surface composed from the shared dashboard widgets +
// orgData / regulatory helpers. Rendered by the Overview dispatcher
// BELOW the hero strip, so it starts straight at the stat row (no
// greeting). Every value is derived from the props and guarded — it must
// never render undefined / NaN.
//
//   <AdminDashboard user={…} applications={[]} inspections={[]}
//                   colleges={[]} admin={{colleges,users,pendingApplications,pendingDocs}} />
//
// Layout (top → bottom):
//   1. drill-down stat row (DrillStat ×4)
//   2. IndiaOriginMap  |  InspectionCalendar
//   3. ObserverRegister (full width)
//   4. Decision mix + Pipeline funnel  |  ActivityStream
//   5. Portal registers (deep links with live counts)
// ──────────────────────────────────────────────────────────────────
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, FileText, ShieldAlert, Award, Gavel, GitBranch, ArrowRight,
  ClipboardList, ScanEye, Cog, BarChart3, AlertTriangle, Layers,
} from 'lucide-react';
import { DrillStat, MiniBar } from './DrillStat.jsx';
import IndiaOriginMap from './IndiaOriginMap.jsx';
import InspectionCalendar from './InspectionCalendar.jsx';
import ObserverRegister from './ObserverRegister.jsx';
import ActivityStream from './ActivityStream.jsx';
import { OutcomeBadge } from './CaseFilePanels.jsx';
import {
  buildDecisionMix, buildPipelineFunnel, collegeNameOf,
} from '../../lib/orgData.js';
import { DECISION_OUTCOMES } from '../../lib/regulatory.js';
import { StatusBadge } from '../../pages/dashboard/ui.jsx';

// ── small guarded helpers ───────────────────────────────────────────
const num = (v, f = 0) => (Number.isFinite(Number(v)) ? Number(v) : f);
const arr = (v) => (Array.isArray(v) ? v : []);

// Outcomes that keep a case "live" in the pipeline (not yet a final stop).
const TERMINAL_STATUS = ['Approved', 'Rejected', 'Letter of Permission'];

// College-status → palette dot (mirrors the 3D map vocabulary).
const COLLEGE_STATUS_HEX = {
  Recognised: '#4F46E5',
  Permitted: '#3B82F6',
  'Under Inspection': '#FCD34D',
  Deficient: '#FB7185',
  Suspended: '#E11D48',
  Proposed: '#7C6FF0',
};
const collegeStatusHex = (s) => COLLEGE_STATUS_HEX[s] || '#64748B';

// Resolve a college reference (object | string | null) → its name/state/etc
// against the supplied colleges register.
function resolveCollege(ref, register) {
  if (ref && typeof ref === 'object') return ref;
  if (typeof ref === 'string') return register.find((c) => (c._id || c.id) === ref) || null;
  return null;
}

// ── Section heading (eyebrow + title) ───────────────────────────────
function SectionHead({ eyebrow, title, icon: Icon, right }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="eyebrow eyebrow-clinic">{eyebrow}</p>
        <h3 className="mt-2 flex items-center gap-2 font-display text-lg text-navy">
          {Icon && <Icon className="h-[18px] w-[18px] text-clinic-600" />}
          {title}
        </h3>
      </div>
      {right}
    </div>
  );
}

// ── Drill rows ──────────────────────────────────────────────────────
function CollegeRow({ item }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5 text-xs">
      <span className="flex min-w-0 items-center gap-2">
        <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: collegeStatusHex(item.status) }} />
        <span className="min-w-0 truncate text-slate-600" title={item.name}>{item.name}</span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-2">
        <span className="text-[10px] text-slate-400">{item.city || item.state || '—'}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{item.status || '—'}</span>
      </span>
    </div>
  );
}

function ActiveAppRow({ item }) {
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5 text-xs">
      <span className="min-w-0">
        <span className="block truncate font-mono font-semibold text-navy" title={item.applicationNo}>{item.applicationNo || '—'}</span>
        <span className="block truncate text-[10px] text-slate-400" title={item.college}>{item.college}</span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-1.5">
        {item.outcome ? <OutcomeBadge outcome={item.outcome} /> : <StatusBadge status={item.status} />}
      </span>
    </div>
  );
}

function FraudRow({ item }) {
  return (
    <div className="rounded-lg border border-red-200/70 bg-red-50/60 px-2 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[11px] font-bold text-red-700" title={item.applicationNo}>{item.applicationNo || '—'}</span>
        {item.outcome && <OutcomeBadge outcome={item.outcome} />}
      </div>
      <p className="mt-0.5 truncate text-[10px] text-red-600/90" title={item.college}>{item.college}</p>
      <p className="mt-0.5 truncate text-[10px] font-semibold text-red-500" title={item.clause}>{item.clause}</p>
    </div>
  );
}

function ScoreRow({ item }) {
  const score = item.score;
  const hex = score == null ? '#64748B' : score >= 85 ? '#10B981' : score >= 65 ? '#F59E0B' : '#FB7185';
  return (
    <div className="px-1 py-1.5 text-xs">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-slate-600" title={item.college}>{item.college}</span>
        <span className="flex-shrink-0 font-mono text-[11px] font-bold" style={{ color: hex }}>
          {score == null ? '—' : `${score}%`}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="font-mono text-[9px] text-slate-400">{item.inspectionNo || '—'}</span>
        <span className="min-w-0 flex-1"><MiniBar value={num(score)} max={100} hex={hex} /></span>
      </div>
    </div>
  );
}

// ── Decision mix — segmented bar + DARB legend ──────────────────────
function DecisionMixPanel({ applications }) {
  const mix = useMemo(() => buildDecisionMix(applications), [applications]);
  const total = mix.reduce((s, m) => s + num(m.count), 0);

  return (
    <div>
      <SectionHead eyebrow="DARB outcomes" title="Decision mix" icon={Gavel} />
      {total > 0 ? (
        <>
          {/* segmented stacked bar */}
          <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/60">
            {mix.map((m) => (
              <span
                key={m.key}
                className="h-full transition-all"
                style={{ width: `${(num(m.count) / total) * 100}%`, background: m.color }}
                title={`${m.label} · ${m.count}`}
              />
            ))}
          </div>
          {/* legend */}
          <ul className="mt-3 space-y-1.5">
            {mix.map((m) => {
              const meta = DECISION_OUTCOMES[m.key];
              const pct = Math.round((num(m.count) / total) * 100);
              return (
                <li key={m.key} className="flex items-center gap-2.5 text-xs" title={meta?.desc}>
                  <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: m.color }} />
                  <span className="min-w-0 flex-1 truncate text-slate-600">{m.label}</span>
                  <span className="flex-shrink-0 font-mono text-[10px] text-slate-400">{pct}%</span>
                  <span className="w-5 flex-shrink-0 text-right font-mono text-[11px] font-bold text-navy">{m.count}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">
            {total} recorded outcome{total === 1 ? '' : 's'}
          </p>
        </>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">No DARB outcomes recorded yet.</p>
      )}
    </div>
  );
}

// ── Pipeline funnel — proportional stage rows ───────────────────────
function PipelineFunnelPanel({ applications }) {
  const funnel = useMemo(() => buildPipelineFunnel(applications), [applications]);
  const active = funnel.filter((s) => num(s.count) > 0);
  const max = funnel.reduce((m, s) => Math.max(m, num(s.count)), 0) || 1;

  return (
    <div className="mt-6 border-t border-slate-100 pt-5">
      <SectionHead eyebrow="Stage occupancy" title="Pipeline funnel" icon={GitBranch} />
      {active.length ? (
        <ul className="space-y-2">
          {active.map((s) => (
            <li key={s.key} className="flex items-center gap-3">
              <span className="w-32 flex-shrink-0 truncate text-[11px] font-semibold text-slate-600" title={s.label}>{s.label}</span>
              <span className="min-w-0 flex-1"><MiniBar value={num(s.count)} max={max} hex={s.hex} /></span>
              <span className="w-5 flex-shrink-0 text-right font-mono text-[11px] font-bold text-navy">{s.count}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-400">No applications in the pipeline.</p>
      )}
    </div>
  );
}

// ── Portal registers — deep links with live counts ──────────────────
function PortalRegisters({ counts }) {
  const registers = [
    {
      to: '/dashboard/applications', icon: ClipboardList, accent: '#4F46E5',
      label: 'Applications', desc: 'Full case-file queue · scrutiny, deficiencies, decisions',
      value: counts.applications, foot: `${counts.activeApps} active · ${counts.decidedApps} decided`,
    },
    {
      to: '/dashboard/inspections', icon: ScanEye, accent: '#3B82F6',
      label: 'Inspections', desc: 'AI walkthroughs, observer reviews & scores',
      value: counts.inspections, foot: `${counts.scoredInspections} scored · ${counts.openSessions} open`,
    },
    {
      to: '/dashboard/admin', icon: Cog, accent: '#7C6FF0',
      label: 'Administration', desc: 'Users, colleges register & audit trail',
      value: counts.colleges, foot: `${counts.users} portal users`,
    },
    {
      to: '/dashboard/reports', icon: BarChart3, accent: '#10B981',
      label: 'Reports', desc: 'Analytics, SLA & regulatory MIS exports',
      value: counts.fraud, foot: counts.fraud ? `${counts.fraud} integrity flag${counts.fraud === 1 ? '' : 's'}` : 'all clear',
    },
  ];

  return (
    <div className="dashboard-panel p-5">
      <SectionHead eyebrow="Jump to" title="Portal registers" icon={Layers} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {registers.map((r) => (
          <Link
            key={r.to}
            to={r.to}
            className="group relative flex flex-col gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white/70 p-4 transition hover:-translate-y-0.5 hover:border-clinic-200 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span
                className="grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm transition-transform duration-300 group-hover:scale-110"
                style={{ background: `linear-gradient(135deg, ${r.accent}, ${r.accent}cc)`, boxShadow: `0 6px 16px ${r.accent}40` }}
              >
                <r.icon className="h-5 w-5" />
              </span>
              <span className="font-display text-2xl leading-none text-navy">{r.value}</span>
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-sm font-semibold text-navy">
                {r.label}
                <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-clinic-600" />
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">{r.desc}</p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{r.foot}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
export default function AdminDashboard({ user, applications = [], inspections = [], colleges = [], admin }) {
  const apps = arr(applications);
  const sessions = arr(inspections);
  const collegeList = arr(colleges);

  // ── Stat-card datasets (all guarded) ───────────────────────────────

  // 1 · Registered colleges → drill by status.
  const collegeRows = useMemo(
    () => collegeList
      .map((c) => ({
        id: c._id || c.id,
        name: c.name || '—',
        city: c.city,
        state: c.state,
        status: c.status || 'Unknown',
      }))
      .sort((a, b) => (a.status || '').localeCompare(b.status || '') || a.name.localeCompare(b.name)),
    [collegeList],
  );
  const collegeStatusTally = useMemo(() => {
    const t = {};
    collegeRows.forEach((c) => { t[c.status] = (t[c.status] || 0) + 1; });
    return Object.entries(t).sort((a, b) => b[1] - a[1]);
  }, [collegeRows]);
  const collegesTotal = admin?.colleges != null ? num(admin.colleges, collegeRows.length) : collegeRows.length;

  // 2 · Active applications → non-terminal, with outcome badges.
  const activeApps = useMemo(
    () => apps
      .filter((a) => !TERMINAL_STATUS.includes(a.status))
      .map((a) => ({
        _id: a._id,
        applicationNo: a.applicationNo,
        college: collegeNameOf(a),
        status: a.status,
        outcome: a.decisionOutcome,
      })),
    [apps],
  );

  // 3 · Integrity watch → fraudFlag cases with college + clause.
  const fraudApps = useMemo(
    () => apps
      .filter((a) => a.fraudFlag)
      .map((a) => {
        const crit = arr(a.deficiencies).find((d) => d.severity === 'critical') || arr(a.deficiencies)[0];
        return {
          _id: a._id,
          applicationNo: a.applicationNo,
          college: collegeNameOf(a),
          outcome: a.decisionOutcome,
          clause: crit
            ? `${crit.clause || crit.code || 'flagged'} — ${crit.description || ''}`.trim()
            : (DECISION_OUTCOMES[a.decisionOutcome]?.desc || 'Integrity indicators on file'),
        };
      }),
    [apps],
  );

  // 4 · Avg inspection score → completed/scored sessions.
  const scoredSessions = useMemo(
    () => sessions
      .filter((s) => typeof s.score === 'number')
      .map((s) => ({
        _id: s._id,
        inspectionNo: s.inspectionNo,
        college: resolveCollege(s.collegeId, collegeList)?.name || collegeNameOf(s),
        score: s.score,
      }))
      .sort((a, b) => num(b.score) - num(a.score)),
    [sessions, collegeList],
  );
  const avgScore = scoredSessions.length
    ? Math.round(scoredSessions.reduce((sum, s) => sum + num(s.score), 0) / scoredSessions.length)
    : null;

  // ── Portal-register counts ─────────────────────────────────────────
  const decidedApps = apps.filter((a) => a.decisionOutcome).length;
  const openSessions = sessions.filter((s) => !['Completed', 'Accepted', 'Rejected'].includes(s.status)).length;
  const registerCounts = {
    applications: apps.length,
    activeApps: activeApps.length,
    decidedApps,
    inspections: sessions.length,
    scoredInspections: scoredSessions.length,
    openSessions,
    colleges: collegesTotal,
    users: admin?.users != null ? num(admin.users) : '—',
    fraud: fraudApps.length,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="space-y-6"
    >
      {/* ── 1 · Drill-down stat row ──────────────────────────────── */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DrillStat
          icon={Building2}
          label="Registered colleges"
          value={collegesTotal}
          sub={collegeStatusTally.length ? `${collegeStatusTally.length} status bands` : `${collegeList.length} on register`}
          accent="#4F46E5"
          items={collegeRows}
          renderItem={(c) => <CollegeRow item={c} />}
        />
        <DrillStat
          icon={FileText}
          label="Active applications"
          value={activeApps.length}
          sub={`${apps.length} total · ${decidedApps} decided`}
          accent="#3B82F6"
          items={activeApps}
          renderItem={(a) => <ActiveAppRow item={a} />}
        />
        <DrillStat
          icon={ShieldAlert}
          label="Integrity watch"
          value={fraudApps.length}
          sub={fraudApps.length ? 'fraud-flagged — withdrawal track' : 'no integrity flags'}
          accent="#B91C1C"
          items={fraudApps}
          renderItem={(a) => <FraudRow item={a} />}
        />
        <DrillStat
          icon={Award}
          label="Avg inspection score"
          value={avgScore == null ? '—' : `${avgScore}%`}
          sub={`${scoredSessions.length} scored session${scoredSessions.length === 1 ? '' : 's'}`}
          accent={avgScore == null ? '#64748B' : avgScore >= 80 ? '#10B981' : avgScore >= 50 ? '#F59E0B' : '#FB7185'}
          items={scoredSessions}
          renderItem={(s) => <ScoreRow item={s} />}
        />
      </div>

      {/* status-band chips under the college stat (always visible quick read) */}
      {collegeStatusTally.length > 0 && (
        <div className="dashboard-panel flex flex-wrap items-center gap-2 px-4 py-3">
          <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">College register</span>
          {collegeStatusTally.map(([status, n]) => (
            <span
              key={status}
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
              style={{ borderColor: `${collegeStatusHex(status)}40`, background: `${collegeStatusHex(status)}12`, color: collegeStatusHex(status) }}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: collegeStatusHex(status) }} />
              {status} · {n}
            </span>
          ))}
        </div>
      )}

      {/* ── 2 · Map  |  Calendar ─────────────────────────────────── */}
      <div className="grid gap-6 xl:grid-cols-2">
        <IndiaOriginMap applications={apps} />
        <InspectionCalendar applications={apps} inspections={sessions} title="National statutory calendar" />
      </div>

      {/* ── 3 · Observer register (full width) ───────────────────── */}
      <div className="dashboard-panel p-5">
        <ObserverRegister inspections={sessions} />
      </div>

      {/* ── 4 · Decision mix + funnel  |  Activity ───────────────── */}
      <div className="grid gap-6 xl:grid-cols-[1fr_0.9fr]">
        <div className="dashboard-panel p-5">
          <DecisionMixPanel applications={apps} />
          <PipelineFunnelPanel applications={apps} />
        </div>
        <ActivityStream applications={apps} inspections={sessions} title="Portal-wide activity" limit={14} />
      </div>

      {/* ── 5 · Portal registers ─────────────────────────────────── */}
      <PortalRegisters counts={registerCounts} />

      {/* footer note — pending-doc reconciliation from the admin feed */}
      {admin && (admin.pendingApplications != null || admin.pendingDocs != null) && (
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            {num(admin.pendingApplications)} application{num(admin.pendingApplications) === 1 ? '' : 's'} awaiting review
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ClipboardList className="h-3.5 w-3.5 text-clinic-400" />
            {num(admin.pendingDocs)} document{num(admin.pendingDocs) === 1 ? '' : 's'} pending verification
          </span>
        </p>
      )}
    </motion.div>
  );
}
