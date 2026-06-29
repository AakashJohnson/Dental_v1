import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Brain, CheckCircle2, Circle, Eye, Loader2, ShieldCheck,
  ThumbsDown, ThumbsUp, UserCheck, Video, MinusCircle, ChevronDown, ListChecks, PlayCircle, Wand2,
} from 'lucide-react';
import { PageTitle } from './DashboardLayout.jsx';
import { Spinner, StatusBadge, EmptyState } from './ui.jsx';
import { listInspections, getInspection, observerReviewInspection } from '../../api/inspectionApi.js';
import { EQUIPMENT_CHECKLIST } from '../../lib/data.js';

export default function ObserverReview() {
  const [params] = useSearchParams();
  const sessionId = params.get('session');
  if (sessionId) return <ReviewOne sessionId={sessionId} />;
  return <ReviewQueue />;
}

function ReviewQueue() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    // Observer reviews any inspection that has reached (or passed) AI analysis,
    // regardless of modality — self-walkthrough, on-site Live, or Demo.
    const REVIEWABLE = ['AIAnalysed', 'WalkthroughDone', 'ObserverReview', 'Reviewed', 'Accepted', 'Rejected', 'Submitted'];
    listInspections().then((all) => setItems((all || []).filter((s) => REVIEWABLE.includes(s.status))))
      .catch(() => setItems([]));
  }, []);
  if (!items) return <Spinner label="Loading review queue…" />;
  const pending = items.filter((s) => ['AIAnalysed', 'WalkthroughDone'].includes(s.status));
  const done = items.filter((s) => !['AIAnalysed', 'WalkthroughDone'].includes(s.status));
  return (
    <div>
      <PageTitle title="Observer Review" subtitle="Remotely review AI walkthroughs and record your sign-off." />
      {pending.length === 0 && done.length === 0 ? (
        <EmptyState icon={Eye} title="Nothing to review yet" hint="Walkthroughs appear here once the institute records them and AI completes analysis." />
      ) : (
        <div className="space-y-3">
          {pending.map((s) => <QueueCard key={s._id} s={s} pending />)}
          {done.map((s) => <QueueCard key={s._id} s={s} />)}
        </div>
      )}
    </div>
  );
}

function QueueCard({ s, pending }) {
  return (
    <Link to={`/dashboard/observer?session=${s._id}`} className="dashboard-panel group flex flex-wrap items-center gap-3 p-4 transition hover:-translate-y-0.5">
      <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: pending ? 'linear-gradient(135deg,#7C6FF0,#3B82F6)' : 'linear-gradient(135deg,#94A3B8,#64748B)' }}><Video className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2"><span className="font-mono text-sm font-semibold text-navy">{s.inspectionNo}</span><StatusBadge status={s.status} />{s.verdict && <StatusBadge status={s.verdict} />}</div>
        <p className="text-xs text-slate-500">{s.collegeId?.name ? `${s.collegeId.name} · ` : ''}{s.applicationId?.applicationNo} · {s.workflowKey?.replace('-', ' ')} · AI score {s.score ?? '—'}%</p>
      </div>
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-clinic-700">{pending ? 'Review now' : 'View'} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" /></span>
    </Link>
  );
}

function ReviewOne({ sessionId }) {
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [remarks, setRemarks] = useState('');
  const [ownVerdict, setOwnVerdict] = useState(null);
  const [agreesWithAi, setAgreesWithAi] = useState(null);
  const [signoffs, setSignoffs] = useState({}); // deptKey -> { verified, remarks }
  const [expanded, setExpanded] = useState({}); // deptKey -> bool (override of default)
  const [busy, setBusy] = useState('');
  const labelOf = (k) => EQUIPMENT_CHECKLIST.find((e) => e.key === k)?.label || k;

  useEffect(() => {
    getInspection(sessionId).then((data) => {
      setS(data);
      const stored = data?.observerReview?.sectionSignoffs;
      if (Array.isArray(stored) && stored.length) {
        setSignoffs(Object.fromEntries(stored.map((x) => [x.key, { verified: !!x.verified, remarks: x.remarks || '' }])));
      }
    }).catch((e) => setError(e.message));
  }, [sessionId]);

  const departments = s?.equipmentReview?.departments || [];
  const setSignoff = (key, patch) => setSignoffs((p) => ({ ...p, [key]: { ...p[key], ...patch } }));
  const deficientOf = (d) => (d.items || []).filter((i) => !i.met).length;
  const isOpen = (d) => (expanded[d.key] !== undefined ? expanded[d.key] : deficientOf(d) > 0);
  const toggleOpen = (d) => setExpanded((p) => ({ ...p, [d.key]: !isOpen(d) }));
  const verifiedCount = departments.filter((d) => signoffs[d.key]?.verified).length;
  const allVerified = departments.length > 0 && verifiedCount === departments.length;

  // Demo helper — mark every department verified and pre-fill the verdict/AI
  // agreement so the sign-off can be exercised in one click during a walkthrough.
  const fillMock = () => {
    setSignoffs(Object.fromEntries(departments.map((d) => [d.key, { verified: true, remarks: signoffs[d.key]?.remarks || '' }])));
    if (!ownVerdict) setOwnVerdict(s?.verdict || 'Recommended');
    if (agreesWithAi === null) setAgreesWithAi(true);
  };

  async function decide(decision) {
    if (!ownVerdict) { setError('Record your independent verdict before signing off.'); return; }
    if (agreesWithAi === null) { setError('Indicate whether you agree with the AI assessment.'); return; }
    if (departments.length && !departments.every((d) => signoffs[d.key]?.verified)) {
      setError('Verify every equipment department against the proforma before signing off.'); return;
    }
    setBusy(decision); setError('');
    try {
      const sectionSignoffs = departments.map((d) => ({
        key: d.key, title: d.title, verified: !!signoffs[d.key]?.verified, remarks: signoffs[d.key]?.remarks || '',
      }));
      await observerReviewInspection(sessionId, { decision, remarks, ownVerdict, agreesWithAi, sectionSignoffs });
      const fresh = await getInspection(sessionId);
      setS(fresh);
    } catch (e) { setError(e.message); }
    finally { setBusy(''); }
  }

  if (error && !s) return <div className="dashboard-panel p-8 text-center text-coral-dark">{error}</div>;
  if (!s) return <Spinner label="Loading walkthrough…" />;
  const signed = s.observerReview?.decision;
  const blind = s.blind;

  return (
    <div>
      <div className="mb-4"><Link to="/dashboard/observer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">← Review queue</Link></div>
      <PageTitle title="Remote Observer Review" subtitle={`${s.caseCode || s.inspectionNo} · independent blind assessment`} />
      {blind && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-iris/30 bg-iris/10 px-3 py-2.5 text-sm text-iris-dark">
          <ShieldCheck className="h-4 w-4 flex-shrink-0" /> <span><b>Blind review.</b> The institution's identity is withheld to keep your assessment impartial — you review only the case records.</span>
        </div>
      )}
      {error && <div className="mb-4 flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark"><AlertTriangle className="h-4 w-4" />{error}</div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <div className="dashboard-panel p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-navy"><Video className="h-4 w-4 text-clinic-600" /> Recorded walkthrough</h3>
            {s.video?.fileUrl
              ? <video src={s.video.fileUrl} controls className="w-full rounded-xl border border-slate-200" />
              : <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">No recording uploaded yet.</p>}
          </div>

          {s.aiReport?.summary && (
            <div className="dashboard-panel p-5">
              <h3 className="mb-2 flex items-center gap-2 font-semibold text-navy"><Brain className="h-4 w-4 text-iris" /> AI assessment <span className="text-xs font-normal text-slate-400">({s.aiReport.model})</span></h3>
              <p className="text-sm text-slate-700">{s.aiReport.summary}</p>
              {s.aiAnalysis?.anomalies?.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {s.aiAnalysis.anomalies.map((a, i) => (
                    <p key={i} className="flex items-center gap-2 rounded-lg border border-coral/20 bg-coral/5 px-3 py-1.5 text-xs text-slate-600"><AlertTriangle className="h-3.5 w-3.5 text-coral" /> Declared <b>{a.claimed}</b> {labelOf(a.requirementKey)}, AI detected <b>{a.detected}</b> ({a.severity}).</p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="dashboard-panel p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-navy"><ShieldCheck className="h-4 w-4 text-clinic-600" /> Equipment proforma checklist <span className="text-xs font-normal text-slate-400">(VIII–IX · Annexure II)</span></h3>
              {departments.length > 0 && !signed && (
                <button type="button" onClick={fillMock} title="Demo: verify all departments and pre-fill the sign-off"
                  className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-iris/30 bg-iris/10 px-2.5 py-1 text-[11px] font-semibold text-iris-dark transition hover:bg-iris/20">
                  <Wand2 className="h-3.5 w-3.5" /> Auto-fill mock
                </button>
              )}
              {departments.length > 0 && (
                <span className={`${signed ? 'ml-auto' : ''} inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${allVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-clinic-50 text-clinic-700'}`}>
                  <ListChecks className="h-3.5 w-3.5" /> {verifiedCount}/{departments.length} departments verified
                </span>
              )}
            </div>

            {departments.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">No equipment proforma data — run AI analysis first.</p>
            ) : (
              <>
                {/* When-to-check guidance — tells the observer exactly how to verify */}
                {!signed && (
                  <div className="mb-4 rounded-xl border border-iris/25 bg-iris/5 p-3.5">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-iris-dark"><Eye className="h-3.5 w-3.5" /> When &amp; how to check each department</p>
                    <ol className="space-y-1.5 text-xs text-slate-600">
                      <li className="flex gap-2"><span className="grid h-4 w-4 flex-shrink-0 place-items-center rounded-full bg-iris/15 text-[10px] font-bold text-iris-dark">1</span> <span><b>Play the walkthrough</b> above and follow the institute through each clinical department.</span></li>
                      <li className="flex gap-2"><span className="grid h-4 w-4 flex-shrink-0 place-items-center rounded-full bg-iris/15 text-[10px] font-bold text-iris-dark">2</span> <span>For each department below, confirm the listed equipment is <b>physically present</b> — focus on <span className="text-coral-dark">red shortfalls</span> and <b>★ critical</b> items.</span></li>
                      <li className="flex gap-2"><span className="grid h-4 w-4 flex-shrink-0 place-items-center rounded-full bg-iris/15 text-[10px] font-bold text-iris-dark">3</span> <span>Cross-check the <b>AI count</b> (camera-detected) against the declared number — large gaps are flagged as anomalies above.</span></li>
                      <li className="flex gap-2"><span className="grid h-4 w-4 flex-shrink-0 place-items-center rounded-full bg-iris/15 text-[10px] font-bold text-iris-dark">4</span> <span>Tick <b>Verified</b> once you've cross-checked the department; add a remark for any concern.</span></li>
                    </ol>
                    <p className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-white/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-500"><AlertTriangle className="h-3.5 w-3.5 text-gold-dark" /> All {departments.length} departments must be verified before you can sign off.</p>
                  </div>
                )}

                <div className="space-y-2.5">
                  {departments.map((d) => {
                    const sign = signoffs[d.key] || {};
                    const deficient = deficientOf(d);
                    const open = isOpen(d);
                    return (
                      <div key={d.key} className={`overflow-hidden rounded-xl border transition ${sign.verified ? 'border-emerald-200 bg-emerald-50/30' : deficient ? 'border-coral/30 bg-coral/5' : 'border-slate-200 bg-white'}`}>
                        {/* Department header — click to expand/collapse */}
                        <button type="button" onClick={() => toggleOpen(d)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
                          <ChevronDown className={`h-4 w-4 flex-shrink-0 text-slate-400 transition ${open ? '' : '-rotate-90'}`} />
                          {sign.verified
                            ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                            : deficient > 0
                              ? <AlertTriangle className="h-4 w-4 flex-shrink-0 text-coral" />
                              : <Circle className="h-4 w-4 flex-shrink-0 text-slate-300" />}
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-navy">{d.title}</span>
                          {deficient > 0 && <span className="rounded-full bg-coral/15 px-2 py-0.5 text-[10px] font-bold text-coral-dark">{deficient} short</span>}
                          <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">{(d.items || []).filter((i) => i.met).length}/{(d.items || []).length} ok</span>
                        </button>

                        {open && (
                          <div className="border-t border-slate-100 px-3 py-2.5">
                            {!signed && (
                              <p className="mb-2 flex items-center gap-1.5 text-[11px] text-iris-dark"><PlayCircle className="h-3.5 w-3.5 flex-shrink-0" /> Check this department in the walkthrough, then tick <b>Verified</b> on the right.</p>
                            )}
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {(d.items || []).map((i) => {
                                const mismatch = i.detected != null && i.detected < Number(i.available);
                                return (
                                  <div key={i.key} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${i.met ? 'border-emerald-100 bg-white' : 'border-coral/30 bg-coral/5'}`}>
                                    {i.met ? <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" /> : <Circle className="h-3.5 w-3.5 flex-shrink-0 text-coral" />}
                                    <span className="min-w-0 flex-1 truncate text-slate-600">{i.label}{i.critical ? <span title="Critical item" className="text-coral"> ★</span> : ''}</span>
                                    <span className={`font-mono text-[11px] ${i.met ? 'text-navy' : 'font-bold text-coral-dark'}`} title="declared / required">{i.available}/{i.required}</span>
                                    {i.detected != null && (
                                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${mismatch ? 'bg-gold/15 text-amber-700' : 'bg-slate-100 text-slate-500'}`} title="AI camera-detected">AI {i.detected}</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${sign.verified ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500 hover:bg-slate-50'} ${signed ? 'pointer-events-none opacity-70' : ''}`}>
                                <input type="checkbox" className="hidden" disabled={!!signed} checked={!!sign.verified} onChange={(e) => setSignoff(d.key, { verified: e.target.checked })} />
                                {sign.verified ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />} {sign.verified ? 'Verified' : 'Mark verified'}
                              </label>
                              {!signed && (
                                <input value={sign.remarks || ''} onChange={(e) => setSignoff(d.key, { remarks: e.target.value })} placeholder="Department remark (optional)…"
                                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-navy outline-none focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20" />
                              )}
                            </div>
                            {signed && sign.remarks && <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"><b>Remark:</b> {sign.remarks}</p>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Sign-off panel */}
        <aside>
          <div className="dashboard-panel sticky top-4 p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: 'linear-gradient(135deg,#7C6FF0,#3B82F6)' }}><UserCheck className="h-5 w-5" /></span>
              <div><h3 className="font-semibold text-navy">Observer Sign-off</h3><p className="text-xs text-slate-500">AI score {s.score ?? '—'}% · {s.verdict || 'Pending'}</p></div>
            </div>

            {signed ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-clinic-200 bg-clinic-50/50 p-3 text-center">
                  <CheckCircle2 className="mx-auto mb-1 h-6 w-6 text-clinic-500" />
                  <p className="text-sm font-semibold text-navy">Signed: {s.observerReview.decision}</p>
                  {s.observerReview.ownVerdict && <p className="text-xs text-slate-500">Observer verdict: <b>{s.observerReview.ownVerdict}</b> · {s.observerReview.agreesWithAi ? 'agreed with AI' : 'differed from AI'}</p>}
                  {s.observerReview.signedAt && <p className="text-xs text-slate-400">{new Date(s.observerReview.signedAt).toLocaleString('en-IN')}</p>}
                </div>
                {s.observerReview.remarks && <p className="rounded-lg bg-slate-50 p-2.5 text-sm text-slate-600">{s.observerReview.remarks}</p>}
                <Link to={`/dashboard/report/${s._id}`} className="btn-primary w-full justify-center"><ArrowRight className="h-4 w-4" /> View full report</Link>
              </div>
            ) : (
              <>
                {/* Checklist progress gate — shows exactly when sign-off unlocks */}
                {departments.length > 0 && (
                  <div className={`mb-3 rounded-xl border p-3 ${allVerified ? 'border-emerald-200 bg-emerald-50/60' : 'border-gold/30 bg-gold/5'}`}>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                      <span className={allVerified ? 'text-emerald-700' : 'text-amber-700'}>{allVerified ? 'All departments verified' : 'Verify all departments first'}</span>
                      <span className="font-mono text-slate-500">{verifiedCount}/{departments.length}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white">
                      <div className="h-full rounded-full transition-all" style={{ width: `${Math.round((verifiedCount / departments.length) * 100)}%`, background: allVerified ? '#10B981' : '#FCD34D' }} />
                    </div>
                    {!allVerified && <p className="mt-1.5 text-[11px] text-slate-500">Tick each department in the checklist on the left to unlock sign-off.</p>}
                  </div>
                )}

                {/* Observer's independent verdict */}
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Your independent verdict</p>
                <div className="mb-3 grid grid-cols-3 gap-1.5">
                  {['Recommended', 'Conditional', 'Deficient'].map((v) => (
                    <button key={v} type="button" onClick={() => setOwnVerdict(v)}
                      className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${ownVerdict === v ? 'border-clinic-400 bg-clinic-50 text-clinic-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>{v}</button>
                  ))}
                </div>
                {/* Verify the AI assessment */}
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Do you agree with the AI? <span className="font-mono text-slate-400">(AI: {s.verdict || '—'})</span></p>
                <div className="mb-3 grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => setAgreesWithAi(true)} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${agreesWithAi === true ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Agree</button>
                  <button type="button" onClick={() => setAgreesWithAi(false)} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition ${agreesWithAi === false ? 'border-coral/40 bg-coral/10 text-coral-dark' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Disagree</button>
                </div>
                <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} placeholder="Observer report / observation remarks…"
                  className="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy outline-none focus:border-clinic/40 focus:ring-2 focus:ring-clinic/20" />
                {(() => {
                  const locked = !!busy || (departments.length > 0 && !allVerified);
                  return (
                    <div className="space-y-2">
                      <button disabled={locked} onClick={() => decide('Accepted')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-clinic px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">
                        {busy === 'Accepted' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />} Accept → EC Review
                      </button>
                      <button disabled={locked} onClick={() => decide('Conditional')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-gold-dark px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">
                        {busy === 'Conditional' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MinusCircle className="h-4 w-4" />} Conditional
                      </button>
                      <button disabled={locked} onClick={() => decide('Rejected')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-coral to-coral-dark px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0">
                        {busy === 'Rejected' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsDown className="h-4 w-4" />} Reject
                      </button>
                    </div>
                  );
                })()}
                <p className="mt-3 text-[11px] text-slate-400">{departments.length > 0 && !allVerified ? 'Verify all departments above to enable these actions.' : 'Your decision finalises the AI inspection and advances the application.'}</p>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
