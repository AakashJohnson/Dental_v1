// ApplicationFlow — canonical end-to-end lifecycle tracker for an application.
// Renders the full diagram (Draft → … → Approved) and highlights where the
// application currently sits. The inspection milestone is an AI walkthrough
// reviewed by a virtual observer — there is no physical site visit.
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText, Send, SearchCheck, CalendarClock, ScanEye, ClipboardCheck, Gavel,
  FileSignature, BadgeCheck, Check, X, AlertTriangle, RotateCcw, Video, Bot, Eye,
  Landmark, Stamp, Rocket, CheckCircle2, ArrowRight,
} from 'lucide-react';
import { APPLICATION_FLOW, flowPosition } from '../../lib/applicationFlow.js';

const ICONS = {
  FileText, Send, SearchCheck, CalendarClock, ScanEye, ClipboardCheck, Gavel,
  FileSignature, BadgeCheck, Video, Bot, Eye, Landmark, Stamp,
};

// Static (JIT-safe) tone classes — never interpolate Tailwind class names.
const TONE = {
  clinic: {
    ping: 'bg-clinic',
    marker: 'bg-clinic ring-clinic-100 shadow-[0_0_10px_rgba(79,70,229,0.55)]',
    label: 'text-clinic-700',
  },
  coral: {
    ping: 'bg-coral',
    marker: 'bg-coral ring-coral/30 shadow-[0_0_10px_rgba(251,113,133,0.55)]',
    label: 'text-coral-dark',
  },
};

const fadeIn = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3 } };

// ── Submission celebration toast ────────────────────────────────────
// Renders a full-width animated banner that acknowledges the submission event
// and tells the user the pipeline has auto-forwarded to the scrutiny queue.
export function SubmissionToast({ visible, applicationNo, onDismiss }) {
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => onDismiss?.(), 8000);
    return () => clearTimeout(t);
  }, [visible, onDismiss]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          className="submission-toast relative mb-4 overflow-hidden rounded-2xl border border-emerald-300/50 bg-gradient-to-r from-emerald-50 via-white to-clinic-50 p-4 shadow-lg shadow-emerald-500/10"
        >
          {/* animated sparkle strip */}
          <span className="submission-toast-sparkle" />

          <div className="flex flex-wrap items-center gap-3">
            <span className="submission-toast-icon flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-clinic text-white shadow-[0_0_18px_rgba(16,185,129,0.4)]">
              <Rocket className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-navy">
                Application submitted successfully!
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {applicationNo ? <><span className="font-mono font-semibold text-clinic">{applicationNo}</span> — </> : ''}
                The pipeline has auto-forwarded your application to the technical scrutiny queue.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="submission-toast-step inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-700" style={{ animationDelay: '0.3s' }}>
                <Check className="h-3 w-3" strokeWidth={3} /> Submitted
              </span>
              <ArrowRight className="h-3 w-3 text-slate-300 submission-toast-arrow" />
              <span className="submission-toast-step inline-flex items-center gap-1 rounded-full bg-clinic/10 px-2.5 py-1 text-[10px] font-bold text-clinic-700" style={{ animationDelay: '0.9s' }}>
                <SearchCheck className="h-3 w-3" /> Under Scrutiny
              </span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss?.()}
              className="flex-shrink-0 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* progress bar that auto-dismisses */}
          <span className="submission-toast-progress" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Hook: staged pipeline reaction ──────────────────────────────────
// When justSubmitted flips to true OR the status is at the Submitted node,
// we show a celebration glow on the Submitted node. This gives the user a
// sense of the pipeline "reacting" to the submission event.
function useStagedSubmission(justSubmitted, realIndex, status) {
  const [phase, setPhase] = useState('idle'); // idle | celebrating | settling | done
  const SUBMITTED_INDEX = 1; // APPLICATION_FLOW index for the Submitted node

  // Auto-celebrate when the status sits on the Submitted node.
  const isAtSubmitted = status === 'Submitted' && realIndex === SUBMITTED_INDEX;

  useEffect(() => {
    if (justSubmitted) {
      setPhase('celebrating');
      const t1 = setTimeout(() => setPhase('settling'), 1500);
      const t2 = setTimeout(() => setPhase('done'), 2800);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
    setPhase('idle');
  }, [justSubmitted]);

  const overrideIndex = phase === 'celebrating' ? SUBMITTED_INDEX : realIndex;
  // Celebrate either from the justSubmitted transition OR when status is at Submitted
  const isCelebrating = phase === 'celebrating' || phase === 'settling' || isAtSubmitted;
  return { overrideIndex, isCelebrating, phase, isAtSubmitted };
}

// ── Compact lifecycle strip ─────────────────────────────────────────
// A dense, single-row version of the pipeline for list/board views — every
// stage as a small marker with the current one highlighted. Returns the
// current-stage label too so callers can render a "currently at…" chip.
export function currentStageLabel(status) {
  if (status === 'Letter of Intent') return 'Letter of Intent';
  if (status === 'Letter of Permission') return 'Letter of Permission';
  const { index, rejected, approved, inLoop } = flowPosition(status);
  if (rejected) return status === 'Rejected' ? 'Rejected' : status;
  if (approved) return 'Approved';
  const node = APPLICATION_FLOW[index];
  if (!node) return status || '—';
  if (inLoop) return `${node.label} · Deficiency`;
  return node.label;
}

export function CompactApplicationFlow({ status, justSubmitted = false }) {
  const { index: current, rejected, approved } = flowPosition(status);
  const { overrideIndex, isCelebrating } = useStagedSubmission(justSubmitted, current, status);
  const displayIndex = justSubmitted ? overrideIndex : current;

  return (
    <ol className="flex items-center gap-0.5 overflow-x-auto pb-1">
      {APPLICATION_FLOW.map((node, i) => {
        const done = approved || (!rejected && i < displayIndex);
        const isCurrent = !rejected && !approved && i === displayIndex;
        const Icon = ICONS[node.icon] || FileText;
        const celebrating = isCelebrating && isCurrent && i === 1;
        return (
          <li key={node.key} className="flex items-center" title={`${node.label} — ${node.desc}`}>
            <span
              className={`grid h-6 w-6 flex-shrink-0 place-items-center rounded-full transition-all duration-500 ${
                done
                  ? 'bg-emerald-500 text-white'
                  : isCurrent
                    ? celebrating
                      ? 'bg-emerald-500 text-white shadow-[0_0_14px_rgba(16,185,129,0.7)] ring-2 ring-emerald-300 pipeline-celebrate'
                      : `${node.ai ? 'bg-coral' : 'bg-clinic'} text-white shadow-[0_0_8px_rgba(79,70,229,0.5)] ring-2 ring-white/70`
                    : 'border border-slate-300 bg-white text-slate-400'
              }`}
            >
              {done ? <Check className="h-3 w-3" strokeWidth={3} /> : celebrating ? <Check className="h-3 w-3" strokeWidth={3} /> : <Icon className="h-3 w-3" />}
            </span>
            {i < APPLICATION_FLOW.length - 1 && (
              <span className={`h-[2px] w-3 flex-shrink-0 sm:w-5 transition-all duration-700 ${done ? 'bg-emerald-300' : 'bg-slate-200'}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

const AI_INDEX = APPLICATION_FLOW.findIndex((n) => n.ai);
const SCHEDULED_INDEX = AI_INDEX - 1;
const AI_NODE = APPLICATION_FLOW[AI_INDEX];

export function ApplicationFlow({ status, justSubmitted = false }) {
  const { index: current, rejected, approved, inLoop } = flowPosition(status);
  const { overrideIndex, isCelebrating, phase } = useStagedSubmission(justSubmitted, current, status);
  const displayIndex = justSubmitted ? overrideIndex : current;

  // Sub-step highlight inside the AI-inspection milestone, derived from the
  // application status alone. Two canonical sub-steps: AI capture → observer
  // verification (2 = all sub-steps complete).
  let subActive = -1;
  if (approved || current > AI_INDEX) {
    subActive = 2; // all sub-steps complete — past the AI node
  } else if (current === AI_INDEX) {
    if (status === 'AI + Observer') {
      subActive = 2; // observer verifying — capture complete
    } else {
      subActive = 1; // AI Inspection — capture/scoring in progress
    }
  } else if (current === SCHEDULED_INDEX) {
    subActive = 0; // scheduled — AI capture is the next step
  }

  return (
    <motion.div {...fadeIn} className={`rounded-xl border bg-white/70 p-4 transition-all duration-700 ${isCelebrating ? 'border-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.12)]' : 'border-slate-200'}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-navy">Application pipeline</h4>
        <div className="flex items-center gap-2">
          {isCelebrating && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700"
            >
              <CheckCircle2 className="h-3 w-3" /> Pipeline reacted to submission
            </motion.span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
              rejected ? 'bg-red-50 text-red-600' : approved ? 'bg-emerald-50 text-emerald-700' : 'bg-clinic-50 text-clinic-700'
            }`}
          >
            {rejected && <X className="h-3 w-3" strokeWidth={3} />}
            {approved && <Check className="h-3 w-3" strokeWidth={3} />}
            {status}
          </span>
        </div>
      </div>

      <ol className="flex items-start overflow-x-auto pb-1">
        {APPLICATION_FLOW.map((node, i) => {
          const done = approved || (!rejected && i < displayIndex);
          const isCurrent = !rejected && !approved && i === displayIndex;
          const reachedLeft = !rejected && (approved || i <= displayIndex);
          const reachedRight = !rejected && (approved || i < displayIndex);
          const Icon = ICONS[node.icon] || FileText;
          const tone = TONE[node.ai ? 'coral' : 'clinic'];
          const celebrating = isCelebrating && isCurrent && i === 1;

          return (
            <li
              key={node.key}
              title={node.desc}
              className="relative flex min-w-[104px] flex-1 flex-col items-center px-1 text-center"
            >
              {/* connector — left half */}
              {i > 0 && (
                <span className={`absolute left-0 top-[15px] h-[2px] w-1/2 transition-all duration-700 ${reachedLeft ? 'bg-emerald-300' : 'bg-slate-200'}`} />
              )}
              {/* connector — right half */}
              {i < APPLICATION_FLOW.length - 1 && (
                <span className={`absolute right-0 top-[15px] h-[2px] w-1/2 transition-all duration-700 ${reachedRight ? 'bg-emerald-300' : 'bg-slate-200'}`} />
              )}

              {/* node marker */}
              <span className="relative z-10 flex h-[30px] w-[30px] items-center justify-center">
                {done ? (
                  <span className={`flex h-[30px] w-[30px] items-center justify-center rounded-full bg-emerald-500 text-white transition-all duration-500 ${
                    isCelebrating && i === 0 ? 'shadow-[0_0_14px_rgba(16,185,129,0.5)] scale-110' : 'shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                  }`}>
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                ) : isCurrent ? (
                  <span className="relative flex h-[30px] w-[30px] items-center justify-center">
                    <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-25 ${
                      celebrating ? 'bg-emerald-500' : tone.ping
                    }`} style={{ animationDuration: celebrating ? '1s' : '2s' }} />
                    <span className={`relative flex h-[30px] w-[30px] items-center justify-center rounded-full text-white ring-4 transition-all duration-500 ${
                      celebrating
                        ? 'bg-emerald-500 ring-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.6)] pipeline-celebrate'
                        : tone.marker
                    }`}>
                      {celebrating ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
                    </span>
                  </span>
                ) : (
                  <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-slate-300 bg-white text-slate-400 transition-all duration-500">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                )}
              </span>

              <span className={`mt-1.5 text-[10px] font-semibold leading-tight transition-colors duration-500 ${
                celebrating ? 'text-emerald-700' : isCurrent ? tone.label : done ? 'text-slate-600' : 'text-slate-400'
              }`}>
                {node.label}
              </span>

              {/* Submission acknowledgment chip under the Submitted node */}
              {celebrating && (
                <motion.span
                  initial={{ opacity: 0, y: 4, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-emerald-700"
                >
                  <CheckCircle2 className="h-2.5 w-2.5" /> Received
                </motion.span>
              )}

              {/* AI badge under the inspection node */}
              {node.ai && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-coral/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-coral">
                  <ScanEye className="h-2.5 w-2.5" /> AI + Observer
                </span>
              )}

              {/* deficiency ⇄ compliance loop marker on the scrutiny node */}
              {inLoop && node.loopStatuses && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-amber-700">
                  <RotateCcw className="h-2.5 w-2.5" /> Deficiency
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* AI inspection + virtual observer sub-flow (replaces the physical visit) */}
      <div className="mt-4 rounded-lg border border-coral/20 bg-coral/[0.04] p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <ScanEye className="h-4 w-4 flex-shrink-0 text-coral" />
          <span className="text-xs font-semibold text-navy">AI Inspection · Virtual Observer</span>
          <span className="rounded-full border border-coral/20 bg-white/70 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-coral">
            No physical visit
          </span>
        </div>
        <ol className="flex items-center gap-1 overflow-x-auto">
          {AI_NODE.subSteps.map((step, i) => {
            const StepIcon = ICONS[step.icon] || Bot;
            const stepDone = i < subActive;
            const stepCurrent = i === subActive;
            return (
              <li key={step.label} className="flex min-w-[120px] flex-1 items-center gap-1.5">
                <span
                  className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full ${
                    stepDone ? 'bg-emerald-500 text-white' : stepCurrent ? 'bg-coral text-white shadow-[0_0_8px_rgba(251,113,133,0.5)]' : 'border-2 border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {stepDone ? <Check className="h-3 w-3" strokeWidth={3} /> : <StepIcon className="h-3 w-3" />}
                </span>
                <span className={`text-[10px] font-medium leading-tight ${stepCurrent ? 'text-coral-dark' : stepDone ? 'text-slate-600' : 'text-slate-400'}`}>
                  {step.label}
                </span>
                {i < AI_NODE.subSteps.length - 1 && (
                  <span className={`mx-0.5 h-[2px] flex-1 ${stepDone ? 'bg-emerald-300' : 'bg-slate-200'}`} />
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {rejected && (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-red-600">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
          Application rejected — it did not complete the pipeline. See the decision banner for the recorded outcome.
        </p>
      )}
    </motion.div>
  );
}
