// ──────────────────────────────────────────────────────────────────
// DciDashboard — the DCI SECRETARIAT command centre.
//
// The single screen the Council secretariat lives on: the statutory
// calendar, the virtual-observer allocation register ("who is assigned
// to which walkthrough, in a different state"), and a full record of
// what is moving through the pipeline.
//
//   1 · DrillStat row — awaiting scrutiny · deficiency windows ·
//       inspections to allocate · EC/DARB queue (each drills to a list).
//   2 · ObserverRegister (full width) — the headline "who is assigned".
//   3 · InspectionCalendar  +  SLA & deficiency watch (the tickler).
//   4 · Pipeline funnel  +  ActivityStream (secretariat activity).
//   5 · Deficiency memos issued — flattened open-deficiency memo log.
//
// Feed it the GLOBAL (un-scoped) applications + inspections queue. Reads
// every field defensively — works on demo + real backend payloads.
// ──────────────────────────────────────────────────────────────────
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ScanSearch, Flag, ClipboardCheck, Gavel, Timer, AlertTriangle,
  Building2, CalendarClock, ListTree, ShieldAlert, FileWarning,
  CheckCircle2,
} from 'lucide-react';
import { DrillStat, MiniBar } from './DrillStat.jsx';
import InspectionCalendar from './InspectionCalendar.jsx';
import ObserverRegister from './ObserverRegister.jsx';
import ActivityStream from './ActivityStream.jsx';
import {
  buildSlaWatch, buildPipelineFunnel, collegeNameOf, eventHex,
} from '../../lib/orgData.js';

// ── tolerant field accessors ────────────────────────────────────────
const arr = (v) => (Array.isArray(v) ? v : []);
const statusOf = (a) => a?.status || '';
const openDefsOf = (a) => arr(a?.deficiencies).filter((d) => ['Open', 'open'].includes(d?.status));
const appKey = (a, i) => a?._id || a?.applicationNo || `app-${i}`;

// Application is "in / awaiting technical scrutiny".
const SCRUTINY = ['Under Scrutiny', 'Technical Scrutiny', 'Submitted', 'Deficiency'];
// Application is sitting in an inspection / walkthrough phase OR is approved
// without any session recorded yet (so a window must still be allocated).
const INSPECTION_STATES = [
  'Inspection Scheduled', 'AI + Observer', 'Scheduled',
  'AwaitingWalkthrough', 'Started', 'WalkthroughDone', 'AIAnalysed',
];

const SEVERITY_RANK = { critical: 0, major: 1, minor: 2 };
const SEVERITY_PILL = {
  critical: 'bg-red-50 text-red-600 ring-1 ring-inset ring-red-200',
  major: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  minor: 'bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-200',
};

// ── small presentational helpers ────────────────────────────────────
function SectionHead({ icon: Icon, eyebrow, title, accent = '#4F46E5', right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100/80 px-5 py-4">
      <div className="flex items-center gap-2.5">
        <span
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
          style={{ background: `linear-gradient(135deg, ${accent}, ${accent}cc)` }}
        >
          {Icon && <Icon className="h-[18px] w-[18px]" />}
        </span>
        <div className="min-w-0">
          {eyebrow && <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{eyebrow}</p>}
          <h3 className="font-display text-base font-bold text-navy">{title}</h3>
        </div>
      </div>
      {right}
    </div>
  );
}

// D-{n} / OVERDUE clock chip used by the drill rows & the SLA watch.
function DaysChip({ daysLeft, breached }) {
  if (daysLeft == null) {
    return <span className="pill bg-slate-100 text-slate-500 font-mono text-[10px]">—</span>;
  }
  const tight = !breached && daysLeft <= 3;
  const cls = breached
    ? 'bg-red-100 text-red-700'
    : tight
      ? 'bg-amber-50 text-amber-700'
      : 'bg-slate-100 text-slate-600';
  return (
    <span className={`pill ${cls} font-mono text-[10px]`}>
      <Timer className="h-3 w-3" />
      {breached ? `OVERDUE ${Math.abs(daysLeft)}d` : `D-${daysLeft}`}
    </span>
  );
}

// Compact drill-down row for the DrillStat lists (application context).
function DrillRow({ app, accent = '#4F46E5', right }) {
  const open = openDefsOf(app).length;
  return (
    <div className="flex items-center justify-between gap-3 px-1 py-1.5">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-navy" title={collegeNameOf(app)}>
          {collegeNameOf(app)}
        </p>
        <p className="truncate font-mono text-[10px] text-slate-400">
          {app?.applicationNo || '—'}
          {app?.purpose ? ` · ${app.purpose}` : ''}
        </p>
      </div>
      <span className="flex flex-shrink-0 items-center gap-1.5">
        {open > 0 && (
          <span className="pill bg-coral/10 text-coral-dark text-[10px]" title={`${open} open deficiencies`}>
            {open} def
          </span>
        )}
        {right || <span className="pill text-[10px]" style={{ background: `${accent}14`, color: accent }}>{statusOf(app) || '—'}</span>}
      </span>
    </div>
  );
}

export default function DciDashboard({
  user,
  applications = [],
  inspections = [],
  colleges = [],
}) {
  const apps = arr(applications);
  const sessions = arr(inspections);

  // ── 1 · stat-row cohorts ──────────────────────────────────────────
  const awaitingScrutiny = useMemo(
    () => apps.filter((a) => SCRUTINY.includes(statusOf(a))),
    [apps],
  );

  // SLA watch (sorted soonest-first) — drives both the deficiency-window
  // stat card and the right-hand tickler panel.
  const slaWatch = useMemo(() => buildSlaWatch(apps), [apps]);
  const complianceWindows = useMemo(
    () => slaWatch.filter((s) => s.kind === 'compliance-window'),
    [slaWatch],
  );
  const breachedWindows = complianceWindows.filter((s) => s.breached).length;

  // Inspections to allocate: apps in an inspection phase, OR approved with
  // no recorded session yet (a window still has to be issued).
  const sessionAppIds = useMemo(() => {
    const set = new Set();
    sessions.forEach((s) => {
      const id = s?.applicationId?._id || s?.applicationId || s?.application?._id;
      if (id) set.add(String(id));
    });
    return set;
  }, [sessions]);

  const toAllocate = useMemo(
    () => apps.filter((a) => {
      const st = statusOf(a);
      if (INSPECTION_STATES.includes(st)) return true;
      const approvedNoSession = /approved/i.test(st) && a?._id && !sessionAppIds.has(String(a._id));
      return !!approvedNoSession;
    }),
    [apps, sessionAppIds],
  );

  const ecQueue = useMemo(
    () => apps.filter((a) => statusOf(a) === 'EC Review'),
    [apps],
  );

  // ── 4 · pipeline funnel ───────────────────────────────────────────
  const funnel = useMemo(() => buildPipelineFunnel(apps), [apps]);
  const funnelMax = funnel.reduce((m, s) => Math.max(m, s.count), 0) || 1;
  const funnelActive = funnel.filter((s) => s.count > 0);

  // ── 5 · flattened deficiency-memo log ─────────────────────────────
  const memos = useMemo(() => {
    const out = [];
    apps.forEach((a) => {
      openDefsOf(a).forEach((d, i) => {
        out.push({
          key: `${appKey(a, 0)}-${d?._id || d?.code || i}`,
          applicationNo: a?.applicationNo || '—',
          college: collegeNameOf(a),
          clause: d?.clause || d?.code || '—',
          code: d?.code,
          severity: (d?.severity || 'minor').toLowerCase(),
          description: d?.description || 'Deficiency memo on file.',
        });
      });
    });
    return out.sort((a, b) => (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3));
  }, [apps]);

  const memoCounts = useMemo(() => memos.reduce(
    (acc, m) => ((acc[m.severity] = (acc[m.severity] || 0) + 1), acc),
    {},
  ), [memos]);

  const collegeCount = arr(colleges).length;
  const slaForApp = (no) => slaWatch.find((s) => s.no === no);

  return (
    <div className="space-y-6">
      {/* ════ header ════ */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="eyebrow eyebrow-clinic">DCI Secretariat</p>
          <h2 className="mt-2 font-display text-2xl text-navy">Council command centre</h2>
          <p className="mt-1 text-sm text-slate-500">
            {user?.name ? `${user.name} · ` : ''}
            {apps.length} live application{apps.length === 1 ? '' : 's'}
            {' · '}{sessions.length} inspection session{sessions.length === 1 ? '' : 's'}
            {collegeCount ? ` · ${collegeCount} colleges on register` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {breachedWindows > 0 && (
            <span className="pill bg-red-100 text-red-700 text-[11px]">
              <AlertTriangle className="h-3.5 w-3.5" /> {breachedWindows} window{breachedWindows === 1 ? '' : 's'} breached
            </span>
          )}
          {memos.length > 0 && (
            <span className="pill bg-coral/10 text-coral-dark text-[11px]">
              <FileWarning className="h-3.5 w-3.5" /> {memos.length} open deficienc{memos.length === 1 ? 'y' : 'ies'}
            </span>
          )}
        </div>
      </motion.div>

      {/* ════ 1 · stat row ════ */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DrillStat
          icon={ScanSearch}
          label="Awaiting scrutiny"
          value={awaitingScrutiny.length}
          sub="technical scrutiny queue"
          accent="#3B82F6"
          items={awaitingScrutiny}
          renderItem={(a, i) => <DrillRow key={appKey(a, i)} app={a} accent="#3B82F6" />}
        />
        <DrillStat
          icon={Flag}
          label="Deficiency windows"
          value={complianceWindows.length}
          sub={breachedWindows ? `${breachedWindows} breached` : 'statutory cure windows'}
          accent={breachedWindows ? '#DC2626' : '#FB7185'}
          items={complianceWindows}
          renderItem={(s, i) => (
            <div key={s.appId || s.no || i} className="flex items-center justify-between gap-3 px-1 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-navy" title={s.college}>{s.college}</p>
                <p className="truncate font-mono text-[10px] text-slate-400">
                  {s.no || '—'}
                  {s.windowDays ? ` · ${s.windowDays}-day ${s.windowDays === 3 ? 'MDS' : 'UG'} window` : ''}
                </p>
              </div>
              <span className="flex flex-shrink-0 items-center gap-1.5">
                {s.openDeficiencies > 0 && (
                  <span className="pill bg-coral/10 text-coral-dark text-[10px]">{s.openDeficiencies} def</span>
                )}
                <DaysChip daysLeft={s.daysLeft} breached={s.breached} />
              </span>
            </div>
          )}
        />
        <DrillStat
          icon={ClipboardCheck}
          label="Inspections to allocate"
          value={toAllocate.length}
          sub="windows / observers pending"
          accent="#7C6FF0"
          items={toAllocate}
          renderItem={(a, i) => <DrillRow key={appKey(a, i)} app={a} accent="#7C6FF0" />}
        />
        <DrillStat
          icon={Gavel}
          label="EC / DARB queue"
          value={ecQueue.length}
          sub="placed before the board"
          accent="#4F46E5"
          items={ecQueue}
          renderItem={(a, i) => {
            const sla = slaForApp(a?.applicationNo);
            return (
              <DrillRow
                key={appKey(a, i)}
                app={a}
                accent="#4F46E5"
                right={sla ? <DaysChip daysLeft={sla.daysLeft} breached={sla.breached} /> : undefined}
              />
            );
          }}
        />
      </div>

      {/* ════ 2 · observer allocation register (headline) ════ */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <ObserverRegister inspections={sessions} title="Virtual observer allocations" />
      </motion.div>

      {/* ════ 3 · calendar + SLA & deficiency watch ════ */}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <InspectionCalendar
          applications={apps}
          inspections={sessions}
          title="Inspection & deadline calendar"
        />

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="glass-card flex flex-col overflow-hidden"
        >
          <SectionHead
            icon={CalendarClock}
            eyebrow="Secretariat tickler"
            title="SLA & deficiency watch"
            accent="#FB7185"
            right={
              <span className="pill bg-slate-100 text-slate-600 text-[10px]">
                {slaWatch.length} clock{slaWatch.length === 1 ? '' : 's'}
              </span>
            }
          />
          <div className="max-h-[420px] space-y-2 overflow-y-auto px-4 py-4">
            {slaWatch.length ? (
              slaWatch.map((s, i) => (
                <motion.div
                  key={s.appId || s.no || i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(i * 0.03, 0.3) }}
                  className={`relative rounded-xl border px-3 py-2.5 ${
                    s.breached
                      ? 'border-red-200 bg-red-50/60'
                      : s.daysLeft != null && s.daysLeft <= 3
                        ? 'border-amber-200 bg-amber-50/50'
                        : 'border-slate-100 bg-white/70'
                  }`}
                >
                  <span
                    className="absolute bottom-2 left-0 top-2 w-1 rounded-full"
                    style={{ background: s.breached ? '#DC2626' : s.kind === 'compliance-window' ? '#FB7185' : '#F59E0B' }}
                  />
                  <div className="flex items-start justify-between gap-2 pl-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-navy" title={s.college}>{s.college}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500" title={s.label}>
                        {s.label || 'Statutory clock'}
                      </p>
                    </div>
                    <DaysChip daysLeft={s.daysLeft} breached={s.breached} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-1.5">
                    <span className="pill bg-slate-100 text-slate-500 font-mono text-[10px]">{s.no || '—'}</span>
                    {s.kind === 'compliance-window' && s.windowDays && (
                      <span className="pill bg-iris/10 text-iris text-[10px]">
                        {s.windowDays}-day {s.windowDays === 3 ? 'MDS' : 'UG'} window
                      </span>
                    )}
                    {s.openDeficiencies > 0 ? (
                      <span className="pill bg-coral/10 text-coral-dark text-[10px]">
                        <AlertTriangle className="h-3 w-3" /> {s.openDeficiencies} open def
                      </span>
                    ) : (
                      <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">
                        <CheckCircle2 className="h-3 w-3" /> no open def
                      </span>
                    )}
                  </div>
                </motion.div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-10 text-center">
                <Timer className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs text-slate-400">No active statutory clocks.</p>
              </div>
            )}
          </div>
        </motion.section>
      </div>

      {/* ════ 4 · pipeline funnel + activity ════ */}
      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="glass-card overflow-hidden"
        >
          <SectionHead
            icon={ListTree}
            eyebrow="Stage occupancy"
            title="Approval pipeline funnel"
            accent="#7C6FF0"
            right={
              <span className="pill bg-slate-100 text-slate-600 text-[10px]">{apps.length} total</span>
            }
          />
          <div className="space-y-2.5 px-5 py-4">
            {funnelActive.length ? (
              funnelActive.map((stage, i) => (
                <motion.div
                  key={stage.key}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.4) }}
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                      <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: stage.hex || eventHex(stage.tone) }} />
                      <span className="truncate" title={stage.label}>{stage.label}</span>
                    </span>
                    <span className="flex-shrink-0 font-mono text-xs font-bold text-navy">{stage.count}</span>
                  </div>
                  <MiniBar value={stage.count} max={funnelMax} hex={stage.hex || eventHex(stage.tone)} />
                </motion.div>
              ))
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-10 text-center">
                <ListTree className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs text-slate-400">No applications in the pipeline.</p>
              </div>
            )}
          </div>
        </motion.section>

        <ActivityStream
          applications={apps}
          inspections={sessions}
          title="Secretariat activity"
          limit={14}
        />
      </div>

      {/* ════ 5 · deficiency memo log ════ */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="glass-card overflow-hidden"
      >
        <SectionHead
          icon={ShieldAlert}
          eyebrow="Memo log"
          title="Deficiency memos issued"
          accent="#FB7185"
          right={
            <div className="flex flex-wrap items-center gap-1.5">
              {memoCounts.critical > 0 && (
                <span className="pill bg-red-50 text-red-600 text-[10px]">{memoCounts.critical} critical</span>
              )}
              {memoCounts.major > 0 && (
                <span className="pill bg-amber-50 text-amber-700 text-[10px]">{memoCounts.major} major</span>
              )}
              {memoCounts.minor > 0 && (
                <span className="pill bg-slate-100 text-slate-500 text-[10px]">{memoCounts.minor} minor</span>
              )}
            </div>
          }
        />
        {memos.length ? (
          <div className="glass-table">
            <table>
              <thead>
                <tr>
                  <th>Application</th>
                  <th>College</th>
                  <th className="hidden sm:table-cell">Clause</th>
                  <th>Severity</th>
                  <th>Deficiency</th>
                </tr>
              </thead>
              <tbody>
                {memos.map((m) => (
                  <tr key={m.key} className={m.severity === 'critical' ? 'bg-red-50/30' : undefined}>
                    <td className="font-mono text-xs font-semibold text-navy">{m.applicationNo}</td>
                    <td>
                      <span className="block max-w-[12rem] truncate text-xs font-medium text-navy" title={m.college}>
                        {m.college}
                      </span>
                    </td>
                    <td className="hidden sm:table-cell">
                      <span className="pill bg-clinic-50 text-clinic-700 font-mono text-[10px]" title={m.code || m.clause}>
                        {m.clause}
                      </span>
                    </td>
                    <td>
                      <span className={`pill text-[9px] font-bold uppercase tracking-wide ${SEVERITY_PILL[m.severity] || SEVERITY_PILL.minor}`}>
                        {m.severity}
                      </span>
                    </td>
                    <td>
                      <span className="block max-w-[26rem] text-xs text-slate-600" title={m.description}>
                        {m.code && <span className="mr-1.5 font-mono text-[10px] font-bold text-navy">{m.code}</span>}
                        {m.description}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-navy">No open deficiency memos</p>
            <p className="mt-1 text-xs text-slate-400">Every application in the queue is clear of open deficiencies.</p>
          </div>
        )}
        <div className="flex items-center gap-1.5 border-t border-slate-100/80 px-5 py-3 text-[11px] text-slate-400">
          <Building2 className="h-3.5 w-3.5" />
          Memo log flattens every open deficiency across the secretariat queue · sorted critical-first.
        </div>
      </motion.section>
    </div>
  );
}
