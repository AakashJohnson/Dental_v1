// ──────────────────────────────────────────────────────────────────
// Observer command centre (admin) — manage the virtual-observer roster
// AND allocate observers to applications for the online (AI self-
// walkthrough) inspection. The statutory objectivity rule (an observer
// must be from a DIFFERENT state than the college) is surfaced inline.
//
// Dummy-data screen: the roster lives in local state (admins can add
// observers), allocations create a SelfWalkthrough session via the demo
// engine and remember which observer was picked. Nothing leaves the UI.
// ──────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import {
  Eye, UserPlus, Loader2, CheckCircle2, ShieldAlert, MapPin, Plus,
  CalendarClock, Video, Stethoscope, Layers, X, Sparkles,
} from 'lucide-react';
import { listApplications } from '../../api/applicationApi.js';
import { listInspections, allocateInspection } from '../../api/inspectionApi.js';
import {
  VIRTUAL_OBSERVERS, OBSERVER_STATUS_TONE, stateOf, collegeNameOf, stateAbbr,
} from '../../lib/orgData.js';
import { WORKFLOWS } from '../../lib/data.js';

const asList = (d) => (Array.isArray(d) ? d : d?.items || d?.applications || d?.inspections || []);
const wfShort = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';
const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : null);

// An inspection that has not yet been signed off is still "open" for (re)allocation.
const OPEN_STATUSES = ['Scheduled', 'AwaitingWalkthrough', 'Started', 'WalkthroughDone', 'AIAnalysed'];
// Applications eligible to have an online inspection allocated (no session yet).
const SCHEDULABLE = ['Under Scrutiny', 'Deficiency', 'Submitted', 'Inspection Scheduled'];

// The demo engine always allocates the lone seeded observer (u-observer ⇒
// Dr. Nandita Rao). Treat that as obs-rao so existing sessions show an owner.
const SEED_OBSERVER_ID = 'obs-rao';

export default function ObserverAssignment() {
  const [observers, setObservers] = useState(VIRTUAL_OBSERVERS);
  const [apps, setApps] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [assignments, setAssignments] = useState({}); // sessionId|appId -> observerId
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  async function refresh() {
    setLoading(true);
    const [a, ins] = await Promise.all([
      listApplications().then(asList).catch(() => []),
      listInspections().then(asList).catch(() => []),
    ]);
    setApps(a);
    setInspections(ins);
    // Seed the assignment map from whatever the sessions already carry.
    setAssignments((prev) => {
      const next = { ...prev };
      ins.forEach((s) => {
        if (next[s._id]) return;
        if (s.observerReview || s.allocatedObserverId || (s.observerIds || []).length) next[s._id] = SEED_OBSERVER_ID;
      });
      return next;
    });
    setLoading(false);
  }
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  // ── Allocation targets ────────────────────────────────────────────
  // 1) Every open online-inspection session (assign / reassign an observer).
  // 2) Pre-inspection applications with no session yet (allocate one).
  const sessionTargets = useMemo(
    () => inspections
      .filter((s) => OPEN_STATUSES.includes(s.status) || s.observerReview)
      .map((s) => ({
        kind: 'session', id: s._id, sessionNo: s.inspectionNo, status: s.status,
        appNo: s.applicationId?.applicationNo, college: collegeNameOf(s), state: stateOf(s),
        workflowKey: s.workflowKey, window: s.window, score: s.score,
      })),
    [inspections],
  );
  const appTargets = useMemo(() => {
    const withSession = new Set(inspections.map((s) => s.applicationId?._id).filter(Boolean));
    return apps
      .filter((a) => SCHEDULABLE.includes(a.status) && !withSession.has(a._id))
      .map((a) => ({
        kind: 'app', id: a._id, appNo: a.applicationNo, status: a.status,
        college: collegeNameOf(a), state: stateOf(a), workflowKey: a.workflowKey,
      }));
  }, [apps, inspections]);

  // Per-observer current load (how many open targets they hold).
  const load = useMemo(() => {
    const counts = Object.fromEntries(observers.map((o) => [o.id, 0]));
    Object.values(assignments).forEach((oid) => { if (counts[oid] != null) counts[oid] += 1; });
    return counts;
  }, [assignments, observers]);

  async function assign(target, observerId) {
    setBusyId(target.id);
    try {
      let createdSessionId = null;
      if (target.kind === 'app') {
        // Allocate a fresh online (self-walkthrough) session for this application.
        const created = await allocateInspection({ applicationId: target.id });
        createdSessionId = created?._id || null;
      }
      // Key the assignment by the target AND (for new allocations) by the
      // freshly-created session id, so it persists after refresh() re-renders
      // the row as a session instead of a pending application.
      setAssignments((prev) => ({
        ...prev,
        [target.id]: observerId,
        ...(createdSessionId ? { [createdSessionId]: observerId } : {}),
      }));
      const obs = observers.find((o) => o.id === observerId);
      flash(
        target.kind === 'app'
          ? `Online inspection allocated for ${target.appNo} → ${obs?.name}.`
          : `${target.sessionNo} reassigned to ${obs?.name}.`,
      );
      if (target.kind === 'app') await refresh();
    } finally {
      setBusyId(null);
    }
  }

  function addObserver(observer) {
    setObservers((prev) => [{ ...observer, id: `obs-${Date.now()}`, signedThisMonth: 0 }, ...prev]);
    setShowAdd(false);
    flash(`${observer.name} added to the virtual-observer roster.`);
  }

  const allTargets = [...sessionTargets, ...appTargets];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> {toast}
        </div>
      )}

      {/* ── Roster ── */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-base text-white">
              <Eye className="h-4 w-4 text-clinic-400" /> Virtual observer roster
            </h3>
            <p className="text-xs text-white/45">{observers.length} observers · independent remote sign-off on AI self-walkthroughs</p>
          </div>
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-clinic/30 bg-clinic/15 px-3 py-2 text-xs font-semibold text-clinic-300 transition hover:bg-clinic/25"
          >
            {showAdd ? <X className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
            {showAdd ? 'Cancel' : 'Add observer'}
          </button>
        </div>

        {showAdd && <AddObserverForm onAdd={addObserver} />}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {observers.map((o) => {
            const tone = OBSERVER_STATUS_TONE[o.status] || OBSERVER_STATUS_TONE.available;
            return (
              <div key={o.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-white/20 hover:bg-white/[0.06]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{o.name}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-white/45">
                      <MapPin className="h-3 w-3" /> {o.state}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: `${tone.dot}22`, color: tone.dot }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: tone.dot }} /> {tone.label}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {(o.specialities || []).map((s) => (
                    <span key={s} className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-white/55">
                      <Stethoscope className="h-2.5 w-2.5" /> {s}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-white/45">
                  <span>Signed this month: <strong className="text-white/80">{o.signedThisMonth}</strong></span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-clinic/15 px-2 py-0.5 font-semibold text-clinic-300">
                    <Layers className="h-3 w-3" /> {load[o.id] || 0} active
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Allocation table ── */}
      <section>
        <div className="mb-3">
          <h3 className="flex items-center gap-2 font-display text-base text-white">
            <Video className="h-4 w-4 text-clinic-400" /> Allocate observers — online inspections
          </h3>
          <p className="text-xs text-white/45">
            Assign a virtual observer to each AI self-walkthrough. Observers from the college's own state are flagged (objectivity rule).
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-12 text-sm text-white/50">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading inspection queue…
          </div>
        ) : allTargets.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center text-sm text-white/50">
            No applications are currently awaiting an observer allocation.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wider text-white/40">
                    <th className="px-4 py-3">Case</th>
                    <th className="px-4 py-3">College</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="hidden px-4 py-3 md:table-cell">Window</th>
                    <th className="px-4 py-3">Assigned observer</th>
                  </tr>
                </thead>
                <tbody>
                  {allTargets.map((t) => {
                    const assignedId = assignments[t.id];
                    const assigned = observers.find((o) => o.id === assignedId);
                    const sameState = assigned && t.state && assigned.state === t.state;
                    return (
                      <tr key={t.id} className="border-b border-white/[0.06] last:border-0 transition hover:bg-white/[0.04]">
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs font-semibold text-white">{t.sessionNo || t.appNo || '—'}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-white/45">
                            {t.kind === 'app'
                              ? <><Plus className="h-2.5 w-2.5" /> needs allocation</>
                              : <><Video className="h-2.5 w-2.5" /> {wfShort(t.workflowKey)}</>}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="max-w-[13rem] truncate text-xs font-medium text-white/85" title={t.college}>{t.college}</p>
                          {t.state && (
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-white/40">
                              <span className="rounded bg-white/[0.06] px-1 font-mono">{stateAbbr(t.state)}</span> {t.state}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-white/65">
                            {t.kind === 'app' ? <CalendarClock className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                            {t.status}
                          </span>
                        </td>
                        <td className="hidden px-4 py-3 text-[11px] text-white/55 md:table-cell">
                          {t.window?.start ? `${fmtDay(t.window.start)}–${fmtDay(t.window.end || t.window.start)}` : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <select
                              value={assignedId || ''}
                              disabled={busyId === t.id}
                              onChange={(e) => e.target.value && assign(t, e.target.value)}
                              className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1.5 text-xs text-white/90 outline-none focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 disabled:opacity-50"
                            >
                              <option value="" className="bg-navy">
                                {t.kind === 'app' ? 'Allocate & assign…' : 'Assign observer…'}
                              </option>
                              {observers.map((o) => (
                                <option key={o.id} value={o.id} className="bg-navy">
                                  {o.name} · {stateAbbr(o.state)}{o.state === t.state ? ' ⚠ same state' : ''}
                                </option>
                              ))}
                            </select>
                            {busyId === t.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-clinic-400" />}
                            {assigned && !sameState && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                            {sameState && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-coral/15 px-2 py-0.5 text-[10px] font-semibold text-coral" title="Observer is from the same state as the college — breaches the objectivity rule.">
                                <ShieldAlert className="h-3 w-3" /> same state
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function AddObserverForm({ onAdd }) {
  const [name, setName] = useState('');
  const [state, setState] = useState('');
  const [specialities, setSpecialities] = useState('');
  const [status, setStatus] = useState('available');

  const inputCls = 'w-full rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-white/90 outline-none transition focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 placeholder:text-white/30';

  function submit(e) {
    e.preventDefault();
    if (!name.trim() || !state.trim()) return;
    onAdd({
      name: name.trim(),
      state: state.trim(),
      status,
      specialities: specialities.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setName(''); setState(''); setSpecialities('');
  }

  return (
    <form onSubmit={submit} className="mb-4 rounded-2xl border border-clinic/20 bg-clinic/[0.06] p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
        <Sparkles className="h-4 w-4 text-clinic-400" /> New virtual observer
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/45">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. A. Sharma" className={inputCls} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/45">Home state</span>
          <input value={state} onChange={(e) => setState(e.target.value)} placeholder="Karnataka" className={inputCls} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-white/45">Specialities (comma-sep)</span>
          <input value={specialities} onChange={(e) => setSpecialities(e.target.value)} placeholder="Endodontics, OMFS" className={inputCls} />
        </label>
        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
            <option value="available" className="bg-navy">Available</option>
            <option value="on-review" className="bg-navy">On review</option>
            <option value="travelling" className="bg-navy">Travelling</option>
          </select>
          <button type="submit" className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-lg bg-clinic px-3 py-2 text-xs font-semibold text-white transition hover:bg-clinic-600">
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>
    </form>
  );
}
