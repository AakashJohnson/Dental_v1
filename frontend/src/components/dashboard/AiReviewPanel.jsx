// ──────────────────────────────────────────────────────────────────────────
// AiReviewPanel — Task 3 AI pre-review.
//
// DCI/Admin run an automated completeness/eligibility screen on a submitted
// application. The result (Passed / Deficient + score + findings) gates the
// "Assign Virtual Observer" step. Owners see a read-only view of the outcome.
// ──────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Bot, Loader2, CheckCircle2, AlertTriangle, XCircle, Gauge } from 'lucide-react';
import { runAiReview } from '../../api/applicationApi.js';

const STATUS = {
  Passed: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-700', icon: CheckCircle2 },
  Deficient: { cls: 'border-red-200 bg-red-50 text-red-600', icon: XCircle },
  Pending: { cls: 'border-slate-200 bg-slate-50 text-slate-500', icon: Gauge },
};

function FindingRow({ f }) {
  const ok = f.ok;
  return (
    <div className="flex items-start gap-2 border-b border-slate-100 py-2 last:border-0">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
      ) : f.severity === 'critical' ? (
        <XCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-500" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-navy">{f.label}</p>
        {f.detail && <p className="mt-0.5 text-[11px] text-slate-500">{f.detail}</p>}
      </div>
      {!ok && (
        <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${f.severity === 'critical' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'}`}>
          {f.severity}
        </span>
      )}
    </div>
  );
}

export default function AiReviewPanel({ applicationId, aiReview, canRun = false, onReviewed }) {
  const [review, setReview] = useState(aiReview || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run() {
    setBusy(true);
    setError('');
    try {
      const res = await runAiReview(applicationId);
      const r = res?.aiReview || res;
      setReview(r);
      onReviewed?.(r, res?.status);
    } catch (e) {
      setError(e?.message || 'Could not run the AI review.');
    } finally {
      setBusy(false);
    }
  }

  const status = review?.status || 'Pending';
  const meta = STATUS[status] || STATUS.Pending;
  const Icon = meta.icon;

  return (
    <section className="rounded-xl border border-slate-200 bg-white/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-navy">
          <Bot className="h-4 w-4 text-clinic-600" /> AI pre-review
        </h4>
        <div className="flex items-center gap-2">
          {review?.score != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-clinic-50 px-2.5 py-1 text-xs font-bold text-clinic-700">
              <Gauge className="h-3.5 w-3.5" /> {review.score}%
            </span>
          )}
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.cls}`}>
            <Icon className="h-3.5 w-3.5" /> {status}
          </span>
        </div>
      </div>

      {!review && (
        <p className="mb-3 text-xs text-slate-500">
          Run an automated screen of mandatory documents, 50/100-seat requirements, medical attachment, hospital distance and faculty records before assigning a virtual observer.
        </p>
      )}

      {Array.isArray(review?.findings) && review.findings.length > 0 && (
        <div className="mb-3 rounded-lg border border-slate-100 bg-slate-50/60 px-3">
          {review.findings.map((f, i) => <FindingRow key={f.key || i} f={f} />)}
        </div>
      )}

      {review?.reviewedAt && (
        <p className="mb-2 text-[11px] text-slate-400">Last run {new Date(review.reviewedAt).toLocaleString()} · model {review.model || '—'}</p>
      )}

      {error && <p className="mb-2 flex items-center gap-1.5 text-xs text-coral-dark"><AlertTriangle className="h-3.5 w-3.5" /> {error}</p>}

      {canRun && (
        <button
          type="button"
          onClick={run}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-clinic px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />} {review ? 'Re-run AI review' : 'Run AI review'}
        </button>
      )}
    </section>
  );
}
