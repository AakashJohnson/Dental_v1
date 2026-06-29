// ──────────────────────────────────────────────────────────────────
// ActivityStream — a vertical activity timeline for the dashboards.
// If an explicit `items` feed is supplied it is rendered verbatim;
// otherwise a chronological feed is synthesised from the already
// role-scoped applications (decisions, deficiency memos, submissions)
// and inspections (AI reports, observer sign-offs, scheduled windows).
//
// Each event carries: { ts:Date, action, icon, tone, actor, title, detail,
// chip }. Sorted newest-first and capped at `limit`. Defensive throughout —
// never renders undefined/NaN.
// ──────────────────────────────────────────────────────────────────
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Activity, Gavel, AlertTriangle, FileUp, FilePlus2, ScanEye, Stamp,
  CalendarClock, ShieldAlert, Landmark, Ban,
} from 'lucide-react';
import {
  collegeNameOf, eventHex,
} from '../../lib/orgData.js';
import { DECISION_OUTCOMES } from '../../lib/regulatory.js';

// Tone → palette hex (mirrors the orgData TONE_HEX vocabulary).
const TONE_HEX = {
  clinic: '#4F46E5', azure: '#3B82F6', iris: '#7C6FF0', amber: '#F59E0B',
  coral: '#FB7185', emerald: '#10B981', slate: '#64748B', red: '#B91C1C',
};
const toneHex = (t) => TONE_HEX[t] || eventHex(t) || TONE_HEX.slate;

const toDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Relative "Nd ago" / "Nh ago" from now.
function relTime(d, now) {
  if (!d) return '—';
  const diff = now - d.getTime();
  if (diff < 0) {
    // Future-dated (scheduled windows) — show "in Nd".
    const f = -diff;
    const days = Math.round(f / 86400000);
    if (days >= 1) return `in ${days}d`;
    const hrs = Math.round(f / 3600000);
    if (hrs >= 1) return `in ${hrs}h`;
    return 'soon';
  }
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

const fmtAbs = (d) =>
  d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// Map an explicit feed action keyword → icon + tone (best-effort).
const ACTION_META = {
  decision: { icon: Gavel, tone: 'iris' },
  deficiency: { icon: AlertTriangle, tone: 'coral' },
  submission: { icon: FileUp, tone: 'clinic' },
  created: { icon: FilePlus2, tone: 'azure' },
  inspection: { icon: ScanEye, tone: 'azure' },
  review: { icon: Stamp, tone: 'emerald' },
  scheduled: { icon: CalendarClock, tone: 'clinic' },
  fraud: { icon: ShieldAlert, tone: 'red' },
};
function metaForAction(action) {
  if (!action) return { icon: Activity, tone: 'slate' };
  const key = String(action).toLowerCase();
  const hit = Object.keys(ACTION_META).find((k) => key.includes(k));
  return hit ? ACTION_META[hit] : { icon: Activity, tone: 'slate' };
}

const ROLE_LABEL = {
  college: 'College', applicant: 'Applicant', dci: 'DCI Secretariat',
  committee: 'DARB / EC', observer: 'Virtual Observer', inspector: 'Assessor',
  assessor: 'Assessor', govt: 'Central Govt', university: 'University',
  admin: 'System admin',
};

// ── Synthesise a feed from applications + inspections ───────────────
function synthesize(applications, inspections) {
  const out = [];
  const push = (ts, ev) => { const d = toDate(ts); if (d) out.push({ ...ev, ts: d }); };

  (applications || []).forEach((a) => {
    const college = collegeNameOf(a);
    const no = a.applicationNo || a.purpose || 'Application';

    // Decision recorded (DARB outcome).
    if (a.decision?.decidedAt || a.decisionOutcome) {
      const outcome = DECISION_OUTCOMES[a.decisionOutcome];
      const fraud = !!a.fraudFlag;
      const capped = a.intakeCap != null;
      push(a.decision?.decidedAt || a.submittedAt || a.createdAt, {
        icon: fraud ? ShieldAlert : capped ? Ban : Gavel,
        tone: fraud ? 'red' : outcome ? (outcome.color ? 'custom' : 'iris') : 'iris',
        hex: fraud ? TONE_HEX.red : outcome?.color || TONE_HEX.iris,
        actor: ROLE_LABEL.committee,
        title: `${no} — ${outcome?.label || a.decision?.recommendation || 'Decision recorded'}`,
        detail: college,
        chip: 'Decision',
        chipHex: outcome?.color || TONE_HEX.iris,
      });
    }

    // Open deficiency memo on an active SLA / compliance window.
    const openDefs = (a.deficiencies || []).filter((d) => ['Open', 'open'].includes(d.status)).length;
    if (openDefs > 0 && a.sla?.dueAt) {
      push(a.sla.memoAt || a.decision?.decidedAt || a.submittedAt, {
        icon: AlertTriangle,
        tone: 'coral',
        actor: ROLE_LABEL.dci,
        title: `${no} — ${openDefs} open deficienc${openDefs === 1 ? 'y' : 'ies'}`,
        detail: a.sla.label || college,
        chip: 'Deficiency',
        chipHex: TONE_HEX.coral,
      });
    }

    // Application submitted into the pipeline.
    if (a.submittedAt) {
      push(a.submittedAt, {
        icon: FileUp,
        tone: 'clinic',
        actor: ROLE_LABEL.applicant,
        title: `${no} submitted`,
        detail: `${college}${a.purpose ? ` · ${a.purpose}` : ''}`,
        chip: 'Submission',
        chipHex: TONE_HEX.clinic,
      });
    } else if (a.createdAt) {
      // Draft created (no submission yet).
      push(a.createdAt, {
        icon: FilePlus2,
        tone: 'azure',
        actor: ROLE_LABEL.applicant,
        title: `${no} drafted`,
        detail: college,
        chip: 'Draft',
        chipHex: TONE_HEX.azure,
      });
    }

    // Bank guarantee / undertaking conditions surfaced.
    if (a.guarantee?.amount && (a.decision?.decidedAt || a.submittedAt)) {
      push(a.decision?.decidedAt || a.submittedAt, {
        icon: Landmark,
        tone: 'azure',
        actor: ROLE_LABEL.govt,
        title: `${no} — ${a.guarantee.amount} bank guarantee`,
        detail: a.guarantee.bank || college,
        chip: 'Guarantee',
        chipHex: TONE_HEX.azure,
      });
    }
  });

  (inspections || []).forEach((s) => {
    const college = collegeNameOf(s);
    const no = s.inspectionNo || 'Inspection';

    // AI report generated (with computed score).
    const aiAt = s.aiReport?.generatedAt || s.aiAnalysis?.generatedAt;
    if (aiAt) {
      const score = typeof s.score === 'number' ? s.score : null;
      const anomalies = s.aiAnalysis?.anomalies?.length || 0;
      push(aiAt, {
        icon: anomalies > 2 ? ShieldAlert : ScanEye,
        tone: anomalies > 2 ? 'red' : score != null && score >= 80 ? 'emerald' : score != null && score >= 50 ? 'amber' : 'coral',
        actor: 'DantaDrishti AI',
        title: `${no} — AI report${score != null ? ` · ${score}%` : ''}`,
        detail: `${college}${anomalies ? ` · ${anomalies} anomal${anomalies === 1 ? 'y' : 'ies'}` : ''}`,
        chip: 'AI analysis',
        chipHex: anomalies > 2 ? TONE_HEX.red : TONE_HEX.azure,
      });
    }

    // Observer sign-off.
    if (s.observerReview?.signedAt) {
      const dec = s.observerReview.decision || s.observerReview.ownVerdict;
      push(s.observerReview.signedAt, {
        icon: Stamp,
        tone: dec === 'Rejected' ? 'coral' : 'emerald',
        actor: ROLE_LABEL.observer,
        title: `${no} — observer ${dec ? dec.toLowerCase() : 'signed'}`,
        detail: college,
        chip: 'Review',
        chipHex: dec === 'Rejected' ? TONE_HEX.coral : TONE_HEX.emerald,
      });
    }

    // Scheduled / upcoming inspection window.
    const startAt = s.window?.start || s.scheduledAt;
    if (startAt && ['Scheduled', 'AwaitingWalkthrough'].includes(s.status)) {
      push(startAt, {
        icon: CalendarClock,
        tone: 'clinic',
        actor: ROLE_LABEL.inspector,
        title: `${no} window ${s.status === 'AwaitingWalkthrough' ? 'open' : 'scheduled'}`,
        detail: `${college}${s.workflowKey ? ` · ${s.workflowKey}` : ''}`,
        chip: 'Scheduled',
        chipHex: TONE_HEX.clinic,
      });
    }
  });

  return out;
}

// Normalise an explicitly-supplied feed item → render shape.
function normalizeItem(it) {
  const meta = metaForAction(it?.action || it?.entityType);
  return {
    ts: toDate(it?.createdAt || it?.ts),
    icon: meta.icon,
    tone: meta.tone,
    actor: ROLE_LABEL[it?.actorRole] || it?.actorRole || 'System',
    title: it?.action || it?.title || 'Activity',
    detail: it?.detail || it?.entityType || '',
    chip: it?.entityType || it?.action || 'Event',
    chipHex: toneHex(meta.tone),
  };
}

export default function ActivityStream({
  items,
  applications = [],
  inspections = [],
  limit = 12,
  title = 'Live activity',
}) {
  const now = useMemo(() => Date.now(), []);

  const feed = useMemo(() => {
    const raw = Array.isArray(items) && items.length
      ? items.map(normalizeItem)
      : synthesize(applications, inspections);
    return raw
      .filter((e) => e.ts instanceof Date && !Number.isNaN(e.ts.getTime()))
      .sort((a, b) => b.ts - a.ts)
      .slice(0, Math.max(1, Number(limit) || 12));
  }, [items, applications, inspections, limit]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="glass-card overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-100/80 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-clinic-50 text-clinic-700">
            <Activity className="h-[18px] w-[18px]" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-navy">{title}</h3>
            <p className="text-[11px] text-slate-500">
              {feed.length} recent event{feed.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </div>

      <div className="px-5 py-4">
        {feed.length ? (
          <ol className="relative space-y-4">
            {/* Connector spine */}
            <span className="absolute bottom-2 left-[11px] top-2 w-px bg-gradient-to-b from-slate-200 via-slate-200 to-transparent" />
            {feed.map((ev, i) => {
              const hex = ev.hex || toneHex(ev.tone);
              const Icon = ev.icon || Activity;
              return (
                <li key={`${ev.title}-${ev.ts?.getTime?.() || i}`} className="relative flex gap-3">
                  {/* Node */}
                  <span
                    className="relative z-10 mt-0.5 flex h-[23px] w-[23px] flex-shrink-0 items-center justify-center rounded-full border-2 border-white shadow-sm"
                    style={{ background: `${hex}1A`, boxShadow: `0 0 0 1px ${hex}33` }}
                  >
                    <Icon className="h-3 w-3" style={{ color: hex }} />
                  </span>
                  {/* Body */}
                  <div className="min-w-0 flex-1 pb-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 text-xs font-semibold leading-snug text-navy" title={ev.title}>
                        {ev.title}
                      </p>
                      <span
                        className="flex-shrink-0 font-mono text-[10px] font-semibold text-slate-400"
                        title={fmtAbs(ev.ts)}
                      >
                        {relTime(ev.ts, now)}
                      </span>
                    </div>
                    {ev.detail && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500" title={ev.detail}>
                        {ev.detail}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {ev.chip && (
                        <span
                          className="inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                          style={{
                            borderColor: `${ev.chipHex || hex}40`,
                            background: `${ev.chipHex || hex}14`,
                            color: ev.chipHex || hex,
                          }}
                        >
                          {ev.chip}
                        </span>
                      )}
                      {ev.actor && <span className="text-[10px] text-slate-400">{ev.actor}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-8 text-center">
            <Activity className="mx-auto h-6 w-6 text-slate-300" />
            <p className="mt-2 text-xs text-slate-400">No recent activity to show.</p>
          </div>
        )}
      </div>
    </motion.section>
  );
}
