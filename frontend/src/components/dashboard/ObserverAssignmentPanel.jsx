// ──────────────────────────────────────────────────────────────────────────
// ObserverAssignmentPanel — Observer assignment for the on-site AI inspection.
//
// The Case Officer assigns an Observer and a scheduled inspection window once
// the AI pre-review has Passed. Assignment is BLOCKED until
// aiReview.status === 'Passed' (or 'Deficient' with explicit override),
// surfacing the gate clearly.
// ──────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Eye, Loader2, CheckCircle2, AlertTriangle, UserCheck, CalendarClock } from 'lucide-react';
import { allocateInspection } from '../../api/inspectionApi.js';

export default function ObserverAssignmentPanel({ applicationId, aiReview, onAssigned }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [assigned, setAssigned] = useState(null);
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');

  const passed = aiReview?.status === 'Passed';
  const deficient = aiReview?.status === 'Deficient';
  const notRun = !aiReview || aiReview?.status === 'Pending' || aiReview == null;

  async function assign() {
    setBusy(true);
    setError('');
    try {
      const res = await allocateInspection({
        applicationId,
        windowStart: windowStart ? new Date(windowStart).toISOString() : undefined,
        windowEnd: windowEnd ? new Date(windowEnd).toISOString() : undefined,
      });
      setAssigned(res);
      onAssigned?.(res);
    } catch (e) {
      setError(e?.message || 'Could not assign the observer.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-navy">
        <Eye className="h-4 w-4 text-clinic-600" /> Observer assignment
      </h4>

      {assigned ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> Observer assigned
          </p>
          <p className="mt-1 text-xs text-emerald-700">
            {assigned.inspectionNo || 'Session created'} · {assigned.allocatedObserverId?.name || 'Assigned observer'} · status {assigned.status || 'Scheduled'}.
            The observer now sees the case in their review queue for the scheduled on-site AI inspection.
          </p>
        </div>
      ) : (
        <>
          {notRun && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              Run the AI pre-review first — observer assignment is gated until it passes.
            </div>
          )}
          {deficient && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              AI review flagged deficiencies. Resolve them (or raise a deficiency memo) before assigning an observer.
            </div>
          )}
          {passed && (
            <div className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              AI review passed ({aiReview.score}%). You can assign the observer and a scheduled inspection window.
            </div>
          )}

          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <CalendarClock className="h-3 w-3" /> Window start
              </span>
              <input type="datetime-local" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-navy" />
            </label>
            <label className="block">
              <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <CalendarClock className="h-3 w-3" /> Window end
              </span>
              <input type="datetime-local" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-navy" />
            </label>
          </div>

          {error && <p className="mb-2 flex items-center gap-1.5 text-xs text-coral-dark"><AlertTriangle className="h-3.5 w-3.5" /> {error}</p>}

          <button
            type="button"
            onClick={assign}
            disabled={busy || !passed}
            title={!passed ? 'AI review must pass before assigning an observer' : undefined}
            className="inline-flex items-center gap-1.5 rounded-lg bg-clinic px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />} Assign observer
          </button>
        </>
      )}
    </section>
  );
}
