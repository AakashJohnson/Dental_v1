// ──────────────────────────────────────────────────────────────────
// ApplicationCardHeader — the rich "case card" header for each row in
// Applications.jsx. Renders the visual identity (application no, status,
// DARB outcome, college, workflow, intake transition, meta chips and a
// compact inline pipeline). Action buttons + expandable panels stay in
// Applications.jsx — this is header-only. Reads every field defensively
// so it looks right against BOTH the Mongo seed and the offline demo.
// ──────────────────────────────────────────────────────────────────
import * as Icons from '../../lib/icons.js';
import { ArrowRight, MapPin, CalendarDays, Landmark, ShieldAlert, AlertOctagon } from 'lucide-react';
import { WORKFLOWS } from '../../lib/data.js';
import { currentStageLabel } from './ApplicationFlow.jsx';
import { StatusBadge } from '../../pages/dashboard/ui.jsx';
import { OutcomeBadge } from './CaseFilePanels.jsx';

// Status → canonical pipeline stage index (mirrors CaseFilePanels logic).
const STATUS_TO_STAGE = {
  Draft: 0,
  Submitted: 1,
  'Under Scrutiny': 1,
  Deficiency: 1,
  'Inspection Scheduled': 2,
  'AI Inspection': 2,
  'AI + Observer': 2,
  'Assessor Review': 3,
  'EC Review': 3,
  'Government Decision': 3,
  'Letter of Intent': 4,
  'Letter of Permission': 4,
};

function stageIndexFor(status, stageCount) {
  const last = stageCount - 1;
  if (status === 'Approved' || status === 'Letter of Permission') return last;
  if (status === 'Rejected') return Math.min(3, last);
  let raw = STATUS_TO_STAGE[status];
  if (raw == null) raw = /^Inspection/i.test(status || '') ? 2 : 0;
  return Math.min(raw, last);
}

const fmtDate = (d) => {
  if (!d) return null;
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const fmtAmount = (v) => {
  if (v == null) return null;
  if (typeof v === 'string') return v;
  return `₹${Number(v).toLocaleString('en-IN')}`;
};

function Chip({ tone, icon: Icon, children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone}`}>
      {Icon && <Icon className="h-3 w-3 flex-shrink-0" />} {children}
    </span>
  );
}

// Compact inline pipeline — tiny h-1.5 segments, current index filled.
function MiniPipeline({ workflowKey, status }) {
  const wf = WORKFLOWS.find((w) => w.key === workflowKey);
  const count = wf?.stages?.length || 5;
  const rejected = status === 'Rejected';
  const current = stageIndexFor(status, count);
  const terminal = status === 'Approved' || status === 'Letter of Permission';
  // Label from the canonical 11-node pipeline (same source as the big pipeline),
  // so the header subtitle always matches the highlighted pipeline node — e.g.
  // a just-submitted case reads "Submitted", not the workflow's "Technical scrutiny".
  const stageLabel = terminal
    ? 'Completed'
    : rejected
      ? 'Rejected'
      : currentStageLabel(status) || status || 'In progress';

  return (
    <div className="mt-2.5 max-w-md">
      <div className="flex items-center gap-1">
        {Array.from({ length: count }).map((_, i) => {
          const filled = terminal || i <= current;
          const isCurrent = !terminal && !rejected && i === current;
          const color = rejected && i === current ? '#FB7185' : filled ? '#10B981' : '#E2E8F0';
          return (
            <span
              key={i}
              className="h-1.5 flex-1 rounded-full transition-all duration-300"
              style={{
                background: color,
                boxShadow: isCurrent ? '0 0 6px #10B98180' : rejected && i === current ? '0 0 6px #FB718580' : 'none',
              }}
            />
          );
        })}
      </div>
      <p className={`mt-1 text-[10px] font-semibold ${rejected ? 'text-coral-dark' : terminal ? 'text-emerald-600' : 'text-clinic-700'}`}>
        {stageLabel}
        <span className="ml-1 font-normal text-slate-400">· stage {Math.min(current + 1, count)}/{count}</span>
      </p>
    </div>
  );
}

export function ApplicationCardHeader({ app: a }) {
  const wf = WORKFLOWS.find((w) => w.key === a.workflowKey);
  const WfIcon = (wf?.icon && Icons[wf.icon]) || Icons.FileText;
  const accent = wf?.accent || '#4F46E5';

  // College identity (collegeId may be a populated object, an id string, or null).
  const college = a.collegeId && typeof a.collegeId === 'object' ? a.collegeId : null;
  const collegeName = college?.name || college?.collegeName || null;
  const locationBits = [college?.city, college?.state].filter(Boolean).join(', ');
  const headline = collegeName || a.purpose || (wf?.name) || (a.workflowKey ? a.workflowKey.replace(/-/g, ' ') : 'Application');

  // Intake transition.
  const isSeatIncrease = a.workflowKey === 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS';
  const hasTransition = isSeatIncrease && a.currentIntake != null && a.proposedIntake != null;
  const flatIntake = a.proposedIntake ?? a.intakeRequested;
  const intakeUp = hasTransition && a.proposedIntake > a.currentIntake;

  // Meta chips (only render those whose data exists).
  const feeStatus = a.fee?.status;
  const feePaid = feeStatus && /paid|verified|received/i.test(feeStatus);
  const openDef = (a.deficiencies || []).filter((d) => d.status === 'Open' || d.status === 'open').length;
  const guaranteeAmt = a.guarantee?.amount != null ? fmtAmount(a.guarantee.amount) : null;
  const submitted = fmtDate(a.submittedAt) || fmtDate(a.createdAt);

  return (
    <div className="min-w-0">
      {/* Top line */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold text-navy">{a.applicationNo || '—'}</span>
        <StatusBadge status={a.status} />
        {a.decisionOutcome && <OutcomeBadge outcome={a.decisionOutcome} />}
      </div>

      {/* College identity + workflow chip */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <h3 className="font-display text-base font-semibold leading-tight text-navy">{headline}</h3>
        {wf && (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{ background: `${accent}14`, color: accent, border: `1px solid ${accent}33` }}
          >
            <WfIcon className="h-3 w-3 flex-shrink-0" /> {wf.short}
          </span>
        )}
      </div>
      {(locationBits || (collegeName && a.purpose)) && (
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          {locationBits && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 flex-shrink-0 text-slate-400" /> {locationBits}
            </span>
          )}
          {collegeName && a.purpose && <span className="truncate">{a.purpose}</span>}
        </p>
      )}

      {/* Intake transition */}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {hasTransition ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
            <span className="text-slate-500">{a.currentIntake}</span>
            <ArrowRight className={`h-3.5 w-3.5 ${intakeUp ? 'text-emerald-500' : 'text-coral'}`} />
            <span className={intakeUp ? 'text-emerald-600' : 'text-coral-dark'}>{a.proposedIntake} seats</span>
          </span>
        ) : flatIntake != null ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {flatIntake} seats
          </span>
        ) : null}
        {a.intakeCap != null && (
          <Chip tone="border-orange-200 bg-orange-50 text-orange-700" icon={AlertOctagon}>capped at {a.intakeCap}</Chip>
        )}
      </div>

      {/* Meta chip row */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {a.academicYear && <Chip tone="border-slate-200 bg-slate-50 text-slate-600">{a.academicYear}</Chip>}
        {feeStatus && (
          <Chip tone={feePaid ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}>
            {feePaid ? 'Fee paid' : 'Fee pending'}
          </Chip>
        )}
        {openDef > 0 && (
          <Chip tone="border-coral/30 bg-coral/10 text-coral-dark">{openDef} open deficiency{openDef === 1 ? '' : 'ies'}</Chip>
        )}
        {guaranteeAmt && <Chip tone="border-sky-200 bg-sky-50 text-sky-700" icon={Landmark}>{guaranteeAmt} PBG</Chip>}
        {a.fraudFlag && <Chip tone="border-red-300 bg-red-900/90 text-red-100" icon={ShieldAlert}>FRAUD FLAGS</Chip>}
        {submitted && <Chip tone="border-slate-200 bg-slate-50 text-slate-500" icon={CalendarDays}>{submitted}</Chip>}
      </div>

      {/* Compact inline pipeline */}
      <MiniPipeline workflowKey={a.workflowKey} status={a.status} />
    </div>
  );
}

export default ApplicationCardHeader;
