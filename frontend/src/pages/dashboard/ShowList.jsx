import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import * as Icons from '../../lib/icons.js';
import {
  Sparkles, Loader2, ClipboardList, Check, X, Eye, Send, Copy,
  CheckCircle2, AlertTriangle, ArrowRight, ListChecks, FileBadge,
  BadgeCheck, MapPin, CalendarRange, UserCheck, ShieldAlert,
} from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { COLLEGES, WORKFLOWS } from '../../lib/data.js';
import {
  generateShowList, EVIDENCE_TYPES, COLLEGE_HISTORY, DECISION_OUTCOMES,
  evaluateGeoCompliance,
} from '../../lib/regulatory.js';
import { listApplications } from '../../api/applicationApi.js';
import { listInspections } from '../../api/inspectionApi.js';
import { useAuth } from '../../context/AuthContext.jsx';

// Rotating fake "AI generating" status lines.
const GEN_STEPS = [
  'Reading proforma claims…',
  'Scaling Annexure-II minimums to intake…',
  'Cross-checking Reg 6(2) geo gates…',
  'Sequencing walkthrough route…',
];

const STATUS_META = {
  pending: { label: 'Pending', chip: 'border-slate-200 bg-slate-100 text-slate-500' },
  shown: { label: 'Shown', chip: 'border-clinic-200 bg-clinic-50 text-clinic-700' },
  verified: { label: 'Verified', chip: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  missing: { label: 'Missing', chip: 'border-red-200 bg-red-50 text-red-600' },
};

const OWNER_ROLES = ['college', 'applicant'];
const FLAGGED_ZONE = 'Previously flagged — must demonstrate rectification';

const normIntake = (v) => (Number(v) >= 100 ? 100 : 50);
const asList = (d) => (Array.isArray(d) ? d : d?.items || d?.applications || []);
const openDefs = (defs = []) => defs.filter((d) => !['Resolved', 'cured'].includes(d.status));
const appCollegeId = (a) =>
  a?.collegeId?._id || a?.collegeId?.id || (typeof a?.collegeId === 'string' ? a.collegeId : null);
const wfShort = (key) => WORKFLOWS.find((w) => w.key === key)?.short || key || '—';
const fmtDay = (iso, withYear = false) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', ...(withYear ? { year: 'numeric' } : {}) }) : null;

function OutcomePill({ outcome }) {
  const meta = outcome && DECISION_OUTCOMES[outcome];
  if (!meta) return null;
  return (
    <span
      className="pill border"
      style={{ color: meta.color, borderColor: `${meta.color}40`, background: `${meta.color}12` }}
      title={meta.desc}
    >
      {meta.label}
    </span>
  );
}

/** 2-3 compact stat chips: open deficiencies · geo gate · critical items. */
function StatChips({ ctx, zones }) {
  if (!ctx) return null;
  const open = openDefs(ctx.deficiencies).length;
  const geo = evaluateGeoCompliance(ctx.attachment);
  const criticals = zones ? zones.flatMap((z) => z.items).filter((i) => i.critical).length : null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`pill border ${open ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
        {open ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
        {open ? `${open} open deficienc${open === 1 ? 'y' : 'ies'}` : 'No open deficiencies'}
      </span>
      <span
        className={`pill border ${geo.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-600'}`}
        title={geo.reason}
      >
        <MapPin className="h-3 w-3" />
        {geo.ok ? `Geo ${geo.rule} verified` : geo.reason}
      </span>
      {criticals != null && (
        <span className="pill border border-coral/30 bg-coral/10 text-coral-dark">
          <ShieldAlert className="h-3 w-3" /> {criticals} critical items
        </span>
      )}
    </div>
  );
}

export default function ShowList() {
  const { applicationId } = useParams();
  const { user } = useAuth();
  const role = user?.role;
  const isOwner = OWNER_ROLES.includes(role);

  // ── Data from the (demo) API — auto-scoped per role ──────────────
  const [apps, setApps] = useState([]);
  const [appsLoading, setAppsLoading] = useState(true);
  const [inspections, setInspections] = useState([]);
  const [inspReady, setInspReady] = useState(false);

  // Owner (college/applicant): locked to their own portfolio.
  const [selectedAppId, setSelectedAppId] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);

  // Staff: free pickers.
  const [collegeId, setCollegeId] = useState(COLLEGES[0].id);
  const [workflowKey, setWorkflowKey] = useState('WORKFLOW_1_NEW_COLLEGE_FIRST_PG');
  const [intake, setIntake] = useState(normIntake(COLLEGES[0].intake));

  const [generating, setGenerating] = useState(false);
  const [genStep, setGenStep] = useState(0);
  const [genCtx, setGenCtx] = useState(null); // { collegeName, attachment, deficiencies, app, workflowKey, intake }
  const [zones, setZones] = useState(null);
  const [statuses, setStatuses] = useState({});
  const [toast, setToast] = useState('');
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // ── Load role-scoped applications (+ inspections for owners) ─────
  useEffect(() => {
    let alive = true;
    setAppsLoading(true);
    listApplications()
      .then((d) => { if (alive) setApps(asList(d)); })
      .catch(() => { if (alive) setApps([]); })
      .finally(() => { if (alive) setAppsLoading(false); });
    if (isOwner) {
      listInspections()
        .then((d) => { if (alive) setInspections(asList(d)); })
        .catch(() => { if (alive) setInspections([]); })
        .finally(() => { if (alive) setInspReady(true); });
    }
    return () => { alive = false; };
  }, [isOwner]);

  // Owner: pick the "active" application (deep-link wins if it's theirs).
  // A show-list is issued once an inspection window is allocated, so the
  // application bound to an inspection session takes priority.
  useEffect(() => {
    if (!isOwner || !apps.length || !inspReady) return;
    const fromLink = applicationId
      ? apps.find((a) => a._id === applicationId || a.applicationNo === applicationId)
      : null;
    const issued = apps.find((a) => inspections.some((s) => s.applicationId?._id === a._id));
    const active = apps.find((a) => !['Approved', 'Rejected'].includes(a.status));
    setSelectedAppId((prev) => prev || (fromLink || issued || active || apps[0])._id);
  }, [isOwner, apps, applicationId, inspReady, inspections]);

  const ownerApp = useMemo(
    () => (isOwner ? apps.find((a) => a._id === selectedAppId) || null : null),
    [isOwner, apps, selectedAppId],
  );
  const ownerInspection = useMemo(
    () => (ownerApp ? inspections.find((s) => s.applicationId?._id === ownerApp._id) || null : null),
    [ownerApp, inspections],
  );

  // Staff deep-link: resolve against the scoped application list (not COLLEGE_HISTORY).
  const linked = useMemo(
    () => (!isOwner && applicationId
      ? apps.find((a) => a._id === applicationId || a.applicationNo === applicationId) || null
      : null),
    [isOwner, apps, applicationId],
  );

  const college = COLLEGES.find((c) => c.id === collegeId) || COLLEGES[0];

  const contextForApp = (app) => {
    const cid = appCollegeId(app);
    return {
      app,
      collegeName: app?.collegeId?.name || COLLEGES.find((c) => c.id === cid)?.name,
      attachment: COLLEGE_HISTORY[cid]?.attachment,
      deficiencies: app?.deficiencies || [],
    };
  };

  /** Staff context: chosen college's attachment + open deficiencies of its latest application. */
  function staffContext(cid) {
    const latest = apps
      .filter((a) => appCollegeId(a) === cid)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0];
    const c = COLLEGES.find((x) => x.id === cid);
    return {
      app: latest || null,
      collegeName: c?.name || latest?.collegeId?.name,
      attachment: COLLEGE_HISTORY[cid]?.attachment,
      deficiencies: latest?.deficiencies || [],
    };
  }

  function generate(wfKey, seats, ctx) {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setZones(null);
    setStatuses({});
    setToast('');
    setAcknowledged(false);
    setGenCtx({ ...ctx, workflowKey: wfKey, intake: seats });
    setGenerating(true);
    setGenStep(0);
    GEN_STEPS.forEach((_, i) => {
      if (i > 0) timers.current.push(setTimeout(() => setGenStep(i), i * 260));
    });
    timers.current.push(setTimeout(() => {
      setZones(generateShowList(wfKey, seats, {
        collegeName: ctx.collegeName,
        attachment: ctx.attachment,
        deficiencies: ctx.deficiencies,
      }));
      setGenerating(false);
    }, 900));
  }

  // Owner: auto-generate the issued list the moment their application resolves.
  useEffect(() => {
    if (!isOwner || !ownerApp) return;
    generate(ownerApp.workflowKey, normIntake(ownerApp.proposedIntake), contextForApp(ownerApp));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner, ownerApp?._id]);

  // Staff deep-link: align pickers with the linked application and auto-generate.
  useEffect(() => {
    if (!linked) return;
    const cid = appCollegeId(linked);
    if (cid && COLLEGES.some((c) => c.id === cid)) setCollegeId(cid);
    if (linked.workflowKey) setWorkflowKey(linked.workflowKey);
    setIntake(normIntake(linked.proposedIntake));
    generate(linked.workflowKey, normIntake(linked.proposedIntake), contextForApp(linked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked?._id]);

  function onCollegeChange(id) {
    setCollegeId(id);
    const c = COLLEGES.find((x) => x.id === id);
    if (c) setIntake(normIntake(c.intake));
  }

  function onStaffGenerate() {
    generate(workflowKey, intake, staffContext(collegeId));
  }

  function setItemStatus(key, status) {
    setStatuses((s) => ({ ...s, [key]: status }));
  }

  function flash(msg) {
    setToast(msg);
    timers.current.push(setTimeout(() => setToast(''), 2600));
  }

  // ── Derived progress ────────────────────────────────────────────────
  const allItems = useMemo(() => (zones ? zones.flatMap((z) => z.items) : []), [zones]);
  const counts = useMemo(() => {
    const st = (i) => statuses[i.key] || 'pending';
    const verified = allItems.filter((i) => st(i) === 'verified').length;
    const missing = allItems.filter((i) => st(i) === 'missing').length;
    const criticals = allItems.filter((i) => i.critical);
    const criticalMissing = criticals.filter((i) => st(i) === 'missing').length;
    const criticalVerified = criticals.filter((i) => st(i) === 'verified').length;
    return { total: allItems.length, verified, missing, criticalMissing, criticalTotal: criticals.length, criticalVerified };
  }, [allItems, statuses]);

  const verdict = !zones ? null
    : counts.criticalMissing > 0
      ? { label: 'Deficient — memo will be drafted', cls: 'border-red-200 bg-red-50 text-red-600', icon: AlertTriangle }
      : counts.criticalVerified === counts.criticalTotal && counts.criticalTotal > 0
        ? { label: 'On track — Recommended', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700', icon: CheckCircle2 }
        : { label: 'In progress', cls: 'border-clinic-200 bg-clinic-50 text-clinic-700', icon: Loader2 };

  // Running order numbers across zones (the show-list is one continuous script).
  const zoneOffsets = useMemo(() => {
    let acc = 0;
    return (zones || []).map((z) => { const o = acc; acc += z.items.length; return o; });
  }, [zones]);

  function copyChecklist() {
    if (!zones) return;
    let n = 0;
    const lines = [
      `AI SHOW-LIST — ${genCtx?.collegeName || 'College'} · ${wfShort(genCtx?.workflowKey)} · intake ${genCtx?.intake}`,
      ''.padEnd(64, '─'),
      ...zones.flatMap((z) => [
        `■ ${z.zone}`,
        ...z.items.map((i) => {
          n += 1;
          const ev = EVIDENCE_TYPES[i.evidence]?.label || i.evidence;
          return `  ${String(n).padStart(2, '0')}. [ ] ${i.label} (min ${i.min} · ${i.clause} · ${ev}${i.critical ? ' · CRITICAL' : ''})`;
        }),
      ]),
    ];
    const text = lines.join('\n');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => flash('Checklist copied to clipboard.'),
        () => flash('Could not access the clipboard.'),
      );
    } else flash('Clipboard not available in this browser.');
  }

  return (
    <div>
      <PageTitle
        title="AI Show-List"
        subtitle={isOwner
          ? 'The to-show list issued to your institution — every zone, item and Annexure-II minimum your faculty must show on camera.'
          : "The virtual observer's script — every zone, item and Annexure-II minimum the faculty must show on camera."}
      />

      {/* ════ OWNER (college / applicant) — locked issuance, no pickers ════ */}
      {isOwner && (
        <>
          {appsLoading && (
            <div className="glass-card flex items-center justify-center gap-3 px-8 py-14 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-clinic-600" /> Fetching your issued show-list…
            </div>
          )}

          {!appsLoading && !apps.length && (
            <div className="glass-card flex flex-col items-center gap-3 px-8 py-14 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-clinic-50 text-clinic-600"><ClipboardList className="h-5 w-5" /></span>
              <p className="text-sm font-semibold text-navy">No applications on file</p>
              <p className="max-w-md text-sm text-slate-500">A show-list is issued against an application once an inspection window is allocated. Create or submit an application first.</p>
            </div>
          )}

          {ownerApp && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="glass-card mb-5 overflow-hidden"
            >
              {/* Official issuance banner */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gold/30 bg-gradient-to-r from-clinic-50/70 via-white to-amber-50/60 px-5 py-4">
                <div className="min-w-0">
                  <span className="eyebrow-gold mb-2"><FileBadge className="h-3 w-3" /> Issued Show-List</span>
                  <h2 className="font-display text-lg text-navy">
                    Issued to {genCtx?.collegeName || ownerApp.collegeId?.name || 'your institution'}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                    <span className="pill bg-slate-100 font-mono text-slate-600">{ownerApp.applicationNo}</span>
                    <span className="pill-clinic">{wfShort(ownerApp.workflowKey)}</span>
                    <span className="pill bg-azure/10 font-semibold text-azure-dark">intake {ownerApp.proposedIntake}</span>
                    <OutcomePill outcome={ownerApp.decisionOutcome} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-clinic-600" /> Dr. Nandita Rao (Virtual Observer)
                    </span>
                    {ownerInspection?.window?.start && (
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarRange className="h-3.5 w-3.5 text-clinic-600" />
                        Walkthrough window {fmtDay(ownerInspection.window.start)} – {fmtDay(ownerInspection.window.end || ownerInspection.window.start, true)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Compact selector — only the owner's OWN applications */}
                {apps.length > 1 && (
                  <label className="block w-full sm:w-72">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">My applications</span>
                    <select
                      value={selectedAppId}
                      onChange={(e) => setSelectedAppId(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20"
                    >
                      {apps.map((a) => (
                        <option key={a._id} value={a._id}>{a.applicationNo} · {a.purpose}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              {/* Stat chips */}
              <div className="px-5 py-3">
                <StatChips ctx={genCtx} zones={zones} />
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* ════ STAFF — pickers + deep-link banner ════ */}
      {!isOwner && (
        <>
          {linked && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-clinic-200 bg-clinic-50/70 px-3 py-2.5 text-sm text-clinic-700">
              <FileBadge className="h-4 w-4 flex-shrink-0" />
              <span>
                Generated for application <span className="font-mono font-semibold text-navy">{linked.applicationNo}</span>
                {' — '}{linked.purpose}
              </span>
              <OutcomePill outcome={linked.decisionOutcome} />
            </div>
          )}

          {/* Controls bar */}
          <div className="glass-card mb-5 p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-clinic-50 text-clinic-600"><ListChecks className="h-4 w-4" /></span>
              <div>
                <p className="text-sm font-semibold text-navy">Compose the to-show list</p>
                <p className="text-xs text-slate-500">Pick the college, workflow and intake — the AI scales every minimum, pulls the college's open deficiencies and sequences the camera route.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-[2fr_1.5fr_1fr_auto] sm:items-end">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">College</span>
                <select value={collegeId} onChange={(e) => onCollegeChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20">
                  {COLLEGES.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.city}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Workflow</span>
                <select value={workflowKey} onChange={(e) => setWorkflowKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20">
                  {WORKFLOWS.map((w) => <option key={w.key} value={w.key}>{w.short}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Intake</span>
                <select value={intake} onChange={(e) => setIntake(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20">
                  <option value={50}>50 seats</option>
                  <option value={100}>100 seats</option>
                </select>
              </label>
              <button onClick={onStaffGenerate} disabled={generating} className="btn-primary px-4 py-2.5">
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate Show-List ✨
              </button>
            </div>
            {/* Context stat chips for the generated college */}
            {genCtx && !generating && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <StatChips ctx={genCtx} zones={zones} />
              </div>
            )}
          </div>
        </>
      )}

      {/* ── Generating state ── */}
      {generating && (
        <div className="glass-card flex flex-col items-center justify-center gap-3 px-8 py-14 text-center">
          <div className="relative h-11 w-11">
            <span className="absolute inset-0 rounded-full border-2 border-clinic-100" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-clinic-500" />
            <span className="absolute inset-[5px] animate-spin rounded-full border-2 border-transparent border-t-azure/60" style={{ animationDirection: 'reverse', animationDuration: '0.9s' }} />
          </div>
          <p className="text-sm font-semibold text-navy">AI is drafting the show-list</p>
          <p className="text-sm text-slate-500" key={genStep} style={{ animation: 'pulse 1.2s ease-in-out infinite' }}>
            {GEN_STEPS[genStep]}
          </p>
        </div>
      )}

      {/* ── Empty hero (staff, before first generation) ── */}
      {!isOwner && !generating && !zones && (
        <div className="glass-card overflow-hidden p-8">
          <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
            <div>
              <span className="eyebrow-clinic mb-3"><Sparkles className="h-3 w-3" /> Virtual Observer</span>
              <h2 className="font-display text-xl text-navy sm:text-2xl">What is a show-list?</h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
                The virtual observer's script: every zone, item and minimum the faculty must show on camera —
                generated from the workflow, intake and Annexure-II minimums. The college receives it before the
                walkthrough window opens, so nothing is "forgotten" off-camera.
              </p>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-600">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" /> Minimums scale automatically between 50- and 100-seat proformas.</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" /> Open deficiencies become a re-verification zone the camera cannot skip.</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" /> Critical items gate the provisional verdict — miss one and a memo is drafted.</li>
              </ul>
            </div>
            {/* Ghost preview — skeleton bars */}
            <div className="card-denta space-y-4 bg-slate-50/60" aria-hidden="true">
              {[3, 2, 3].map((rows, gi) => (
                <div key={gi}>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="h-6 w-6 animate-pulse rounded-lg bg-clinic-100" />
                    <div className="h-3 w-28 animate-pulse rounded-full bg-slate-200" />
                  </div>
                  <div className="space-y-2">
                    {Array.from({ length: rows }).map((_, ri) => (
                      <div key={ri} className="flex items-center gap-2">
                        <div className="h-2.5 flex-1 animate-pulse rounded-full bg-slate-200" style={{ animationDelay: `${(gi * 3 + ri) * 120}ms` }} />
                        <div className="h-4 w-12 animate-pulse rounded-full bg-clinic-100" />
                        <div className="h-4 w-9 animate-pulse rounded-full bg-emerald-100" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Generated list ── */}
      {!generating && zones && (
        <div className="space-y-4">
          {/* Sticky progress summary */}
          <div className="glass-card sticky top-2 z-20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
                <span className="font-display text-navy">{genCtx?.collegeName || 'College'}</span>
                <span className="pill-clinic capitalize">{wfShort(genCtx?.workflowKey)}</span>
                <span className="pill bg-slate-100 text-slate-600">Intake {genCtx?.intake}</span>
                <span className="text-slate-500"><strong className="text-navy">{counts.total}</strong> items</span>
                <span className="text-emerald-600"><strong>{counts.verified}</strong> verified</span>
                <span className="text-red-500"><strong>{counts.missing}</strong> missing</span>
                <span className="text-slate-500"><strong className={counts.criticalMissing ? 'text-red-500' : 'text-navy'}>{counts.criticalMissing}</strong> critical missing</span>
              </div>
              {verdict && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${verdict.cls}`}>
                  <verdict.icon className="h-3.5 w-3.5" /> {verdict.label}
                </span>
              )}
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-500"
                style={{ width: `${counts.total ? Math.round((counts.verified / counts.total) * 100) : 0}%` }}
              />
            </div>
          </div>

          {/* Zone cards */}
          {zones.map((zone, zi) => {
            const flagged = zone.zone === FLAGGED_ZONE || zone.icon === 'AlertTriangle';
            const ZoneIcon = flagged ? AlertTriangle : (Icons[zone.icon] || Icons.MapPin);
            const zoneVerified = zone.items.filter((i) => (statuses[i.key] || 'pending') === 'verified').length;
            return (
              <motion.div
                key={zone.zone}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: zi * 0.07 }}
                className={flagged
                  ? 'rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-50 to-red-50/50 p-5 shadow-sm ring-1 ring-amber-200/60'
                  : 'glass-card p-5'}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`grid h-9 w-9 place-items-center rounded-xl ${flagged
                      ? 'bg-gradient-to-br from-amber-100 to-red-100 text-amber-700'
                      : 'bg-gradient-to-br from-clinic-50 to-azure/10 text-clinic-600'}`}>
                      <ZoneIcon className="h-[18px] w-[18px]" />
                    </span>
                    <div>
                      <h3 className={`font-display text-base ${flagged ? 'text-amber-900' : 'text-navy'}`}>{zone.zone}</h3>
                      <p className={`text-[11px] ${flagged ? 'text-amber-700' : 'text-slate-400'}`}>
                        {flagged
                          ? `${zone.items.length} previously flagged items — the camera must prove each is rectified`
                          : `${zone.items.length} items on the camera route`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {flagged && (
                      <span className="pill bg-red-50 font-bold tracking-wide text-red-600 ring-1 ring-inset ring-red-200">
                        <ShieldAlert className="h-3 w-3" /> RE-VERIFICATION
                      </span>
                    )}
                    <span className={`pill ${flagged ? 'bg-amber-100/80 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{zoneVerified}/{zone.items.length} verified</span>
                  </div>
                </div>

                <div className={`divide-y ${flagged ? 'divide-amber-200/60' : 'divide-slate-100'}`}>
                  {zone.items.map((item, ii) => {
                    const status = statuses[item.key] || 'pending';
                    const meta = STATUS_META[status];
                    const ev = EVIDENCE_TYPES[item.evidence];
                    const EvIcon = (ev && Icons[ev.icon]) || Eye;
                    return (
                      <motion.div
                        key={item.key}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25, delay: zi * 0.07 + ii * 0.035 }}
                        className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 ${status === 'missing' ? 'bg-red-50/40' : ''}`}
                      >
                        <span className={`grid h-6 w-6 flex-shrink-0 place-items-center rounded-md font-mono text-[11px] font-semibold ${flagged ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                          {String(zoneOffsets[zi] + ii + 1).padStart(2, '0')}
                        </span>
                        <p className="min-w-0 flex-1 basis-64 text-sm text-slate-700">{item.label}</p>

                        <span className="pill bg-azure/10 font-mono text-azure-dark">min {item.min}</span>
                        <span className="pill bg-slate-100 font-mono text-[10px] tracking-tight text-slate-500" title="Regulation clause">{item.clause}</span>
                        {ev && (
                          <span className="pill border border-clinic-100 bg-clinic-50/70 text-clinic-700" title={ev.hint}>
                            <EvIcon className="h-3 w-3" /> {ev.label}
                          </span>
                        )}
                        {item.critical && (
                          <span className="pill bg-red-50 font-bold tracking-wide text-red-600 ring-1 ring-inset ring-red-200">CRITICAL</span>
                        )}

                        {/* Status cycle controls */}
                        <span className="ml-auto flex items-center gap-1.5">
                          {status === 'pending' && (
                            <button
                              onClick={() => setItemStatus(item.key, 'shown')}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:bg-slate-50 ${meta.chip}`}
                              title="Mark as shown on camera"
                            >
                              <Eye className="h-3 w-3" /> Pending — mark shown
                            </button>
                          )}
                          {status === 'shown' && (
                            <>
                              <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${meta.chip}`}>
                                <Eye className="h-3 w-3" /> Shown
                              </span>
                              <button onClick={() => setItemStatus(item.key, 'verified')}
                                className="grid h-6 w-6 place-items-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition hover:bg-emerald-100" title="AI verified — count & condition met">
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button onClick={() => setItemStatus(item.key, 'missing')}
                                className="grid h-6 w-6 place-items-center rounded-lg border border-red-200 bg-red-50 text-red-500 transition hover:bg-red-100" title="Missing / below minimum">
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                          {(status === 'verified' || status === 'missing') && (
                            <button
                              onClick={() => setItemStatus(item.key, 'pending')}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:opacity-80 ${meta.chip}`}
                              title="Click to reset to pending"
                            >
                              {status === 'verified' ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {meta.label}
                            </button>
                          )}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}

          {/* ── Action footer ── */}
          <div className="glass-card flex flex-wrap items-center gap-3 p-4">
            {isOwner ? (
              <>
                <Link to={ownerInspection ? `/walkthrough?session=${ownerInspection._id}` : '/walkthrough'} className="btn-primary">
                  Start AI walkthrough <ArrowRight className="h-4 w-4" />
                </Link>
                {!acknowledged ? (
                  <button
                    onClick={() => {
                      setAcknowledged(true);
                      flash('Receipt acknowledged — logged against your case file.');
                    }}
                    className="btn-secondary"
                  >
                    <BadgeCheck className="h-4 w-4" /> Acknowledge receipt
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Receipt acknowledged
                    {ownerApp?.applicationNo ? ` · ${ownerApp.applicationNo}` : ''}
                  </span>
                )}
                <button onClick={copyChecklist} className="btn-secondary">
                  <Copy className="h-4 w-4" /> Copy as checklist
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => flash(`Show-list issued to ${genCtx?.collegeName || college.name} — it appears in their portal before the walkthrough window opens.`)}
                  className="btn-primary"
                >
                  <Send className="h-4 w-4" /> Issue to college
                </button>
                <button onClick={copyChecklist} className="btn-secondary">
                  <Copy className="h-4 w-4" /> Copy as checklist
                </button>
                <Link to="/walkthrough" className="btn-secondary">
                  Start AI walkthrough <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
            {toast && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                <CheckCircle2 className="h-4 w-4" /> {toast}
              </span>
            )}
            <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-slate-400 sm:inline-flex">
              <ClipboardList className="h-3.5 w-3.5" /> Dummy data — no submission leaves this screen.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
