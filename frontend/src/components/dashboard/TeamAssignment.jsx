// ──────────────────────────────────────────────────────────────────
// Inspection team assignment (Case Officer / DCI) — the Inspection
// Scheduled → AI Inspection gate. Mirrors the backend assign-team
// endpoint: ≥2 distinct assessors + 1 observer, per-member COI
// declarations, a multi-day schedule, Case-Officer approval, and the
// generated visit credentials. The live gate panel reflects exactly the
// preconditions the backend checks before an inspection can start.
//
// Demo screen: rosters are local; assign-team / assignment hit the demo
// engine which replicates the backend gateStatus(). Nothing leaves the UI.
// ──────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import {
  Users, Eye, CalendarPlus, ShieldCheck, ShieldAlert, KeyRound, CheckCircle2,
  Loader2, X, MapPin, Stethoscope, Plus, AlertTriangle, Building2, ClipboardCheck, UserCheck,
} from 'lucide-react';
import { listApplications } from '../../api/applicationApi.js';
import { assignInspectionTeam, getInspectionAssignment, getInspectionRoster } from '../../api/inspectionApi.js';
import { ASSESSOR_PANEL, VIRTUAL_OBSERVERS, stateOf, collegeNameOf, stateAbbr } from '../../lib/orgData.js';
import { WORKFLOWS } from '../../lib/data.js';

const asList = (d) => (Array.isArray(d) ? d : d?.items || d?.applications || []);
const wfShort = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';
const collegeIdOf = (app) => String(app?.collegeId?._id || app?.collegeId?.id || app?.collegeId || '');

// Applications a team can be constituted for (all map to Inspection Scheduled).
const SCHEDULABLE = ['Inspection Scheduled', 'Under Scrutiny', 'Deficiency Raised', 'Deficiency', 'Virtual Observer Assigned'];

const todayISO = () => new Date().toISOString().split('T')[0];

export default function TeamAssignment() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [toast, setToast] = useState('');

  async function refresh() {
    setLoading(true);
    const a = await listApplications().then(asList).catch(() => []);
    setApps(a);
    setLoading(false);
  }
  useEffect(() => { refresh(); /* eslint-disable-next-line */ }, []);

  function flash(msg) { setToast(msg); setTimeout(() => setToast(''), 3600); }

  const candidates = useMemo(() => apps.filter((a) => SCHEDULABLE.includes(a.status)), [apps]);
  const selected = candidates.find((a) => a._id === selectedId) || null;

  return (
    <div className="space-y-5">
      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> {toast}
        </div>
      )}

      <div>
        <h3 className="flex items-center gap-2 font-display text-base text-white">
          <Users className="h-4 w-4 text-clinic-400" /> Constitute the joint assessment team
        </h3>
        <p className="text-xs text-white/45">
          Assign ≥2 assessors + 1 observer, clear conflicts of interest, set the visit schedule and approve it.
          All gates must pass before the AI inspection can start.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-12 text-sm text-white/50">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading scheduling queue…
        </div>
      ) : candidates.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-10 text-center text-sm text-white/50">
          No applications are currently awaiting an inspection team.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          {/* Candidate list */}
          <div className="space-y-2">
            {candidates.map((a) => {
              const active = a._id === selectedId;
              return (
                <button
                  key={a._id}
                  onClick={() => setSelectedId(a._id)}
                  className={`w-full rounded-2xl border px-4 py-3 text-left transition ${active ? 'border-clinic/50 bg-clinic/15' : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.05]'}`}
                >
                  <p className="font-mono text-xs font-semibold text-white">{a.applicationNo}</p>
                  <p className="mt-0.5 max-w-full truncate text-xs font-medium text-white/80" title={collegeNameOf(a)}>{collegeNameOf(a)}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-semibold text-white/60">{wfShort(a.workflowKey)}</span>
                    {stateOf(a) && <span className="inline-flex items-center gap-1 text-white/40"><MapPin className="h-2.5 w-2.5" />{stateAbbr(stateOf(a))}</span>}
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-white/55">{a.status}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Team builder */}
          <div>
            {selected
              ? <TeamBuilder key={selected._id} app={selected} onAssigned={(msg) => { flash(msg); refresh(); }} />
              : (
                <div className="grid h-full place-items-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center text-sm text-white/45">
                  Select an application to constitute its inspection team.
                </div>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

// Theme tokens so the same builder works on the dark admin panel and the
// light per-application case file (variant="light").
function tokens(variant) {
  const dark = variant !== 'light';
  return {
    dark,
    card: dark ? 'rounded-2xl border border-white/10 bg-white/[0.03] p-4' : 'rounded-2xl border border-slate-200 bg-white p-4',
    heading: dark ? 'text-white' : 'text-navy',
    sub: dark ? 'text-white/45' : 'text-slate-500',
    body: dark ? 'text-white/80' : 'text-slate-700',
    faint: dark ? 'text-white/45' : 'text-slate-400',
    input: dark
      ? 'rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1.5 text-xs text-white/90 outline-none focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 placeholder:text-white/30'
      : 'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20 placeholder:text-slate-400',
    opt: dark ? 'bg-navy' : 'bg-white',
    memberOn: dark ? 'border-clinic/40 bg-clinic/10' : 'border-clinic-300 bg-clinic-50',
    memberOff: dark ? 'border-white/10 bg-white/[0.02] hover:border-white/20' : 'border-slate-200 bg-white hover:border-clinic-200',
    chipMuted: dark ? 'bg-white/[0.06] text-white/60' : 'bg-slate-100 text-slate-600',
    okChip: dark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-700',
    badChip: dark ? 'bg-coral/20 text-coral' : 'bg-rose-50 text-rose-600',
    warnChip: dark ? 'bg-gold/15 text-amber-300' : 'bg-amber-50 text-amber-700',
    errorBox: dark ? 'bg-coral/15 text-coral' : 'bg-rose-50 text-rose-600',
    addBtn: dark ? 'border-clinic/30 bg-clinic/15 text-clinic-300 hover:bg-clinic/25' : 'border-clinic-200 bg-clinic-50 text-clinic-700 hover:bg-clinic-100',
    removeBtn: dark ? 'border-white/10 text-white/40 hover:bg-white/[0.06] hover:text-coral' : 'border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-rose-600',
    gatesReady: dark ? 'border-emerald-500/30 bg-emerald-500/[0.07]' : 'border-emerald-200 bg-emerald-50',
    visitCred: dark ? 'bg-clinic/15 text-clinic-200' : 'bg-clinic-50 text-clinic-700',
    readyText: dark ? 'text-emerald-300' : 'text-emerald-700',
  };
}

export function TeamBuilder({ app, onAssigned, variant = 'dark' }) {
  const T = tokens(variant);
  const collegeId = collegeIdOf(app);
  const collegeState = stateOf(app);

  const [assessorIds, setAssessorIds] = useState([]);
  const [observerId, setObserverId] = useState('');
  const [schedule, setSchedule] = useState([{ date: todayISO(), scope: 'Full inspection — clinics, labs, hospital' }]);
  const [coi, setCoi] = useState({}); // userId -> { hasConflict, conflictReason }
  const [approve, setApprove] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Live roster of REAL assessor/observer users (Mongo _ids). Falls back to the
  // static demo panel when the roster endpoint isn't reachable (demo mode).
  const [assessorPanel, setAssessorPanel] = useState(ASSESSOR_PANEL);
  const [observerPanel, setObserverPanel] = useState(VIRTUAL_OBSERVERS);
  useEffect(() => {
    let alive = true;
    getInspectionRoster()
      .then((d) => {
        if (!alive) return;
        if (Array.isArray(d?.assessors) && d.assessors.length) setAssessorPanel(d.assessors);
        if (Array.isArray(d?.observers) && d.observers.length) setObserverPanel(d.observers);
      })
      .catch(() => {}); // demo mode / no backend → keep static panel
    return () => { alive = false; };
  }, []);

  // Prefill from any existing assignment on this application.
  useEffect(() => {
    let alive = true;
    getInspectionAssignment(app._id)
      .then((d) => {
        if (!alive || !d?.assignment) return;
        const a = d.assignment;
        const idOf = (x) => String(x?._id || x?.id || x || '');
        setAssessorIds((a.assessors || []).map(idOf).filter(Boolean));
        setObserverId(a.observer ? idOf(a.observer) : '');
        if (Array.isArray(a.schedule) && a.schedule.length) setSchedule(a.schedule.map((s) => ({ date: (s.date || '').split('T')[0] || todayISO(), scope: s.scope || '' })));
        setApprove(!!a.caseOfficerApproved);
        const coiMap = {};
        (a.coiDeclarations || []).forEach((c) => { if (c.hasConflict) coiMap[idOf(c.userId)] = { hasConflict: true, conflictReason: c.conflictReason }; });
        setCoi(coiMap);
        setResult({ assignment: a, gates: d.gates, visitCredentials: a.visitCredentials });
      })
      .catch(() => {}); // 404 → no assignment yet
    return () => { alive = false; };
  }, [app._id]);

  // A member conflicts if the roster says so (conflictColleges) or it was toggled.
  function autoConflict(member) {
    return Array.isArray(member?.conflictColleges) && collegeId && member.conflictColleges.includes(collegeId);
  }
  function isConflicted(userId, member) {
    return coi[userId]?.hasConflict ?? autoConflict(member);
  }
  function toggleConflict(userId, member) {
    setCoi((prev) => {
      const next = { ...prev };
      const now = isConflicted(userId, member);
      if (now) next[userId] = { hasConflict: false };
      else next[userId] = { hasConflict: true, conflictReason: 'Declared conflict of interest with this institution.' };
      return next;
    });
  }

  function toggleAssessor(id) {
    setAssessorIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const selectedMembers = useMemo(() => {
    const list = assessorPanel.filter((m) => assessorIds.includes(m.id)).map((m) => ({ ...m, role: 'assessor' }));
    const obs = observerPanel.find((o) => o.id === observerId);
    if (obs) list.push({ ...obs, role: 'observer' });
    return list;
  }, [assessorIds, observerId, assessorPanel, observerPanel]);

  const anyConflict = selectedMembers.some((m) => isConflicted(m.id, m));
  const teamComplete = assessorIds.length >= 2 && !!observerId;
  const scheduled = schedule.some((d) => d.date);
  const canSubmit = teamComplete && scheduled && !anyConflict && !busy;

  // Once the team is assigned AND the schedule is approved (visit credentials
  // issued), the panel locks so the constituted team can't be silently changed.
  // A super-user can explicitly unlock to reassign.
  const [unlocked, setUnlocked] = useState(false);
  const approvedLock = !!(result?.gates?.caseOfficerApproved || result?.visitCredentials);
  const locked = approvedLock && !unlocked;

  function updateScheduleDay(i, patch) {
    setSchedule((prev) => prev.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  }
  function addScheduleDay() { setSchedule((prev) => [...prev, { date: todayISO(), scope: '' }]); }
  function removeScheduleDay(i) { setSchedule((prev) => prev.filter((_, idx) => idx !== i)); }

  async function submit() {
    setError('');
    if (assessorIds.length < 2) { setError('Assign at least 2 distinct assessors.'); return; }
    if (!observerId) { setError('Assign 1 observer.'); return; }
    if (!scheduled) { setError('Add at least one inspection date.'); return; }
    if (anyConflict) { setError('A selected member has a conflict of interest — remove or reassign them.'); return; }
    setBusy(true);
    try {
      const coiPayload = selectedMembers
        .filter((m) => isConflicted(m.id, m))
        .map((m) => ({ userId: m.id, hasConflict: true, conflictReason: coi[m.id]?.conflictReason }));
      const res = await assignInspectionTeam(app._id, {
        assessorIds,
        observerId,
        schedule: schedule.filter((d) => d.date).map((d) => ({ date: new Date(d.date).toISOString(), scope: d.scope })),
        coi: coiPayload,
        approveSchedule: approve,
      });
      setResult(res);
      setUnlocked(false);
      onAssigned(res.gates?.ready
        ? `Team assigned & schedule approved for ${app.applicationNo} — inspection can start.`
        : `Team assigned for ${app.applicationNo}.`);
    } catch (err) {
      setError(err?.payload?.message || err?.message || 'Failed to assign the team.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className={T.card}>
        <div className={`flex items-center gap-2 text-sm font-semibold ${T.heading}`}>
          <Building2 className="h-4 w-4 text-clinic-400" /> {collegeNameOf(app)}
          <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-medium ${T.chipMuted}`}>{wfShort(app.workflowKey)} · {app.status}</span>
        </div>
      </div>

      {/* Assessors */}
      <div className={T.card}>
        <div className="mb-3 flex items-center justify-between">
          <h4 className={`flex items-center gap-2 text-sm font-semibold ${T.heading}`}><UserCheck className="h-4 w-4 text-clinic-400" /> Assessors</h4>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${assessorIds.length >= 2 ? T.okChip : T.badChip}`}>
            {assessorIds.length} selected · need ≥2
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {assessorPanel.map((m) => {
            const checked = assessorIds.includes(m.id);
            const conflict = checked && isConflicted(m.id, m);
            const sameState = collegeState && m.state === collegeState;
            return (
              <label key={m.id} className={`flex items-start gap-2 rounded-xl border px-3 py-2 transition ${locked ? 'cursor-not-allowed' : 'cursor-pointer'} ${checked ? T.memberOn : T.memberOff} ${!m.available ? 'opacity-60' : ''}`}>
                <input type="checkbox" checked={checked} disabled={locked} onChange={() => toggleAssessor(m.id)} className="mt-0.5 accent-clinic" />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-xs font-semibold ${T.heading}`}>{m.name}</p>
                  <p className={`mt-0.5 flex flex-wrap items-center gap-1 text-[10px] ${T.sub}`}>
                    <MapPin className="h-2.5 w-2.5" />{stateAbbr(m.state)}
                    {(m.specialities || []).slice(0, 2).map((s) => (
                      <span key={s} className={`inline-flex items-center gap-0.5 rounded px-1 ${T.chipMuted}`}><Stethoscope className="h-2.5 w-2.5" />{s}</span>
                    ))}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {!m.available && <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${T.warnChip}`}>unavailable</span>}
                    {sameState && <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${T.badChip}`}>same state</span>}
                    {checked && (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={(e) => { e.preventDefault(); if (!locked) toggleConflict(m.id, m); }}
                        className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold disabled:opacity-60 ${conflict ? T.badChip : T.okChip}`}
                      >
                        {conflict ? <ShieldAlert className="h-2.5 w-2.5" /> : <ShieldCheck className="h-2.5 w-2.5" />}
                        {conflict ? 'COI declared' : 'no COI'}
                      </button>
                    )}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Observer */}
      <div className={T.card}>
        <h4 className={`mb-3 flex items-center gap-2 text-sm font-semibold ${T.heading}`}><Eye className="h-4 w-4 text-clinic-400" /> Observer</h4>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={observerId}
            disabled={locked}
            onChange={(e) => setObserverId(e.target.value)}
            className={`${T.input} disabled:opacity-60`}
          >
            <option value="" className={T.opt}>Select an observer…</option>
            {observerPanel.map((o) => (
              <option key={o.id} value={o.id} className={T.opt}>
                {o.name} · {stateAbbr(o.state)}{collegeState && o.state === collegeState ? ' ⚠ same state' : ''}
              </option>
            ))}
          </select>
          {observerId && (() => {
            const o = observerPanel.find((x) => x.id === observerId);
            const conflict = isConflicted(observerId, o);
            return (
              <button
                type="button"
                disabled={locked}
                onClick={() => { if (!locked) toggleConflict(observerId, o); }}
                className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold disabled:opacity-60 ${conflict ? T.badChip : T.okChip}`}
              >
                {conflict ? <ShieldAlert className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
                {conflict ? 'COI declared' : 'no COI'}
              </button>
            );
          })()}
        </div>
      </div>

      {/* Schedule */}
      <div className={T.card}>
        <div className="mb-3 flex items-center justify-between">
          <h4 className={`flex items-center gap-2 text-sm font-semibold ${T.heading}`}><CalendarPlus className="h-4 w-4 text-clinic-400" /> Visit schedule (multi-day)</h4>
          {!locked && (
            <button onClick={addScheduleDay} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${T.addBtn}`}>
              <Plus className="h-3 w-3" /> Add day
            </button>
          )}
        </div>
        <div className="space-y-2">
          {schedule.map((d, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={d.date}
                disabled={locked}
                onChange={(e) => updateScheduleDay(i, { date: e.target.value })}
                className={`${T.input} disabled:opacity-60`}
              />
              <input
                type="text"
                value={d.scope}
                disabled={locked}
                onChange={(e) => updateScheduleDay(i, { scope: e.target.value })}
                placeholder="Scope (e.g. clinics + hospital)"
                className={`min-w-[12rem] flex-1 ${T.input} disabled:opacity-60`}
              />
              {!locked && schedule.length > 1 && (
                <button onClick={() => removeScheduleDay(i)} className={`rounded-lg border p-1.5 transition ${T.removeBtn}`}>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Approve + submit */}
      <div className={T.card}>
        <label className={`flex items-center gap-2 text-xs font-medium ${locked ? 'cursor-not-allowed' : 'cursor-pointer'} ${T.body}`}>
          <input type="checkbox" checked={approve} disabled={locked} onChange={(e) => setApprove(e.target.checked)} className="accent-clinic" />
          <ClipboardCheck className="h-4 w-4 text-clinic-400" /> Case Officer approves this team &amp; schedule (issues visit credentials)
        </label>
        {anyConflict && (
          <p className={`mt-3 flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-medium ${T.errorBox}`}>
            <AlertTriangle className="h-3.5 w-3.5" /> A selected member has a declared conflict of interest. Remove or reassign before the team can be confirmed.
          </p>
        )}
        {error && (
          <p className={`mt-3 flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-medium ${T.errorBox}`}>
            <AlertTriangle className="h-3.5 w-3.5" /> {error}
          </p>
        )}
        <div className="mt-3">
          {locked ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${T.okChip}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> Team assigned &amp; locked
              </span>
              <button
                type="button"
                onClick={() => setUnlocked(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${T.removeBtn}`}
              >
                <Users className="h-3.5 w-3.5" /> Unlock to reassign
              </button>
            </div>
          ) : (
            <button
              disabled={!canSubmit}
              onClick={submit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-xs font-semibold text-white shadow disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Users className="h-3.5 w-3.5" />} Assign team
            </button>
          )}
        </div>
      </div>

      {result?.gates && <GatesPanel gates={result.gates} visitCredentials={result.visitCredentials} T={T} />}
    </div>
  );
}

function GatesPanel({ gates, visitCredentials, T = tokens('dark') }) {
  const rows = [
    { key: 'teamComplete', label: '≥2 assessors + 1 observer' },
    { key: 'coiClear', label: 'No conflict of interest' },
    { key: 'scheduled', label: 'Schedule set' },
    { key: 'caseOfficerApproved', label: 'Case Officer approved' },
  ];
  return (
    <div className={`rounded-2xl border p-4 ${gates.ready ? T.gatesReady : `${T.card}`}`}>
      <h4 className={`mb-3 flex items-center gap-2 text-sm font-semibold ${T.heading}`}>
        <ShieldCheck className="h-4 w-4 text-clinic-400" /> Start-of-inspection gates
      </h4>
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2 text-xs">
            {gates[r.key]
              ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
              : <X className="h-4 w-4 flex-shrink-0 text-rose-500" />}
            <span className={gates[r.key] ? T.body : T.sub}>{r.label}</span>
          </div>
        ))}
      </div>
      {visitCredentials && (
        <div className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${T.visitCred}`}>
          <KeyRound className="h-3.5 w-3.5" /> Visit credentials: <span className="font-mono">{visitCredentials}</span>
        </div>
      )}
      <p className={`mt-3 text-[11px] font-medium ${gates.ready ? T.readyText : T.sub}`}>
        {gates.ready
          ? '✓ All gates passed — the AI inspection can be started.'
          : 'AI inspection is blocked until every gate passes.'}
      </p>
    </div>
  );
}
