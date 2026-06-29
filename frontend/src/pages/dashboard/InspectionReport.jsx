import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ResponsiveContainer, RadialBar, RadialBarChart, PolarAngleAxis } from 'recharts';
import {
  AlertTriangle, ArrowLeft, Brain, CheckCircle2, Download, FileBadge,
  ShieldCheck, Video, UserCheck, Radar, ClipboardCheck, MinusCircle, XCircle, Info,
  MapPin, Smartphone, Clock, Navigation, Wifi, User, Film,
} from 'lucide-react';
import * as Icons from '../../lib/icons.js';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner, StatusBadge } from './ui.jsx';
import IndiaPinMap from '../../components/dashboard/IndiaPinMap.jsx';
import { getInspection } from '../../api/inspectionApi.js';
import { EQUIPMENT_CHECKLIST } from '../../lib/data.js';

// Format an ISO timestamp in IST (the capture device's local time).
const fmtIST = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
      }) + ' IST'
    : '—';

const SEV = { critical: 'bg-coral/15 text-coral-dark', major: 'bg-gold/15 text-amber-700', minor: 'bg-slate-100 text-slate-600' };

// Statuses that mean the AI walkthrough hasn't been analysed yet — keep the
// matrix informative (required minimums shown) without alarming red.
const PRE_ANALYSIS = new Set(['Scheduled', 'AwaitingWalkthrough', 'Started', 'Draft', 'Allocated']);

// Humanise a backend-only requirement key e.g. lecture_hall_area → "Lecture Hall Area".
const humanize = (k) =>
  String(k || '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();

// ──────────────────────────────────────────────────────────────────
// Verification Matrix — itemised, quantitative, defensive against both
// the Mongo seed (counts only) and the offline demo engine (rich).
// ──────────────────────────────────────────────────────────────────
function buildMatrix(session) {
  const s = session || {};
  const checklist = Array.isArray(s.checklistResult) ? s.checklistResult : [];
  const anomalies = Array.isArray(s.aiAnalysis?.anomalies) ? s.aiAnalysis.anomalies : [];
  const summaryCounts = s.summaryCounts || {};
  const aiCounts = s.aiAnalysis?.counts || {};

  const checklistFor = (key) => checklist.find((c) => c.requirementKey === key);
  const anomalyFor = (key) => anomalies.find((a) => a.requirementKey === key);

  const rowFor = (key, base) => {
    const cr = checklistFor(key);
    const an = anomalyFor(key);

    const required = cr?.requiredMin ?? an?.claimed ?? base?.min ?? 0;
    const detected =
      summaryCounts[key] ??
      aiCounts[key] ??
      cr?.detectedCount ??
      an?.detected ??
      0;
    const declared = typeof an?.claimed === 'number' ? an.claimed : null;
    const shortfall = Math.max(0, required - detected);
    const pct = required > 0 ? Math.round((detected / required) * 100) : 100;
    const status = detected === 0 && required > 0 ? 'absent' : detected >= required ? 'verified' : 'short';
    const critical = cr?.critical ?? base?.critical ?? false;

    return {
      key,
      label: base?.label || an?.note || humanize(key),
      clause: base?.clause || an?.clause || '',
      icon: base?.icon || 'Package',
      required,
      detected,
      declared,
      shortfall,
      pct,
      status,
      critical,
      note: an?.note || cr?.note || '',
    };
  };

  // 1) Every statutory equipment checklist item (always present, even with no data).
  const seen = new Set();
  const rows = EQUIPMENT_CHECKLIST.map((e) => {
    seen.add(e.key);
    return rowFor(e.key, e);
  });

  // 2) Backend/demo-only requirement keys (from checklistResult + anomalies) that
  //    are NOT in EQUIPMENT_CHECKLIST — surface them as extra humanised rows.
  const extraKeys = [
    ...checklist.map((c) => c.requirementKey),
    ...anomalies.map((a) => a.requirementKey),
  ].filter((k) => k && !seen.has(k));
  extraKeys.forEach((k) => {
    if (seen.has(k)) return;
    seen.add(k);
    rows.push(rowFor(k, null));
  });

  // Sort: absent first, then short, then verified; within each, critical first.
  const rank = { absent: 0, short: 1, verified: 2 };
  rows.sort((a, b) => {
    if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
    if (a.critical !== b.critical) return a.critical ? -1 : 1;
    return a.label.localeCompare(b.label);
  });

  const summary = {
    total: rows.length,
    verified: rows.filter((r) => r.status === 'verified').length,
    short: rows.filter((r) => r.status === 'short').length,
    absent: rows.filter((r) => r.status === 'absent').length,
    statutory: EQUIPMENT_CHECKLIST.length,
    statutoryMet: rows.filter((r) => seen.has(r.key) && EQUIPMENT_CHECKLIST.some((e) => e.key === r.key) && r.status === 'verified').length,
  };

  return { rows, summary };
}

const STATUS_META = {
  verified: { label: 'VERIFIED', icon: CheckCircle2, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: '#10B981', tile: 'bg-emerald-50 text-emerald-600' },
  short: { label: 'SHORT', icon: MinusCircle, badge: 'bg-gold/15 text-amber-700 border-amber-200', bar: '#FCD34D', tile: 'bg-gold/15 text-amber-600' },
  absent: { label: 'ABSENT', icon: XCircle, badge: 'bg-coral/15 text-coral-dark border-coral/30', bar: '#FB7185', tile: 'bg-coral/10 text-coral' },
};

export default function InspectionReport() {
  const { sessionId } = useParams();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { getInspection(sessionId).then(setS).catch((e) => setError(e.message)); }, [sessionId]);

  if (error) return <div className="dashboard-panel p-8 text-center text-coral-dark">{error}</div>;
  if (!s) return <Spinner label="Loading inspection report…" />;

  const score = s.score || 0;
  const verdict = s.verdict || s.aiReport?.recommendation || 'Pending';
  const color = score >= 80 ? '#10B981' : score >= 50 ? '#FCD34D' : '#FB7185';
  const labelOf = (k) => EQUIPMENT_CHECKLIST.find((e) => e.key === k)?.label || humanize(k);
  const defects = s.aiReport?.defects || [];
  const anomalies = s.aiAnalysis?.anomalies || [];

  const { rows, summary } = buildMatrix(s);
  const equipDepartments = s.equipmentReview?.departments || [];
  const signoffMap = Object.fromEntries((s.observerReview?.sectionSignoffs || []).map((x) => [x.key, x]));
  const preAnalysis = PRE_ANALYSIS.has(s.status) && !s.aiAnalysis && !s.checklistResult?.length && !Object.keys(s.summaryCounts || {}).length;
  const gaps = summary.short + summary.absent;
  const matrixSubtitle = `${summary.total} checks · ${summary.verified} verified · ${gaps} gap${gaps === 1 ? '' : 's'}`;

  return (
    <div>
      <div className="mb-4">
        <Link to="/dashboard/inspections" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50">
          <ArrowLeft className="h-3.5 w-3.5" /> Inspections
        </Link>
      </div>
      <PageTitle
        title="AI Inspection Report"
        subtitle={`${s.inspectionNo} · ${s.applicationId?.applicationNo || ''} · Annexure-V recommendation`}
        action={<button onClick={() => window.print()} className="btn-secondary"><Download className="h-4 w-4" /> Print / PDF</button>}
      />

      {/* Verdict header — score ring + matrix summary */}
      <div className="dashboard-panel mb-5 grid items-center gap-4 p-5 sm:grid-cols-[150px_1fr]">
        <div className="relative mx-auto h-32 w-32">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart innerRadius="72%" outerRadius="100%" data={[{ value: score, fill: color }]} startAngle={90} endAngle={-270} barSize={10}>
              <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
              <RadialBar background={{ fill: '#EEF3F7' }} dataKey="value" cornerRadius={20} isAnimationActive animationDuration={900} />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div><p className="font-display text-2xl text-navy">{score}%</p><p className="text-[9px] uppercase tracking-wider text-slate-400">AI score</p></div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={verdict} />
            <StatusBadge status={s.status} />
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-mono text-slate-500"><Brain className="h-3 w-3" /> {s.aiReport?.model || 'AI'}</span>
            {s.aiAnalysis?.mockDetection?.mock && (
              <span
                title="DantaDrishti detection is simulated for this POC - not real computer vision."
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700"
              >
                Simulated detection
              </span>
            )}
          </div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">{matrixSubtitle}</p>
          {s.aiReport?.summary && <p className="text-sm text-slate-600">{s.aiReport.summary}</p>}
          {!s.aiReport && <p className="text-sm text-slate-500">AI analysis has not been run for this inspection yet.</p>}
        </div>
      </div>

      {/* Recording provenance — who/when/where/which-device captured the walkthrough */}
      <RecordingProvenance s={s} />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {/* PRIMARY — Verification Matrix */}
          <Card icon={ClipboardCheck} title="Verification Matrix" subtitle="Required vs AI-detected — itemised against DCI minimums">
            {/* Summary strip */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SummaryPill tone="emerald" count={summary.verified} label="verified" />
              <SummaryPill tone="amber" count={summary.short} label="short" />
              <SummaryPill tone="coral" count={summary.absent} label="absent" />
              <span className="ml-auto rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
                {summary.statutoryMet} of {summary.statutory} statutory checks met
              </span>
            </div>

            {preAnalysis && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-clinic-200 bg-clinic-50/60 px-3 py-2.5 text-sm text-clinic-700">
                <Info className="h-4 w-4 flex-shrink-0" />
                AI analysis not yet run — required minimums are shown below; detected counts populate once the walkthrough is analysed.
              </div>
            )}

            <div className="space-y-2.5">
              {rows.map((r, i) => {
                const meta = STATUS_META[r.status];
                const Tile = Icons[r.icon] || Icons.Package;
                const StatusIcon = meta.icon;
                const barColor = r.pct >= 100 ? '#10B981' : r.pct >= 50 ? '#FCD34D' : '#FB7185';
                return (
                  <motion.div
                    key={r.key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: Math.min(i * 0.035, 0.5) }}
                    className="rounded-2xl border border-slate-100 bg-white/70 p-3.5 transition hover:border-slate-200 hover:bg-slate-50/50"
                  >
                    <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                      {/* Left — icon tile + label */}
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl ${meta.tile}`}>
                          <Tile className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-navy">{r.label}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {r.clause && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{r.clause}</span>}
                            {r.critical && <span className="rounded bg-coral/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-coral-dark">Critical</span>}
                            {r.declared != null && r.declared !== r.required && (
                              <span className="rounded bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700">declared {r.declared}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right — stat cells + status badge */}
                      <div className="flex items-center gap-3 sm:justify-end">
                        <StatCell label="Required" value={r.required} className="text-slate-500" />
                        <StatCell label="Detected" value={r.detected} className="font-semibold text-navy" />
                        <StatCell
                          label="Shortfall"
                          value={r.shortfall === 0 ? '—' : r.shortfall}
                          className={r.shortfall === 0 ? 'text-emerald-500' : 'font-semibold text-coral'}
                        />
                        <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${meta.badge}`}>
                          <StatusIcon className="h-3.5 w-3.5" /> {meta.label}
                        </span>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, r.pct)}%`, background: barColor }} />
                    </div>

                    {r.status === 'short' && (
                      <p className="mt-1.5 text-xs font-medium text-amber-700">
                        Deficiency: {r.shortfall} short ({Math.max(0, 100 - r.pct)}% below the {r.required} minimum)
                      </p>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </Card>

          {/* Equipment & Dental Departments — the proforma basis of the AI report */}
          {equipDepartments.length > 0 && (
            <Card icon={ShieldCheck} title="Equipment & Dental Departments" subtitle="VIII–IX · Annexure II — declared vs DCI minimum (AI-verified where applicable)">
              <div className="space-y-3">
                {equipDepartments.map((d) => {
                  const sign = signoffMap[d.key];
                  const deficient = (d.items || []).filter((i) => !i.met).length;
                  return (
                    <div key={d.key} className={`rounded-xl border p-3 ${deficient ? 'border-coral/30 bg-coral/5' : 'border-slate-100 bg-white/70'}`}>
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 text-sm font-semibold text-navy">{d.title}</span>
                        {d.clause && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">{d.clause}</span>}
                        {deficient > 0 && <span className="rounded-full bg-coral/15 px-2 py-0.5 text-[11px] font-semibold text-coral-dark">{deficient} shortfall{deficient > 1 ? 's' : ''}</span>}
                        {sign && (
                          <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${sign.verified ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                            <UserCheck className="h-3 w-3" /> {sign.verified ? 'Observer verified' : 'Not verified'}
                          </span>
                        )}
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {(d.items || []).map((i) => (
                          <div key={i.key} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${i.met ? 'border-emerald-100 bg-emerald-50/40' : 'border-coral/30 bg-coral/5'}`}>
                            {i.met ? <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" /> : <XCircle className="h-3.5 w-3.5 flex-shrink-0 text-coral" />}
                            <span className="min-w-0 flex-1 truncate text-slate-600">{i.label}{i.critical ? ' ★' : ''}</span>
                            <span className="font-mono text-[11px] text-navy" title="declared / required">{i.available}/{i.required}{i.detected != null ? ` · AI ${i.detected}` : ''}</span>
                          </div>
                        ))}
                      </div>
                      {sign?.remarks && <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"><b>Observer:</b> {sign.remarks}</p>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* AI vs Observer — decision comparison for the final authority */}
          {s.observerReview?.decision && (
            <Card icon={Radar} title="AI vs Observer — Decision Comparison" subtitle="Independent verification for the approving authority">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-iris/20 bg-iris/5 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-iris-dark"><Brain className="h-3.5 w-3.5" /> AI assessment</p>
                  <p className="font-display text-xl text-navy">{s.aiReport?.recommendation || s.verdict || '—'}</p>
                  <p className="text-xs text-slate-500">score {s.score ?? '—'}% · {s.aiReport?.model || 'AI'}</p>
                </div>
                <div className="rounded-xl border border-clinic-200 bg-clinic-50/50 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-clinic-700"><UserCheck className="h-3.5 w-3.5" /> Virtual observer</p>
                  <p className="font-display text-xl text-navy">{s.observerReview.ownVerdict || s.observerReview.decision}</p>
                  <p className="text-xs text-slate-500">decision: {s.observerReview.decision}</p>
                </div>
              </div>
              <div className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${s.observerReview.agreesWithAi === false ? 'bg-coral/10 text-coral-dark' : 'bg-emerald-50 text-emerald-700'}`}>
                {s.observerReview.agreesWithAi === false
                  ? <><AlertTriangle className="h-4 w-4" /> Observer DIFFERS from the AI assessment — authority should reconcile both before deciding.</>
                  : <><CheckCircle2 className="h-4 w-4" /> Observer CONCURS with the AI assessment — corroborated finding.</>}
              </div>
            </Card>
          )}

          {/* Annexure-V narrative */}
          {s.aiReport?.narrative && (
            <Card icon={FileBadge} title="Annexure-V Recommendation" subtitle="AI-generated, grounded in DCI minimums">
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{s.aiReport.narrative}</p>
            </Card>
          )}

          {/* Anomaly Sentinel */}
          {anomalies.length > 0 && (
            <Card icon={Radar} title="Anomaly Sentinel" subtitle="Declared (proforma) vs AI-detected (walkthrough)">
              <div className="space-y-2">
                {anomalies.map((a, i) => (
                  <div key={i} className="flex items-center gap-3 rounded-xl border border-coral/20 bg-coral/5 px-3 py-2 text-sm">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0 text-coral" />
                    <span className="flex-1 text-slate-600">Declared <b className="text-navy">{a.claimed}</b> {labelOf(a.requirementKey)}, AI detected <b className="text-navy">{a.detected}</b>.</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEV[a.severity] || SEV.minor}`}>{a.severity}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Defect memos */}
          {defects.length > 0 && (
            <Card icon={AlertTriangle} title="Defect Memos" subtitle={`${defects.length} deficiency(ies) with clause citations`}>
              <div className="space-y-2">
                {defects.map((d, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">{d.clause}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEV[d.severity] || SEV.minor}`}>{d.severity}</span>
                    </div>
                    <p className="text-sm text-slate-700">{d.text}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar: video + observer sign-off */}
        <aside className="space-y-5">
          {s.video?.fileUrl && (
            <Card icon={Video} title="Recorded Walkthrough" subtitle={s.video.durationSec ? `${s.video.durationSec}s` : 'Self-walkthrough'}>
              <video src={s.video.fileUrl} controls className="w-full rounded-xl border border-slate-200" />
            </Card>
          )}
          <Card icon={ShieldCheck} title="Compliance at a Glance" subtitle="From the verification matrix">
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat tone="emerald" value={summary.verified} label="Verified" />
              <MiniStat tone="amber" value={summary.short} label="Short" />
              <MiniStat tone="coral" value={summary.absent} label="Absent" />
            </div>
          </Card>
          <Card icon={UserCheck} title="Virtual Observer Sign-off">
            {s.observerReview?.decision ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2"><StatusBadge status={s.observerReview.decision} /><span className="text-xs text-slate-400">{s.observerReview.signedAt ? new Date(s.observerReview.signedAt).toLocaleString('en-IN') : ''}</span></div>
                {s.observerReview.remarks && <p className="rounded-lg bg-slate-50 p-2.5 text-slate-600">{s.observerReview.remarks}</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Awaiting remote observer review.</p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function StatCell({ label, value, className = '' }) {
  return (
    <div className="text-center">
      <p className={`font-mono text-base leading-none ${className}`}>{value}</p>
      <p className="mt-1 text-[9px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
    </div>
  );
}

const SUMMARY_TONES = {
  emerald: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-gold/15 text-amber-700',
  coral: 'bg-coral/15 text-coral-dark',
};
function SummaryPill({ tone, count, label }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${SUMMARY_TONES[tone]}`}>
      <b className="font-display text-sm">{count}</b> {label}
    </span>
  );
}

const MINI_TONES = {
  emerald: 'text-emerald-600',
  amber: 'text-amber-600',
  coral: 'text-coral',
};
function MiniStat({ tone, value, label }) {
  return (
    <div className="rounded-xl bg-slate-50 py-2.5">
      <p className={`font-display text-xl ${MINI_TONES[tone]}`}>{value}</p>
      <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
    </div>
  );
}

function Card({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="dashboard-panel p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#4F46E5,#3B82F6)' }}><Icon className="h-5 w-5" /></span>
        <div><h3 className="font-semibold text-navy">{title}</h3>{subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}</div>
      </div>
      {children}
    </div>
  );
}

// ── Recording provenance ────────────────────────────────────────────
// Top-of-report chain-of-custody: WHO recorded the self-walkthrough, WHEN
// (capture clock), WHERE (GPS lat/lng pinned on an India map) and on WHICH
// device + network. Renders nothing when no provenance was captured.
function RecordingProvenance({ s }) {
  const rec = s.video?.recording;
  if (!rec) return null;
  const loc = rec.location || {};
  const dev = rec.device || {};
  const by = rec.recordedBy || {};
  const hasFix = loc.lat != null && loc.lng != null;
  const durationSec = rec.durationSec ?? s.video?.durationSec;

  return (
    <div className="mb-5">
      <Card
        icon={Video}
        title="Recording Provenance"
        subtitle="Evidence capture — who recorded the walkthrough, when, where & on which device"
      >
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          {/* Detail grid */}
          <div className="grid content-start gap-2.5 sm:grid-cols-2">
            <ProvItem icon={User} label="Recorded by" value={by.name} sub={by.designation} />
            <ProvItem
              icon={Clock}
              label="Recorded at"
              value={fmtIST(rec.recordedAt)}
              sub={`Uploaded ${fmtIST(rec.uploadedAt || s.video?.uploadedAt)}`}
            />
            <ProvItem icon={MapPin} label="Location" value={loc.place} sub={[loc.district, loc.state].filter(Boolean).join(', ')} />
            <ProvItem
              icon={Navigation}
              label="GPS coordinates"
              mono
              value={hasFix ? `${Number(loc.lat).toFixed(5)}°N, ${Number(loc.lng).toFixed(5)}°E` : '—'}
              sub={[loc.accuracyM != null ? `±${loc.accuracyM} m` : null, loc.source].filter(Boolean).join(' · ')}
            />
            <ProvItem
              icon={Smartphone}
              label="Recording device"
              value={[dev.make, dev.model].filter(Boolean).join(' ')}
              sub={[dev.os, dev.app].filter(Boolean).join(' · ')}
            />
            <ProvItem icon={Wifi} label="Network" value={dev.carrier} sub={dev.ip ? `IP ${dev.ip}` : ''} />
            <ProvItem
              icon={Film}
              label="Clip"
              value={durationSec ? `${durationSec}s` : '—'}
              sub={[rec.frameCount ? `${Number(rec.frameCount).toLocaleString('en-IN')} frames` : null, rec.engine].filter(Boolean).join(' · ')}
            />
            {loc.mockLocation === false && (
              <ProvItem icon={ShieldCheck} label="Integrity" value="GPS lock verified" sub="No mock-location detected" tone="emerald" />
            )}
          </div>

          {/* India map with the recording pin */}
          <IndiaPinMap lat={loc.lat} lng={loc.lng} state={loc.state} place={loc.place} accuracyM={loc.accuracyM} />
        </div>
      </Card>
    </div>
  );
}

function ProvItem({ icon: Icon, label, value, sub, mono, tone }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-white/70 px-3 py-2.5">
      <span className={`mt-0.5 grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg ${tone === 'emerald' ? 'bg-emerald-50 text-emerald-600' : 'bg-clinic-50 text-clinic-700'}`}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className={`truncate text-sm font-semibold text-navy ${mono ? 'font-mono' : ''}`}>{value || '—'}</p>
        {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}
