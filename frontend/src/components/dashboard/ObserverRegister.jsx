// ──────────────────────────────────────────────────────────────────
// ObserverRegister — the "who is assigned to what" register the
// secretariat needs. Two parts:
//   (a) roster summary — each virtual observer with status dot, home
//       state chip, current load bar and signed-this-month count;
//   (b) allocation table — Session · College · Workflow · Observer ·
//       States (observerState → collegeState with a different/same-state
//       objectivity badge) · Status.
//
//   <ObserverRegister inspections={sessions} compact={false} />
//
// Same-state conflicts (the statutory objectivity violation) are sorted
// to the top and flagged red so they are impossible to miss.
// ──────────────────────────────────────────────────────────────────
import { motion } from 'framer-motion';
import { Eye, ArrowRight, AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import { buildObserverAllocations, VIRTUAL_OBSERVERS, OBSERVER_STATUS_TONE, stateAbbr } from '../../lib/orgData.js';
import { WORKFLOWS } from '../../lib/data.js';
import { StatusBadge } from '../../pages/dashboard/ui.jsx';
import { MiniBar } from './DrillStat.jsx';

const STATUS_ORDER = ['AwaitingWalkthrough', 'Started', 'WalkthroughDone', 'AIAnalysed', 'Reviewed', 'Submitted', 'Scheduled', 'Accepted', 'Completed', 'Rejected'];
const statusRank = (s) => {
  const i = STATUS_ORDER.indexOf(s);
  return i === -1 ? STATUS_ORDER.length : i;
};

const workflowLabel = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';

function StateFlow({ observerState, collegeState, sameState }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="pill bg-slate-100 text-slate-600 font-mono text-[10px]" title={observerState || 'Unknown'}>
        {stateAbbr(observerState)}
      </span>
      <ArrowRight className="h-3 w-3 flex-shrink-0 text-slate-300" />
      <span className="pill bg-slate-100 text-slate-600 font-mono text-[10px]" title={collegeState || 'Unknown'}>
        {stateAbbr(collegeState)}
      </span>
      {sameState ? (
        <span className="pill bg-red-100 text-red-700 text-[10px]">
          <AlertTriangle className="h-3 w-3" /> same state
        </span>
      ) : (
        <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">
          <CheckCircle2 className="h-3 w-3" /> different state
        </span>
      )}
    </div>
  );
}

export default function ObserverRegister({ inspections = [], observers, title = 'Virtual observer allocations', compact = false }) {
  const roster = Array.isArray(observers) && observers.length ? observers : VIRTUAL_OBSERVERS;
  const { allocations, load } = buildObserverAllocations(inspections, roster);

  // Same-state conflicts first, then by status pipeline order.
  const sorted = [...allocations].sort((a, b) => {
    if (a.sameState !== b.sameState) return a.sameState ? -1 : 1;
    return statusRank(a.status) - statusRank(b.status);
  });

  const maxLoad = Object.values(load).reduce((m, n) => Math.max(m, n), 0) || 1;
  const conflicts = allocations.filter((a) => a.sameState).length;

  const Table = (
    <div className="glass-table observer-register-table max-h-[30rem] overflow-auto">
      <table className="min-w-[64rem]">
        <thead>
          <tr>
            <th>Session</th>
            <th>College</th>
            <th className="hidden sm:table-cell">Workflow</th>
            <th>Observer</th>
            <th className="hidden md:table-cell">States</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length ? (
            sorted.map((a, i) => (
              <tr key={a.sessionId || `${a.observerId}-${i}`} className={a.sameState ? 'bg-red-50/40' : undefined}>
                <td className="font-mono text-xs font-semibold text-navy">{a.sessionNo || '—'}</td>
                <td>
                  <span className="block max-w-[14rem] truncate text-xs font-medium text-navy" title={a.collegeName}>
                    {a.collegeName || '—'}
                  </span>
                  {a.collegeState && <span className="text-[10px] text-slate-400">{a.collegeState}</span>}
                </td>
                <td className="hidden sm:table-cell">
                  <span className="pill bg-clinic-50 text-clinic-700 text-[10px]">{workflowLabel(a.workflowKey)}</span>
                </td>
                <td>
                  <span className="block truncate text-xs font-medium text-navy" title={a.observerName}>{a.observerName || '—'}</span>
                  <span className="text-[10px] text-slate-400">{a.observerState || '—'}</span>
                </td>
                <td className="hidden md:table-cell">
                  <StateFlow observerState={a.observerState} collegeState={a.collegeState} sameState={a.sameState} />
                </td>
                <td><StatusBadge status={a.status} /></td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                No observer-eligible sessions to allocate.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  if (compact) return Table;

  return (
    <section className="dashboard-panel space-y-5 overflow-visible p-5">
      {/* header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow eyebrow-clinic">Objectivity register</p>
          <h3 className="mt-2 font-display text-lg text-navy">{title}</h3>
        </div>
        <div className="flex-shrink-0 text-right">
          <p className="font-display text-2xl leading-none text-navy">{allocations.length}</p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">allocations</p>
          {conflicts > 0 && (
            <span className="pill mt-1 bg-red-100 text-red-700 text-[10px]">
              <AlertTriangle className="h-3 w-3" /> {conflicts} same-state
            </span>
          )}
        </div>
      </div>

      {/* (a) roster summary */}
      <div>
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          <Users className="h-3.5 w-3.5" /> Roster · {roster.length} observers
        </p>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {roster.map((o) => {
            const tone = OBSERVER_STATUS_TONE[o.status] || OBSERVER_STATUS_TONE.available;
            const count = load[o.id] || 0;
            return (
              <motion.div
                key={o.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="glass-card p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-navy">
                      <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: tone.dot }} />
                      <span className="truncate" title={o.name}>{o.name}</span>
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-400" title={(o.specialities || []).join(' · ')}>
                      {(o.specialities || [])[0] || 'Observer'}
                    </p>
                  </div>
                  <span className="pill bg-slate-100 text-slate-600 flex-shrink-0 font-mono text-[10px]" title={o.state}>
                    {stateAbbr(o.state)}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                  <span className={`pill ${tone.chip} text-[10px]`}>{tone.label}</span>
                  <span className="text-slate-400">signed {o.signedThisMonth ?? 0}/mo</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="min-w-0 flex-1"><MiniBar value={count} max={maxLoad} hex={tone.dot} /></span>
                  <span className="flex-shrink-0 font-mono text-[11px] font-bold text-navy">{count}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* (b) allocation table */}
      <div className="min-w-0">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          <Eye className="h-3.5 w-3.5" /> Allocation table
        </p>
        {Table}
      </div>
    </section>
  );
}
