import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ScanEye, Play, CheckCircle2, FileBadge, Loader2, RefreshCw, X, ExternalLink, ThumbsUp, ThumbsDown, Camera, ArrowRight, AlertTriangle, Video, Brain, UserCheck, Clock, Eye } from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { StatusBadge, EmptyState, Spinner } from './ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { ACTIONS, roleOwnsAction } from '../../lib/permissions.js';
import {
  listInspections,
  startInspection,
  reviewInspection,
  allocateInspection,
  analyzeInspection,
  observerReviewInspection,
} from '../../api/inspectionApi.js';
import { listApplications } from '../../api/applicationApi.js';
import { getWorkflows } from '../../api/workflowApi.js';

// Field capture (start / run AI) — the on-site assessor/inspector roles.
const FIELD_ROLES = ['inspector', 'assessor'];
const REVIEW_ROLES = ['assessor'];
// Observer verification — observer only (DCI admin is oversight, not a verifier).
const OBSERVER_REVIEW_ROLES = ['observer'];
const REPORT_STATUSES = new Set(['AIAnalysed', 'Reviewed', 'Accepted', 'Rejected', 'Submitted', 'Completed']);
const hasReport = (s) => REPORT_STATUSES.has(s.status) || Boolean(s.aiReport || s.aiAnalysis || (typeof s.score === 'number' && s.verdict));
const fmtWin = (d) => d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

// Workflow step labels for the SelfWalkthrough pipeline
const WALK_STEPS = [
  { key: 'AwaitingWalkthrough', label: 'Awaiting walkthrough', color: '#F59E0B' },
  { key: 'WalkthroughDone', label: 'Walkthrough recorded', color: '#3B82F6' },
  { key: 'AIAnalysed', label: 'AI analysed', color: '#8B5CF6' },
  { key: 'Reviewed', label: 'Observer reviewed', color: '#10B981' },
  { key: 'Accepted', label: 'Accepted', color: '#10B981' },
  { key: 'Rejected', label: 'Rejected', color: '#EF4444' },
];

export default function Inspections() {
  const { user } = useAuth();
  const role = user?.role;
  // Allocation/scheduling is the Case Officer's action ONLY (brief §6/§7) —
  // driven by action ownership, never by role name.
  const canAllocate = roleOwnsAction(role, ACTIONS.INSPECTION_SCHEDULE);
  const canCreate = canAllocate;
  // DCI / admin operate this list as OVERSIGHT — they review the AI report only
  // and do not drive the operational field / review / observer steps here (those
  // belong to the assigned assessor / observer), even though the super-role owns
  // the underlying actions elsewhere.
  const isOversight = role === 'dci' || role === 'admin';
  // Driven by action ownership so the assigned field / review / observer roles
  // can drive their steps; suppressed for the DCI super-role's oversight view.
  const canField = !isOversight && roleOwnsAction(role, ACTIONS.INSPECTION_START);
  const canReview = !isOversight && roleOwnsAction(role, ACTIONS.ASSESSOR_REPORT_REVIEW);
  const canObserve = !isOversight && roleOwnsAction(role, ACTIONS.OBSERVER_SIGNOFF);

  const [items, setItems] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true);
    try {
      setItems((await listInspections()) || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    getWorkflows().then(setWorkflows).catch(() => {});
  }, []);

  async function act(id, fn) {
    setBusyId(id);
    setError('');
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageTitle
        title="Inspections"
        subtitle="Assign ≥2 assessors + 1 observer (availability & COI cleared), then schedule the on-site AI-assisted inspection."
        action={
          <div className="flex gap-2">
            <button onClick={refresh} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-clinic-300 hover:bg-slate-50">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            {canAllocate && (
              <button onClick={() => setShowForm((v) => !v)} className="btn-sheen bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-sm text-white">
                {showForm ? <X className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />} {showForm ? 'Close' : 'Assign team & schedule'}
              </button>
            )}
          </div>
        }
      />

      {error && <div className="mb-4 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark flex items-center gap-2"><AlertTriangle className="h-4 w-4 flex-shrink-0" />{error}</div>}

      {showForm && canAllocate && (
        <AllocateForm onError={setError} onDone={() => { setShowForm(false); refresh(); }} />
      )}

      {loading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState icon={ScanEye} title="No inspections yet" hint={canCreate ? 'Schedule a DantaDrishti session to begin.' : 'No inspection sessions are assigned to you.'} />
      ) : (
        <div className="space-y-3">
          {/* Inspection summary stats */}
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <InspStatPill label="Total" value={items.length} accent="#4F46E5" />
            <InspStatPill label="Scheduled" value={items.filter(s => s.status === 'Scheduled').length} accent="#3B82F6" />
            <InspStatPill label="In progress" value={items.filter(s => ['Started', 'Paused'].includes(s.status)).length} accent="#FCD34D" />
            <InspStatPill label="Completed" value={items.filter(s => ['Completed', 'Submitted', 'Reviewed', 'Accepted'].includes(s.status)).length} accent="#10B981" />
          </div>
          {items.map((s, idx) => {
            const isSelfWalk = s.mode === 'SelfWalkthrough';
            const stepIdx = WALK_STEPS.findIndex((ws) => ws.key === s.status);
            const stepColor = WALK_STEPS.find((ws) => ws.key === s.status)?.color || '#4F46E5';
            return (
            <div key={s._id} className="glass-card group relative overflow-hidden p-4 transition-all duration-300 hover:-translate-y-0.5" style={{ animationDelay: `${idx * 60}ms` }}>
              {/* Neon left accent bar */}
              <div className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-[1.5rem] transition-all duration-300 group-hover:w-[4px]" style={{
                background: stepColor,
                boxShadow: `0 0 12px ${stepColor}40`,
              }} />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-navy">{s.inspectionNo}</span>
                    <StatusBadge status={s.status} />
                    {s.verdict && <StatusBadge status={s.verdict} />}
                    {typeof s.score === 'number' && <span className="text-xs font-semibold text-slate-500">Score {s.score}%</span>}
                  </div>
                  <p className="mt-1 text-sm capitalize text-slate-600">{s.workflowKey?.replace('-', ' ')}{s.mode ? ` · ${s.mode}` : ''}</p>
                  {s.applicationId && (
                    <p className="mt-1 text-xs text-slate-500">
                      Application <span className="font-mono font-semibold text-navy">{s.applicationId.applicationNo}</span>
                      {' · '}Status: <span className="font-semibold text-clinic-700">{s.applicationId.status}</span>
                    </p>
                  )}
                  {(s.allocatedObserverId || s.window?.start) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      {s.allocatedObserverId && <span className="inline-flex items-center gap-1"><UserCheck className="h-3 w-3 text-clinic-500" /> {s.allocatedObserverId.name || 'Observer assigned'}</span>}
                      {s.window?.start && <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3 text-azure-dark" /> {fmtWin(s.window.start)} → {fmtWin(s.window.end)}</span>}
                      {s.video?.fileUrl && <span className="inline-flex items-center gap-1 text-clinic-700"><Video className="h-3 w-3" /> recorded</span>}
                    </div>
                  )}

                  {/* ── SelfWalkthrough workflow progress ── */}
                  {isSelfWalk && (
                    <div className="mt-3 flex items-center gap-1">
                      {WALK_STEPS.slice(0, 4).map((ws, i) => {
                        const done = stepIdx > i || ['Accepted', 'Rejected'].includes(s.status);
                        const active = stepIdx === i;
                        return (
                          <div key={ws.key} className="flex items-center gap-1">
                            <div className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all ${
                              done ? 'bg-emerald-100 text-emerald-700' : active ? 'bg-white/20 text-white ring-1 ring-white/30' : 'bg-white/[0.06] text-white/30'
                            }`}>
                              {done ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-3 w-3 text-center text-[9px] leading-3">{i + 1}</span>}
                              <span className="hidden sm:inline">{ws.label}</span>
                            </div>
                            {i < 3 && <ArrowRight className={`h-3 w-3 ${done ? 'text-emerald-500' : 'text-white/15'}`} />}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* ── Action buttons ── */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* SelfWalkthrough flow */}
                  {isSelfWalk && (
                    <>
                      {/* Step 1: Start / Re-record walkthrough — on-site field role only */}
                      {['AwaitingWalkthrough', 'WalkthroughDone'].includes(s.status) && canField && (
                        <Link to={`/walkthrough?session=${s._id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-clinic to-azure-dark px-3 py-1.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(79,70,229,0.3)] transition hover:-translate-y-0.5">
                          <Video className="h-3.5 w-3.5" /> {s.status === 'WalkthroughDone' ? 'Re-record' : 'Start walkthrough'}
                        </Link>
                      )}

                      {/* Step 2: Run AI analysis */}
                      {s.status === 'WalkthroughDone' && canField && (
                        <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => analyzeInspection(s._id))} icon={Brain} label="Run AI analysis" tone="clinic" />
                      )}

                      {/* Step 3: Observer review — quick-action buttons */}
                      {s.status === 'AIAnalysed' && canObserve && (
                        <>
                          <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => observerReviewInspection(s._id, { decision: 'Accepted', remarks: 'Approved after AI analysis review.' }))} icon={ThumbsUp} label="Accept" tone="clinic" />
                          <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => observerReviewInspection(s._id, { decision: 'Conditional', remarks: 'Conditional acceptance — minor issues noted.' }))} icon={Eye} label="Conditional" tone="gold" />
                          <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => observerReviewInspection(s._id, { decision: 'Rejected', remarks: 'Rejected — significant deficiencies.' }))} icon={ThumbsDown} label="Reject" tone="coral" />
                        </>
                      )}

                      {/* Full observer review page link */}
                      {['AIAnalysed', 'WalkthroughDone'].includes(s.status) && canObserve && (
                        <Link to={`/dashboard/observer?session=${s._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-iris/30 bg-iris/10 px-3 py-1.5 text-xs font-semibold text-iris-dark hover:bg-iris/20">
                          <Eye className="h-3.5 w-3.5" /> Detailed review
                        </Link>
                      )}

                      {/* AI Report link (available once analysis is done) */}
                      {hasReport(s) && (
                        <Link to={`/dashboard/report/${s._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-gold/25">
                          <FileBadge className="h-3.5 w-3.5" /> AI report
                        </Link>
                      )}

                      {/* Terminal states: show final verdict */}
                      {['Accepted', 'Reviewed'].includes(s.status) && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Observer: {s.observerReview?.decision || s.status}
                        </span>
                      )}
                      {s.status === 'Rejected' && s.observerReview && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                          <ThumbsDown className="h-3.5 w-3.5" /> Observer: Rejected
                        </span>
                      )}
                    </>
                  )}

                  {/* ── Legacy inspector-driven flow (non-self-walkthrough) ── */}
                  {!isSelfWalk && (
                    <>
                      {canField && s.status === 'Scheduled' && (
                        <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => startInspection(s._id, { mode: 'Demo' }))} icon={Play} label="Start" tone="azure" />
                      )}
                      {canField && (s.status === 'Started' || s.status === 'Paused') && (
                        <Link to={`/conduct?process=${s.workflowKey}&session=${s._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-azure/20 bg-azure/10 px-3 py-1.5 text-xs font-semibold text-azure-dark">
                          <Camera className="h-3.5 w-3.5" /> Conduct inspection
                        </Link>
                      )}
                      {/* After the on-site capture is completed, the AI inspector runs the
                          AI analysis — this produces findings and advances the case from
                          AI Inspection → AI + Observer for observer verification. */}
                      {canField && s.status === 'Completed' && (
                        <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => analyzeInspection(s._id))} icon={Brain} label="Run AI analysis" tone="clinic" />
                      )}
                      {hasReport(s) && (
                        <Link to={`/dashboard/report/${s._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-gold/30 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-gold/25">
                          <FileBadge className="h-3.5 w-3.5" /> AI report
                        </Link>
                      )}
                      {s.reportPdfUrl && (
                        <a href={s.reportPdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
                          <ExternalLink className="h-3.5 w-3.5" /> HTML report
                        </a>
                      )}
                      {canReview && ['Submitted', 'Completed', 'Reviewed'].includes(s.status) && (
                        <>
                          <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => reviewInspection(s._id, { status: 'Accepted' }))} icon={ThumbsUp} label="Accept" tone="clinic" />
                          <ActBtn busy={busyId === s._id} onClick={() => act(s._id, () => reviewInspection(s._id, { status: 'Rejected' }))} icon={ThumbsDown} label="Reject" tone="coral" />
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TONES = {
  azure: 'bg-azure/10 text-azure-dark border-azure/20',
  clinic: 'bg-clinic-50 text-clinic-700 border-clinic-200',
  gold: 'bg-gold/15 text-amber-700 border-gold/30',
  coral: 'bg-coral/10 text-coral-dark border-coral/20',
};

function ActBtn({ busy, onClick, icon: Icon, label, tone }) {
  return (
    <button disabled={busy} onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-60 ${TONES[tone]}`}>
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />} {label}
    </button>
  );
}

function AllocateForm({ onDone, onError }) {
  const [apps, setApps] = useState([]);
  const [applicationId, setApplicationId] = useState('');
  const [windowStart, setWindowStart] = useState('');
  const [windowEnd, setWindowEnd] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listApplications().then((list) => {
      // Applications that have cleared scrutiny and are ready for inspection.
      const ready = (list || []).filter((a) => ['Submitted', 'Under Scrutiny', 'Deficiency', 'Inspection Scheduled'].includes(a.status));
      setApps(ready.length ? ready : (list || []));
    }).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!applicationId) return onError('Please choose an application.');
    setSubmitting(true); onError('');
    try {
      await allocateInspection({
        applicationId,
        windowStart: windowStart || undefined,
        windowEnd: windowEnd || undefined,
      });
      onDone();
    } catch (err) { onError(err.message); }
    finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={submit} className="glass-card mb-5 p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-clinic-50 text-clinic-600"><UserCheck className="h-4 w-4" /></span>
        <div>
          <p className="text-sm font-semibold text-navy">Schedule the AI-assisted inspection</p>
          <p className="text-xs text-slate-500">Opens the inspection window and assigns an available, COI-cleared observer. Use “Assign team &amp; schedule” on the application to constitute the full assessor panel.</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Application</span>
          <select value={applicationId} onChange={(e) => setApplicationId(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20">
            <option value="">Select an application…</option>
            {apps.map((a) => <option key={a._id} value={a._id}>{a.applicationNo} · {a.workflowKey} · {a.status}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Window start</span>
          <input type="datetime-local" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Window end</span>
          <input type="datetime-local" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20" />
        </label>
        <button type="submit" disabled={submitting} className="btn-sheen justify-center bg-gradient-to-r from-clinic to-azure-dark px-4 py-2.5 text-sm text-white shadow-[0_4px_14px_rgba(79, 70, 229,0.3)] disabled:opacity-70">
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />} Allocate
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">Leave the window blank to auto-schedule (~2 days out, open for 3 days).</p>
    </form>
  );
}

function InspStatPill({ label, value, accent }) {
  return (
    <div className="dashboard-stat-card group flex items-center gap-3 p-3 transition-all duration-200 hover:-translate-y-0.5">
      <div className="absolute inset-x-0 top-0 h-[1.5px] opacity-60" style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />
      <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-40" style={{ background: accent, animationDuration: '2.5s' }} />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: accent, boxShadow: `0 0 8px ${accent}60` }} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-lg font-bold leading-tight text-white">{value}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">{label}</p>
      </div>
    </div>
  );
}
