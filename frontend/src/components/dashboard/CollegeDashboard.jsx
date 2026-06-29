// ──────────────────────────────────────────────────────────────────
// CollegeDashboard — the dental college's OWN command centre.
// A premium, role-scoped surface for the institution behind user.collegeId:
//   · a hero institution card (status, intake/cap, geo-compliance, cert
//     validity pills) sourced from COLLEGES + COLLEGE_HISTORY;
//   · "My active cases"      — their applications, stage + SLA D-countdown
//                              + DARB outcome badge;
//   · "My walkthrough"       — Awaiting/Scheduled inspections with window +
//                              links to the issued show-list / recorder;
//   · "Open deficiencies to cure" — flattened open deficiencies w/ clause
//                              + severity;
//   · a compact InspectionCalendar(applications, inspections).
//
// Every field is read DEFENSIVELY — collegeId may be an object / string /
// null; sla / decisionOutcome / window may be absent. Never renders
// undefined / NaN. Works against the demo engine AND the real backend.
// ──────────────────────────────────────────────────────────────────
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, MapPin, ShieldCheck, ShieldAlert, FileText, Timer, Video,
  CalendarRange, ArrowRight, AlertTriangle, CheckCircle2, ListChecks,
  Armchair, Layers, BadgeCheck, Clock,
} from 'lucide-react';
import { COLLEGES } from '../../lib/data.js';
import { COLLEGE_HISTORY, DECISION_OUTCOMES, evaluateGeoCompliance } from '../../lib/regulatory.js';
import { collegeOf } from '../../lib/orgData.js';
import InspectionCalendar from './InspectionCalendar.jsx';

const DAY = 86400000;
const TERMINAL = ['Approved', 'Rejected', 'Letter of Permission', 'Closed'];
const WALK_STATUSES = ['AwaitingWalkthrough', 'Scheduled'];

const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const daysUntil = (v) => {
  const d = toDate(v);
  return d ? Math.ceil((d.getTime() - Date.now()) / DAY) : null;
};
const fmtDate = (v) => {
  const d = toDate(v);
  return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : null;
};
const fmtWindow = (w) => {
  const start = fmtDate(w?.start);
  if (!start) return 'TBD';
  const end = fmtDate(w?.end);
  return end && end !== start ? `${start} – ${end}` : start;
};

// Resolve the bare college id from any of the supported shapes.
const idOfCollege = (collegeId) => {
  if (!collegeId) return null;
  if (typeof collegeId === 'string') return collegeId;
  return collegeId._id || collegeId.id || null;
};
// Resolve the college id off an application/inspection item.
const idOfItem = (item) => idOfCollege(item?.collegeId) || collegeOf(item)?._id || null;

const SEVERITY_TONE = {
  critical: 'border-red-200 bg-red-50 text-red-600',
  major: 'border-amber-200 bg-amber-50 text-amber-700',
  minor: 'border-slate-200 bg-slate-100 text-slate-500',
};
const CERT_TONE = {
  valid: 'bg-emerald-50 text-emerald-700',
  expiring: 'bg-amber-50 text-amber-700',
  expired: 'bg-red-100 text-red-700',
  invalid: 'bg-red-100 text-red-700',
};
const isOpenDef = (d) => !['Resolved', 'cured', 'Cured', 'Closed'].includes(d?.status);

// ── DARB outcome badge ──────────────────────────────────────────────
function OutcomePill({ outcome }) {
  const meta = outcome && DECISION_OUTCOMES[outcome];
  if (!meta) return null;
  return (
    <span
      className="pill border text-[10px]"
      style={{ color: meta.color, borderColor: `${meta.color}40`, background: `${meta.color}14` }}
      title={meta.desc}
    >
      {meta.label}
    </span>
  );
}

// ── SLA D-countdown chip ────────────────────────────────────────────
function SlaChip({ sla }) {
  if (!sla?.dueAt) return null;
  const d = daysUntil(sla.dueAt);
  if (d === null) return null;
  const tone = d < 0 ? 'bg-red-100 text-red-700' : d < 5 ? 'bg-coral/10 text-coral-dark' : d < 10 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600';
  return (
    <span className={`pill ${tone} font-mono text-[10px]`} title={sla.label || 'Statutory deadline'}>
      <Timer className="h-3 w-3" />{d < 0 ? `D+${Math.abs(d)}` : `D-${d}`}
    </span>
  );
}

// ── Section shell ───────────────────────────────────────────────────
function Section({ icon: Icon, title, count, accent = '#4F46E5', action, children }) {
  return (
    <section className="dashboard-panel overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100/80 px-5 py-4">
        <span
          className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white"
          style={{ background: `linear-gradient(135deg, ${accent}, ${accent}bb)`, boxShadow: `0 6px 16px ${accent}40` }}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base text-navy">{title}</h3>
          {count != null && (
            <p className="text-[11px] text-slate-500">{count} item{count === 1 ? '' : 's'}</p>
          )}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function EmptyRow({ icon: Icon, text }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center">
      {Icon && <Icon className="h-5 w-5 text-slate-300" />}
      <p className="text-xs text-slate-400">{text}</p>
    </div>
  );
}

export default function CollegeDashboard({ user, applications = [], inspections = [], colleges = [] }) {
  const apps = Array.isArray(applications) ? applications : [];
  const sessions = Array.isArray(inspections) ? inspections : [];

  // ── Resolve the college identity ──────────────────────────────────
  const collegeId = useMemo(() => {
    const fromUser = idOfCollege(user?.collegeId);
    if (fromUser) return fromUser;
    // Fall back to the most common college id across this role's own apps.
    const tally = {};
    apps.forEach((a) => { const id = idOfItem(a); if (id) tally[id] = (tally[id] || 0) + 1; });
    return Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }, [user, apps]);

  // Static profile (COLLEGES) + 360° history (COLLEGE_HISTORY). Also tolerate
  // a backend `colleges` array carrying the live record.
  const college = useMemo(() => {
    const fromStatic = COLLEGES.find((c) => c.id === collegeId);
    if (fromStatic) return fromStatic;
    const fromBackend = (Array.isArray(colleges) ? colleges : []).find((c) => (c._id || c.id) === collegeId);
    if (fromBackend) {
      return {
        id: collegeId, name: fromBackend.name, city: fromBackend.city, state: fromBackend.state,
        intake: fromBackend.intake, status: fromBackend.status, grade: fromBackend.grade,
      };
    }
    // Last resort: pull the embedded college object off an application.
    const embedded = apps.map((a) => collegeOf(a)).find(Boolean);
    if (embedded) return { id: collegeId, name: embedded.name, city: embedded.city, state: embedded.state, intake: embedded.intake, status: embedded.status };
    return null;
  }, [collegeId, colleges, apps]);

  const history = collegeId ? COLLEGE_HISTORY[collegeId] : null;
  const geo = evaluateGeoCompliance(history?.attachment);
  const certificates = history?.certificates || [];
  const certTally = useMemo(() => {
    const t = { valid: 0, expiring: 0, expired: 0 };
    certificates.forEach((c) => {
      if (c.status === 'valid') t.valid += 1;
      else if (c.status === 'expiring') t.expiring += 1;
      else if (c.status === 'expired' || c.status === 'invalid') t.expired += 1;
    });
    return t;
  }, [certificates]);

  // An intake cap (e.g. NOT_CONSIDERED_THIS_STAGE) surfaced from any app.
  const capApp = apps.find((a) => a.intakeCap != null);
  const intakeCap = capApp?.intakeCap ?? null;

  // ── My active cases (non-terminal first, then everything) ─────────
  const activeCases = useMemo(() => {
    const live = apps.filter((a) => !TERMINAL.includes(a.status));
    const rest = apps.filter((a) => TERMINAL.includes(a.status));
    const score = (a) => {
      const d = daysUntil(a?.sla?.dueAt);
      return d == null ? 1e9 : d;
    };
    return [...live.sort((a, b) => score(a) - score(b)), ...rest].slice(0, 6);
  }, [apps]);

  // ── My walkthroughs (Awaiting / Scheduled) ────────────────────────
  const walkthroughs = useMemo(
    () => sessions.filter((s) => WALK_STATUSES.includes(s.status)),
    [sessions],
  );

  // ── Open deficiencies to cure (flattened across the college's apps) ─
  const openDeficiencies = useMemo(() => {
    const rows = [];
    apps.forEach((a) => {
      (a.deficiencies || []).filter(isOpenDef).forEach((d) => {
        rows.push({
          key: `${a._id || a.applicationNo}-${d._id || d.code || d.clause || rows.length}`,
          applicationNo: a.applicationNo,
          appId: a._id,
          clause: d.clause || d.code || 'Deficiency memo',
          description: d.description || (d.section ? `${d.section}: ${d.found || ''}` : 'Open deficiency'),
          severity: (d.severity || 'minor').toLowerCase(),
          sla: a.sla,
        });
      });
    });
    const rank = { critical: 0, major: 1, minor: 2 };
    return rows.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
  }, [apps]);

  const collegeName = college?.name || (history && Object.keys(history).length ? 'Your institution' : 'Your institution');
  const place = [college?.city, college?.state].filter(Boolean).join(', ');
  const intake = college?.intake;

  return (
    <div className="space-y-6">
      {/* ════════════════ Hero institution card ════════════════ */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="dashboard-panel overflow-hidden"
      >
        <div className="relative grid gap-0 lg:grid-cols-[1.6fr_1fr]">
          {/* Identity */}
          <div className="relative overflow-hidden bg-gradient-to-br from-clinic-50/70 via-white to-azure/5 p-6">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-clinic/10 blur-3xl" />
            <span className="eyebrow eyebrow-clinic relative"><Building2 className="h-3 w-3" /> My institution</span>
            <h2 className="relative mt-3 font-display text-2xl leading-tight text-navy">{collegeName}</h2>
            {place && (
              <p className="relative mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-clinic-500" /> {place}
              </p>
            )}

            <div className="relative mt-4 flex flex-wrap items-center gap-2">
              {college?.status && <span className="pill pill-clinic">{college.status}</span>}
              {college?.grade && <span className="pill bg-navy/5 text-navy">Grade {college.grade}</span>}
              <span className="pill bg-slate-100 text-slate-600">
                <Armchair className="h-3 w-3" /> {Number.isFinite(Number(intake)) ? `${intake} seats` : 'Intake on record'}
              </span>
              {intakeCap != null && (
                <span className="pill pill-coral" title="DARB restricted intake for this cycle">
                  <ShieldAlert className="h-3 w-3" /> Capped · {intakeCap}
                </span>
              )}
            </div>

            {/* Geo-compliance line */}
            <div
              className={`relative mt-4 inline-flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${geo.ok ? 'border-emerald-200 bg-emerald-50/60 text-emerald-700' : 'border-red-200 bg-red-50/60 text-red-600'}`}
              title={geo.reason}
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
              <span>
                <span className="font-semibold">Geo-compliance {geo.ok ? 'verified' : 'flag'} · {geo.rule}</span>
                <span className="mt-0.5 block text-[11px] opacity-90">{geo.reason}</span>
              </span>
            </div>
          </div>

          {/* Certificate validity */}
          <div className="border-t border-slate-100/80 p-6 lg:border-l lg:border-t-0">
            <p className="mb-3 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-azure" /> Statutory certificates
            </p>

            <div className="mb-3 grid grid-cols-3 gap-2">
              <CertStat label="Valid" value={certTally.valid} tone="text-emerald-600" />
              <CertStat label="Expiring" value={certTally.expiring} tone="text-amber-600" />
              <CertStat label="Expired" value={certTally.expired} tone="text-red-600" />
            </div>

            {certificates.length ? (
              <div className="space-y-1.5">
                {certificates.slice(0, 5).map((c) => (
                  <div key={c.key || c.label} className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate text-slate-600" title={c.label}>{(c.label || '').split(' (')[0]}</span>
                    <span className={`pill text-[10px] capitalize ${CERT_TONE[c.status] || CERT_TONE.valid}`}>{c.status || 'valid'}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No certificates on record.</p>
            )}
          </div>
        </div>
      </motion.section>

      {/* ════════════════ Active cases + Walkthrough ════════════════ */}
      <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
        {/* My active cases */}
        <Section
          icon={FileText}
          title="My active cases"
          count={activeCases.length}
          accent="#4F46E5"
          action={
            <Link to="/dashboard/applications" className="inline-flex items-center gap-1 rounded-lg bg-clinic-50 px-2.5 py-1 text-xs font-semibold text-clinic-700 transition hover:bg-clinic-100">
              All <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          {activeCases.length ? (
            <div className="space-y-2.5">
              {activeCases.map((a, i) => (
                <motion.div
                  key={a._id || a.applicationNo || i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.04 }}
                  className="rounded-xl border border-slate-100 bg-white/70 p-3 transition hover:border-clinic-200 hover:bg-clinic-50/30"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-navy">{a.applicationNo || '—'}</span>
                    {a.status && <span className="pill bg-clinic-50 text-clinic-700 text-[10px]">{a.status}</span>}
                    <span className="ml-auto flex items-center gap-1.5">
                      <SlaChip sla={a.sla} />
                      <OutcomePill outcome={a.decisionOutcome} />
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-slate-500" title={a.purpose}>
                    {a.purpose || 'Application'}
                  </p>
                  {a.sla?.label && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="h-3 w-3" /> {a.sla.label}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <EmptyRow icon={FileText} text="No applications on file for your institution yet." />
          )}
        </Section>

        {/* My walkthrough */}
        <Section icon={Video} title="My walkthrough" count={walkthroughs.length} accent="#FB7185">
          {walkthroughs.length ? (
            <div className="space-y-3">
              {walkthroughs.map((s, i) => {
                const awaiting = s.status === 'AwaitingWalkthrough';
                const appId = s.applicationId?._id || s.applicationId;
                return (
                  <motion.div
                    key={s._id || s.inspectionNo || i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: i * 0.05 }}
                    className="rounded-xl border border-coral/20 bg-gradient-to-br from-coral/5 to-white p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-display text-base text-navy">
                        <CalendarRange className="h-4 w-4 text-coral" /> {fmtWindow(s.window || (s.scheduledAt ? { start: s.scheduledAt } : null))}
                      </span>
                      <span className={`pill text-[10px] ${awaiting ? 'bg-coral/10 text-coral-dark' : 'bg-clinic-50 text-clinic-700'}`}>
                        {awaiting ? 'Awaiting recording' : 'Scheduled'}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      {s.inspectionNo || 'Inspection'}{s.applicationId?.applicationNo ? ` · ${s.applicationId.applicationNo}` : ''}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <Link
                        to={appId ? `/dashboard/showlist/${appId}` : '/dashboard/showlist'}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-clinic-200 bg-clinic-50 px-2.5 py-1.5 text-[11px] font-semibold text-clinic-700 transition hover:bg-clinic-100"
                      >
                        <ListChecks className="h-3.5 w-3.5" /> View issued show-list
                      </Link>
                      <Link
                        to={s._id ? `/walkthrough?session=${s._id}` : '/walkthrough'}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-coral to-rose-500 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:opacity-90"
                      >
                        <Video className="h-3.5 w-3.5" /> Record now
                      </Link>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <EmptyRow icon={CalendarRange} text="No walkthrough window allotted right now." />
          )}
        </Section>
      </div>

      {/* ════════════════ Open deficiencies to cure ════════════════ */}
      <Section
        icon={openDeficiencies.length ? AlertTriangle : CheckCircle2}
        title="Open deficiencies to cure"
        count={openDeficiencies.length}
        accent={openDeficiencies.length ? '#FB7185' : '#10B981'}
        action={
          openDeficiencies.length ? (
            <span className="pill bg-red-50 text-red-600 text-[10px]">
              <AlertTriangle className="h-3 w-3" /> action required
            </span>
          ) : (
            <span className="pill bg-emerald-50 text-emerald-700 text-[10px]">
              <BadgeCheck className="h-3 w-3" /> all clear
            </span>
          )
        }
      >
        {openDeficiencies.length ? (
          <div className="grid gap-2.5 md:grid-cols-2">
            {openDeficiencies.map((d, i) => (
              <motion.div
                key={d.key}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.03 }}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-white/70 p-3"
              >
                <span className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg border ${SEVERITY_TONE[d.severity] || SEVERITY_TONE.minor}`}>
                  <Layers className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="pill bg-slate-100 font-mono text-[10px] text-slate-500" title="Regulation clause">{d.clause}</span>
                    <span className={`pill border text-[9px] uppercase tracking-wide ${SEVERITY_TONE[d.severity] || SEVERITY_TONE.minor}`}>{d.severity}</span>
                    <SlaChip sla={d.sla} />
                  </div>
                  <p className="mt-1.5 text-xs leading-snug text-slate-600">{d.description}</p>
                  {d.applicationNo && (
                    <p className="mt-1 font-mono text-[10px] text-slate-400">{d.applicationNo}</p>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <EmptyRow icon={CheckCircle2} text="No open deficiency memos — your case file is clean." />
        )}
      </Section>

      {/* ════════════════ Calendar ════════════════ */}
      <InspectionCalendar applications={apps} inspections={sessions} title="My statutory calendar" />
    </div>
  );
}

function CertStat({ label, value, tone }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/60 px-2.5 py-2 text-center">
      <p className={`font-display text-xl leading-none ${tone}`}>{Number.isFinite(Number(value)) ? value : 0}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
    </div>
  );
}
