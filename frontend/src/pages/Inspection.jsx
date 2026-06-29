import { useEffect, useRef, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link, useNavigate } from 'react-router-dom';
import * as Icons from '../lib/icons.js';
import {
  ScanEye, Camera, CameraOff, Play, Square, Sparkles, AlertTriangle, Loader2,
  CheckCircle2, Circle, FileText, ImagePlus, Trash2, Activity, ShieldCheck, Armchair, Brain,
} from 'lucide-react';
import { useObjectDetector } from '../components/inspection/useObjectDetector.js';
import { useServerDetector } from '../components/inspection/useServerDetector.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getInspection,
  startInspection,
  addInspectionEvents,
  updateInspectionCounts,
  completeInspection,
  uploadInspectionEvidence,
  analyzeInspection,
} from '../api/inspectionApi.js';
import { EQUIPMENT_CHECKLIST, COCO_TO_REQUIREMENT, WORKFLOWS } from '../lib/data.js';
import { Atmosphere } from '../components/public/Atmosphere.jsx';
import { Badge } from '../components/public/Badge.jsx';
import { DentalVector } from '../components/public/DentalVector.jsx';

// requirement-key → box colour
const REQ_COLOR = {
  dental_chair: '#FB7185',
  hospital_bed: '#3B82F6',
  faculty: '#34D8C4',
  radiology: '#FCD34D',
  scrub: '#A78BFA',
  sterilisation: '#22C55E',
  pharmacy: '#F97316',
};

function fmtTime(d) {
  return d.toLocaleTimeString('en-IN', { hour12: false });
}

export default function Inspection() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const startRef = useRef(0);
  const seenRef = useRef(new Set()); // requirement keys already logged
  const countsRef = useRef({}); // peak simultaneous count per requirement key
  const sessionIdRef = useRef(null); // Node backend inspection session id
  const eventBufferRef = useRef([]); // detection events pending batch flush
  const persistRef = useRef(false);
  const [detectionSessionId, setDetectionSessionId] = useState(null);

  // Detection engine: in-browser (TF.js COCO-SSD) or server (FastAPI + YOLOv11n).
  const [engine, setEngine] = useState('browser');
  const browserDet = useObjectDetector();
  const serverDet = useServerDetector({ enabled: engine === 'server', sessionId: detectionSessionId });
  const active = engine === 'server' ? serverDet : browserDet;
  const modelStatus = active.status;
  const modelError = active.error;
  const detect = active.detect;

  // Persist the run to a real Node-backend inspection session (field roles only).
  const { user } = useAuth();
  const canPersist = !!user && ['inspector', 'assessor', 'dci', 'admin'].includes(user.role);
  const [persist, setPersist] = useState(false);
  const [sessionInfo, setSessionInfo] = useState(null); // { inspectionNo, sessionId }
  const [serverResult, setServerResult] = useState(null); // { score, verdict }
  const [saveError, setSaveError] = useState(null);
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    persistRef.current = persist && canPersist;
  }, [persist, canPersist]);

  const [searchParams, setSearchParams] = useSearchParams();
  const processKey = searchParams.get('process') || 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG';
  const linkedSessionId = searchParams.get('session');
  const workflow = WORKFLOWS.find((w) => w.key === processKey) || WORKFLOWS[0];

  useEffect(() => {
    if (!linkedSessionId || !canPersist) return;
    getInspection(linkedSessionId)
      .then((session) => {
        sessionIdRef.current = session._id;
        setDetectionSessionId(session._id);
        setSessionInfo({
          inspectionNo: session.inspectionNo,
          sessionId: session._id,
          applicationNo: session.applicationId?.applicationNo,
          applicationStatus: session.applicationId?.status,
        });
        setPersist(true);
        setCounts(session.summaryCounts || {});
        countsRef.current = session.summaryCounts || {};
        setEvidence((session.evidence || []).map((item) => ({
          id: item._id,
          url: item.fileUrl,
          time: item.capturedAt ? fmtTime(new Date(item.capturedAt)) : '',
        })));
      })
      .catch((error) => setSaveError(error.message));
  }, [linkedSessionId, canPersist]);

  const [cameraReady, setCameraReady] = useState(false);
  const [camError, setCamError] = useState(null);
  const [running, setRunning] = useState(false);
  const [demo, setDemo] = useState(false);
  const [counts, setCounts] = useState({}); // mirror of countsRef for render
  const [log, setLog] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [fps, setFps] = useState(0);
  const [rawObjects, setRawObjects] = useState(0);

  const pushLog = useCallback((entry) => {
    setLog((l) => [{ ...entry, time: fmtTime(new Date()), id: `${Date.now()}-${Math.random()}` }, ...l].slice(0, 60));
  }, []);

  // ── camera control ──────────────────────────────────────────────
  async function startCamera() {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setDemo(false);
    } catch (e) {
      setCamError(e.message || 'Camera permission denied.');
      setCameraReady(false);
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraReady(false);
  }

  // Run demo: play the bundled sample walkthrough video and run the SAME real
  // object detector on its frames (mock/demo source — no camera required).
  async function startDemo() {
    stopCamera();
    setCamError(null);
    setDemo(true);
    const v = videoRef.current;
    if (v) {
      v.srcObject = null;
      v.src = '/videos/demo-inspection.mp4';
      v.loop = true;
      v.muted = true;
      v.playsInline = true;
      try {
        await v.play();
      } catch (e) {
        setCamError(e.message || 'Could not play the demo video.');
        setDemo(false);
        return;
      }
    }
    setCameraReady(true);
    resetRun();
    if ((persist || linkedSessionId) && canPersist) await startPersistedSession();
    pushLog({ kind: 'system', text: `Demo inspection started — ${workflow.short} (purpose: ${workflow.purpose}).` });
    setRunning(true);
  }

  // ── reset accumulators ──────────────────────────────────────────
  function resetRun() {
    seenRef.current = new Set();
    countsRef.current = {};
    eventBufferRef.current = [];
    if (!linkedSessionId) {
      sessionIdRef.current = null;
      setDetectionSessionId(null);
    }
    setCounts({});
    setLog([]);
    if (!linkedSessionId) setSessionInfo(null);
    setServerResult(null);
    setSaveError(null);
    startRef.current = performance.now();
  }

  // ── Node-backend session persistence ────────────────────────────
  async function startPersistedSession() {
    try {
      setSaveError(null);
      if (linkedSessionId) {
        const session = await getInspection(linkedSessionId);
        sessionIdRef.current = session._id;
        setDetectionSessionId(session._id);
        setSessionInfo({
          inspectionNo: session.inspectionNo,
          sessionId: session._id,
          applicationNo: session.applicationId?.applicationNo,
          applicationStatus: session.applicationId?.status,
        });
        if (session.status === 'Scheduled') await startInspection(session._id, { mode: demo ? 'Demo' : 'Live' });
        pushLog({ kind: 'system', text: `Linked inspection session ${session.inspectionNo} ready.` });
        return;
      }
      throw new Error('Open a scheduled inspection from Dashboard > Inspections to save evidence and counts.');
    } catch (e) {
      setSaveError(e.message);
      sessionIdRef.current = null;
      setDetectionSessionId(null);
    }
  }

  async function flushEvents() {
    const sid = sessionIdRef.current;
    if (!sid || eventBufferRef.current.length === 0) return;
    const batch = eventBufferRef.current;
    eventBufferRef.current = [];
    try {
      await addInspectionEvents(sid, batch);
    } catch {
      /* best-effort; drop on failure */
    }
  }

  async function finalizeSession() {
    const sid = sessionIdRef.current;
    if (!sid) return;
    try {
      await flushEvents();
      await updateInspectionCounts(sid, countsRef.current);
      const res = await completeInspection(sid, { summaryCounts: countsRef.current });
      setServerResult({ score: res.score, verdict: res.verdict });
      pushLog({ kind: 'system', text: `Server verdict: ${res.verdict} (${res.score}%) — session ${sessionInfo?.inspectionNo || sid}.` });
    } catch (e) {
      setSaveError(e.message);
    }
  }

  async function toggleRun() {
    if (running) {
      setRunning(false);
      if (persistRef.current && sessionIdRef.current) await finalizeSession();
      return;
    }
    if (!demo && !cameraReady) return;
    resetRun();
    if ((persist || linkedSessionId) && canPersist) await startPersistedSession();
    pushLog({ kind: 'system', text: `${demo ? 'Demo' : 'Live'} inspection started — ${workflow.short} (purpose: ${workflow.purpose}).` });
    setRunning(true);
  }

  // ── per-requirement count + log bookkeeping ─────────────────────
  function ingest(predictions) {
    // group by requirement key for this frame
    const frame = {};
    for (const p of predictions) {
      const key = COCO_TO_REQUIREMENT[p.class];
      if (!key) continue;
      frame[key] = (frame[key] || 0) + 1;
    }
    let changed = false;
    for (const [key, n] of Object.entries(frame)) {
      const prev = countsRef.current[key] || 0;
      if (n > prev) {
        countsRef.current[key] = n;
        changed = true;
      }
      if (!seenRef.current.has(key)) {
        seenRef.current.add(key);
        const item = EQUIPMENT_CHECKLIST.find((e) => e.key === key);
        const best = predictions.filter((p) => COCO_TO_REQUIREMENT[p.class] === key).sort((a, b) => b.score - a.score)[0];
        pushLog({ kind: 'detect', key, text: `Detected ${item?.label || key}`, conf: best ? Math.round(best.score * 100) : null });
        if (persistRef.current) {
          eventBufferRef.current.push({
            eventType: 'detect',
            requirementKey: key,
            objectClass: best?.class,
            confidence: best ? Number(best.score.toFixed(3)) : undefined,
            bbox: best?.bbox?.map((n) => Math.round(n)),
            text: `Detected ${item?.label || key}`,
          });
        }
      }
    }
    if (changed) setCounts({ ...countsRef.current });
  }

  // ── drawing ─────────────────────────────────────────────────────
  function draw(predictions, w, h) {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    canvasRef.current.width = w;
    canvasRef.current.height = h;
    ctx.clearRect(0, 0, w, h);

    for (const p of predictions) {
      const key = COCO_TO_REQUIREMENT[p.class];
      const color = REQ_COLOR[key] || 'rgba(148,163,184,0.7)';
      const [x, y, bw, bh] = p.bbox;
      ctx.lineWidth = key ? 3 : 1.5;
      ctx.strokeStyle = color;
      ctx.strokeRect(x, y, bw, bh);
      const item = key ? EQUIPMENT_CHECKLIST.find((e) => e.key === key) : null;
      const label = `${item ? item.label.split(' / ')[0] : p.class} ${Math.round(p.score * 100)}%`;
      ctx.font = '600 13px Inter, sans-serif';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 20, tw, 20);
      ctx.fillStyle = key ? '#1E1B4B' : '#fff';
      ctx.fillText(label, x + 5, y - 6);
    }
  }

  // ── detection loop ──────────────────────────────────────────────
  useEffect(() => {
    if (!running) {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    let last = performance.now();
    let frames = 0;
    let acc = 0;
    let alive = true;

    async function loop() {
      if (!alive) return;
      const now = performance.now();
      const dt = now - last;
      last = now;
      acc += dt;
      frames++;
      if (acc >= 500) {
        setFps(Math.round((frames * 1000) / acc));
        frames = 0;
        acc = 0;
      }

      let predictions = [];
      const w = videoRef.current?.videoWidth || 960;
      const h = videoRef.current?.videoHeight || 540;

      if (videoRef.current && videoRef.current.readyState >= 2) {
        predictions = await detect(videoRef.current);
      }

      setRawObjects(predictions.length);
      ingest(predictions);
      draw(predictions, w, h);

      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);
    // Batch-flush buffered detection events to the backend every 3s.
    const flushTimer = persistRef.current ? setInterval(flushEvents, 3000) : null;
    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
      if (flushTimer) clearInterval(flushTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, demo, engine]);

  // cleanup on unmount
  useEffect(() => () => stopCamera(), []);

  // ── advance to next step: run AI analysis on the completed session ──
  async function runAnalysis() {
    const sid = sessionInfo?.sessionId || linkedSessionId;
    if (!sid) return;
    setAnalysisBusy(true);
    setSaveError(null);
    try {
      const res = await analyzeInspection(sid);
      pushLog({ kind: 'system', text: `AI analysis complete — ${res.findings ?? 0} finding(s); case now ${res.applicationStatus || 'AI + Observer'}.` });
      navigate('/dashboard/inspections');
    } catch (e) {
      setSaveError(e.message);
    } finally {
      setAnalysisBusy(false);
    }
  }

  // ── snapshot ────────────────────────────────────────────────────
  function captureSnapshot() {
    const w = videoRef.current?.videoWidth || 960;
    const h = videoRef.current?.videoHeight || 540;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (videoRef.current) {
      ctx.drawImage(videoRef.current, 0, 0, w, h);
    }
    if (canvasRef.current) ctx.drawImage(canvasRef.current, 0, 0, w, h);
    const url = c.toDataURL('image/jpeg', 0.7);
    setEvidence((e) => [{ url, time: fmtTime(new Date()), id: Date.now() }, ...e].slice(0, 12));
    pushLog({ kind: 'snapshot', text: 'Evidence snapshot captured.' });
    // Upload to the backend session when persisting.
    if (persistRef.current && sessionIdRef.current) {
      uploadInspectionEvidence(sessionIdRef.current, { dataUrl: url, remarks: 'Walkthrough snapshot' }).catch(() => {});
    }
  }

  // ── compliance scoring (presence-weighted; critical ×2) ─────────
  const checklist = EQUIPMENT_CHECKLIST.map((item) => {
    const detected = counts[item.key] || 0;
    return { ...item, detected, satisfied: detected >= 1 };
  });
  const totalW = checklist.reduce((a, c) => a + (c.critical ? 2 : 1), 0);
  const gotW = checklist.reduce((a, c) => a + (c.satisfied ? (c.critical ? 2 : 1) : 0), 0);
  const score = Math.round((gotW / totalW) * 100);
  const verdict = score >= 80 ? 'Recommended' : score >= 50 ? 'Conditional' : 'Deficient';
  const verdictColor = score >= 80 ? '#22C55E' : score >= 50 ? '#FCD34D' : '#FB7185';

  return (
    <div>
      {/* hero */}
      <section className="public-banner-opaque relative overflow-hidden bg-gradient-to-br from-navy via-clinic-900 to-azure-dark text-white">
        <img
          src="/images/dental-inspection.webp"
          alt="Dental inspection team reviewing clinic equipment"
          className="absolute inset-y-0 right-0 h-full w-full object-cover opacity-25 lg:w-[58%] lg:opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/25" />
        <div className="absolute inset-0 dot-grid opacity-25" />
        <Atmosphere variant="dark" />
        <div className="pointer-events-none absolute -top-10 right-1/4 h-80 w-80 rounded-full bg-coral/20 blur-xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          {linkedSessionId && (
            <Link to="/dashboard/inspections" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 transition hover:text-white">
              ← Back to inspections
            </Link>
          )}
          <Badge tone="coral" icon={ScanEye} className="mb-3">DantaDrishti · दंतदृष्टि · Live AI Inspection</Badge>
          <h1 className="mb-2 font-display text-3xl md:text-4xl">Online video-based equipment inspection</h1>
          <p className="mb-5 max-w-2xl text-white/80">
            Stream a live walkthrough; the in-browser AI detects dental chairs, X-ray units, hospital beds, sterilisation supplies
            and faculty against DCI Annexure-II. No video leaves your device.
          </p>

          {/* inspection-type context + selector */}
          <div className="flex max-w-3xl flex-col gap-3 rounded-2xl border border-white/15 bg-white/10 p-3 sm:flex-row sm:items-center">
            <label className="text-xs uppercase tracking-wider text-white/70 sm:w-32 flex-shrink-0">Inspection type</label>
            <select
              value={processKey}
              onChange={(e) => setSearchParams({ process: e.target.value })}
              className="flex-1 bg-white text-navy rounded-lg px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-gold"
            >
              {WORKFLOWS.map((w) => (
                <option key={w.key} value={w.key}>{w.n}. {w.short} — {w.name}</option>
              ))}
            </select>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy bg-gold px-3 py-1.5 rounded-lg whitespace-nowrap">
              Purpose: {workflow.purpose}
            </span>
          </div>
          <p className="mt-3 text-sm text-white/70 max-w-3xl flex items-start gap-2">
            <Armchair className="w-4 h-4 mt-0.5 flex-shrink-0 text-gold" />
            <span><strong className="text-white/90">Dental-chair requirement for this type:</strong> {workflow.chairs}</span>
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-6 sm:px-6 sm:py-8 grid lg:grid-cols-[1fr_380px] gap-6">
        {/* ── LEFT: video + controls + log ── */}
        <div className="space-y-5">
          {/* model status banner */}
          <ModelBanner status={modelStatus} error={modelError} demo={demo} engine={engine} backend={serverDet.backend} />

          {/* video stage */}
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/15 bg-navy-dark shadow-glass-lg sm:aspect-video sm:rounded-3xl">
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" muted playsInline />
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
            {running && <div className="scanline" />}

            {/* idle overlay */}
            {!running && !cameraReady && !demo && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center gap-4 p-6 bg-gradient-to-br from-navy/95 to-clinic-900/95">
                <ScanEye className="w-12 h-12 text-clinic-300" />
                <div>
                  <p className="text-white font-display text-xl mb-1">Start an inspection</p>
                  <p className="text-white/60 text-sm max-w-sm">Enable your camera for a live walkthrough, or run the demo to play a sample walkthrough video with live AI detection.</p>
                </div>
                <div className="flex flex-wrap gap-3 justify-center">
                  <button onClick={startCamera} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-clinic text-white font-semibold hover:bg-clinic-600 transition">
                    <Camera className="w-4 h-4" /> Enable camera
                  </button>
                  <button onClick={startDemo} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-semibold hover:bg-white/20 transition">
                    <Play className="w-4 h-4" /> Run demo
                  </button>
                </div>
                {camError && <p className="text-coral-light text-xs flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> {camError}</p>}
              </div>
            )}

            {/* live HUD */}
            {running && (
              <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono sm:left-3 sm:top-3 sm:gap-3 sm:text-[11px]">
                <span className="inline-flex items-center gap-1.5 bg-black/50 text-coral-light px-2 py-1 rounded">
                  <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-coral opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-coral" /></span>
                  {demo ? 'DEMO' : 'LIVE'}
                </span>
                <span className="bg-black/50 text-clinic-200 px-2 py-1 rounded">{fps} FPS</span>
                <span className="bg-black/50 text-clinic-200 px-2 py-1 rounded">{rawObjects} objects</span>
              </div>
            )}
          </div>

          {/* detection engine toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Detection engine</span>
            <div className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 sm:inline-flex sm:w-auto">
              <button
                onClick={() => setEngine('browser')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${engine === 'browser' ? 'bg-clinic text-white' : 'text-slate-500 hover:text-navy'}`}
              >
                In-browser · COCO-SSD
              </button>
              <button
                onClick={() => setEngine('server')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${engine === 'server' ? 'bg-clinic text-white' : 'text-slate-500 hover:text-navy'}`}
              >
                Server · YOLOv11n
              </button>
            </div>

            {/* persist-to-session control */}
            {canPersist && linkedSessionId ? (
              <label className="w-full cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 sm:ml-auto sm:inline-flex sm:w-auto">
                <input
                  type="checkbox"
                  checked={persist}
                  disabled={running || Boolean(linkedSessionId)}
                  onChange={(e) => setPersist(e.target.checked)}
                  className="h-3.5 w-3.5 accent-clinic"
                />
                Linked to scheduled inspection
              </label>
            ) : (
              <span className="w-full text-[11px] text-slate-400 sm:ml-auto sm:w-auto">
                Open a started session from Dashboard &gt; Inspections to save evidence and counts.
              </span>
            )}
          </div>

          {/* session persistence status */}
          {(sessionInfo || serverResult || saveError) && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {sessionInfo && (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-clinic-50 px-3 py-1.5 font-mono text-xs font-semibold text-clinic-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> {sessionInfo.inspectionNo}
                  </span>
                  {sessionInfo.applicationNo && (
                    <span className="rounded-lg bg-azure/10 px-3 py-1.5 text-xs font-semibold text-azure-dark">
                      Application {sessionInfo.applicationNo} · {sessionInfo.applicationStatus}
                    </span>
                  )}
                </>
              )}
              {serverResult && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                  Server-verified: {serverResult.score}% · {serverResult.verdict}
                </span>
              )}
              {saveError && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-coral/10 px-3 py-1.5 text-xs font-semibold text-coral-dark">
                  <AlertTriangle className="h-3.5 w-3.5" /> {saveError}
                </span>
              )}
            </div>
          )}

          {/* next step — after the on-site capture, the AI inspector runs the AI
              analysis to generate findings and advance the case to observer review. */}
          {linkedSessionId && canPersist && !running && Object.keys(counts).length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-clinic-200 bg-clinic-50 px-4 py-3">
              <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-clinic-600" />
              <div className="mr-auto min-w-0 text-sm">
                <p className="font-semibold text-navy">Capture complete — next step</p>
                <p className="text-xs text-slate-500">Run the AI analysis to generate findings and advance the case to AI + Observer verification.</p>
              </div>
              <button
                onClick={runAnalysis}
                disabled={analysisBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-clinic px-4 py-2 text-sm font-semibold text-white transition hover:bg-clinic-600 disabled:opacity-50"
              >
                {analysisBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Brain className="h-4 w-4" />} Run AI analysis →
              </button>
              <Link
                to="/dashboard/inspections"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Back to inspections
              </Link>
            </div>
          )}

          {/* control bar */}
          <div className="mobile-control-bar flex flex-wrap items-center gap-3">
            <button
              onClick={toggleRun}
              disabled={!demo && !cameraReady}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                running ? 'bg-coral text-white hover:bg-coral-dark' : 'bg-clinic text-white hover:bg-clinic-600'
              }`}
            >
              {running ? <><Square className="w-4 h-4" /> Stop inspection</> : <><Play className="w-4 h-4" /> Start inspection</>}
            </button>
            {cameraReady ? (
              <button onClick={stopCamera} className="btn-secondary"><CameraOff className="w-4 h-4" /> Turn off camera</button>
            ) : (
              <button onClick={startCamera} className="btn-secondary"><Camera className="w-4 h-4" /> Enable camera</button>
            )}
            <button onClick={startDemo} className="btn-secondary"><Sparkles className="w-4 h-4" /> Demo mode</button>
            <button onClick={captureSnapshot} disabled={!running} className="btn-secondary disabled:opacity-40"><ImagePlus className="w-4 h-4" /> Capture evidence</button>
            <button onClick={() => window.print()} className="btn-accent ml-auto"><FileText className="w-4 h-4" /> Export report</button>
          </div>

          {/* detection log */}
          <div className="glass-card">
            <div className="flex items-center gap-2 px-5 py-3 border-b border-slate-100">
              <Activity className="w-4 h-4 text-clinic-600" />
              <h3 className="font-semibold text-navy text-sm">Detection log</h3>
              <span className="ml-auto text-xs text-slate-400">{log.length} events</span>
            </div>
            <div className="max-h-64 overflow-y-auto scrollbar-thin p-3 space-y-1.5">
              {log.length === 0 && <p className="text-sm text-slate-400 text-center py-6">No detections yet. Start an inspection.</p>}
              {log.map((e) => (
                <div key={e.id} className="flex items-center gap-2.5 text-sm px-2 py-1.5 rounded-lg hover:bg-slate-50">
                  <span className="font-mono text-[11px] text-slate-400 w-16 flex-shrink-0">{e.time}</span>
                  {e.kind === 'detect' ? <CheckCircle2 className="w-4 h-4 text-clinic-500 flex-shrink-0" />
                    : e.kind === 'snapshot' ? <ImagePlus className="w-4 h-4 text-azure flex-shrink-0" />
                    : <Circle className="w-4 h-4 text-slate-300 flex-shrink-0" />}
                  <span className="text-slate-700 flex-1">{e.text}</span>
                  {e.conf != null && <span className="text-xs font-mono font-semibold text-clinic-700">{e.conf}%</span>}
                </div>
              ))}
            </div>
          </div>

          {/* evidence */}
          {evidence.length > 0 && (
            <div className="glass-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-clinic-600" />
                <h3 className="font-semibold text-navy text-sm">Evidence ({evidence.length})</h3>
                <button onClick={() => setEvidence([])} className="ml-auto text-xs text-slate-400 hover:text-coral inline-flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Clear</button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {evidence.map((ev) => (
                  <div key={ev.id} className="relative rounded-lg overflow-hidden border border-slate-200">
                    <img src={ev.url} alt="evidence" className="w-full aspect-video object-cover" />
                    <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] font-mono px-1 py-0.5">{ev.time}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── RIGHT: checklist + score ── */}
        <aside className="space-y-5">
          {/* score card */}
          <div className="glass-card p-6 text-center">
            <p className="text-xs uppercase tracking-widest text-slate-400 mb-3">Live compliance</p>
            <div className="relative w-32 h-32 mx-auto mb-3">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r="52" fill="none" stroke="#E2E8F0" strokeWidth="12" />
                <circle cx="60" cy="60" r="52" fill="none" stroke={verdictColor} strokeWidth="12" strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 2 * Math.PI * 52} ${2 * Math.PI * 52}`} className="transition-all duration-700" />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-4xl text-navy">{score}%</span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold" style={{ background: `${verdictColor}1a`, color: verdictColor }}>
              <ShieldCheck className="w-4 h-4" /> {verdict}
            </span>
            <p className="text-xs text-slate-400 mt-3">{gotW}/{totalW} weighted categories · critical items ×2</p>
          </div>

          {/* checklist */}
          <div className="glass-card">
            <div className="border-b border-slate-100 px-5 py-3">
              <h3 className="font-semibold text-navy text-sm">Annexure-II checklist</h3>
            </div>
            <div className="p-3 space-y-1.5">
              {checklist.map((item) => {
                const Icon = Icons[item.icon] || Icons.Box;
                return (
                  <div key={item.key} className={`group flex items-start gap-3 p-3 rounded-xl border transition ${item.satisfied ? 'border-clinic-200 bg-clinic-50/50' : 'border-slate-100'}`}>
                    <DentalVector
                      variant={item.key === 'dental_chair' ? 'chair' : item.key === 'faculty' ? 'dentist' : item.key === 'hospital_bed' ? 'hospital' : 'inspection'}
                      accent={REQ_COLOR[item.key]}
                      className="h-12 w-12 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-navy leading-tight">{item.label}</p>
                        {item.critical && <span className="text-[9px] font-bold uppercase tracking-wider text-coral bg-coral/10 px-1.5 py-0.5 rounded">Critical</span>}
                      </div>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">{item.clause}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        <span className="font-semibold text-navy">{item.detected} detected</span>
                        {item.min > 1 && <span> · min {item.min} required</span>}
                      </p>
                    </div>
                    {item.satisfied
                      ? <CheckCircle2 className="w-5 h-5 text-clinic-500 flex-shrink-0" />
                      : <Circle className="w-5 h-5 text-slate-300 flex-shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed px-1">
            Detection runs on-device via TensorFlow.js (COCO-SSD). Generic classes are mapped to DCI equipment categories for demonstration;
            a production deployment would use a model fine-tuned on dental instruments. Statutory minimums (e.g. 10 chairs, 100 beds) are verified
            across the full walkthrough, not a single frame.
          </p>
        </aside>
      </section>
    </div>
  );
}

function ModelBanner({ status, error, demo, engine, backend }) {
  if (demo) {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-azure/10 border border-azure/20 text-azure-dark text-sm">
        <Sparkles className="w-4 h-4" /> Demo mode — playing a sample walkthrough video with live AI detection.
      </div>
    );
  }
  const isServer = engine === 'server';
  if (status === 'ready') {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-clinic-50 border border-clinic-200 text-clinic-700 text-sm">
        <CheckCircle2 className="w-4 h-4" />
        {isServer
          ? `Server detection ready (FastAPI · YOLOv11n${backend ? ` · ${backend}` : ''}) — frames sent to /api/detect.`
          : 'AI model loaded (COCO-SSD · TensorFlow.js) — running in-browser.'}
      </div>
    );
  }
  if (status === 'error') {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-coral/10 border border-coral/20 text-coral-dark text-sm">
        <AlertTriangle className="w-4 h-4" />
        {isServer
          ? `Detection service unreachable (${error}). Start it on :8000 or switch to In-browser / Demo.`
          : `Could not load the AI model (${error}). Use Demo mode to preview the workflow.`}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-sm">
      <Loader2 className="w-4 h-4 animate-spin" /> {isServer ? 'Connecting to detection service…' : 'Loading AI detection model…'}
    </div>
  );
}
