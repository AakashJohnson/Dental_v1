import { useEffect, useRef, useState, useCallback } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  ScanEye, Camera, Square, Sparkles, AlertTriangle, Loader2, CheckCircle2,
  Circle, ShieldCheck, Clock, UserCheck, Video, Brain, ArrowRight,
} from 'lucide-react';
import { useObjectDetector } from '../components/inspection/useObjectDetector.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  getInspection, addInspectionEvents, updateInspectionCounts,
  uploadWalkthroughVideo, analyzeInspection,
} from '../api/inspectionApi.js';
import { EQUIPMENT_CHECKLIST, COCO_TO_REQUIREMENT } from '../lib/data.js';

const REQ_COLOR = {
  dental_chair: '#FB7185', hospital_bed: '#3B82F6', faculty: '#34D8C4',
  radiology: '#FCD34D', scrub: '#A78BFA', sterilisation: '#22C55E', pharmacy: '#F97316',
};

// Scripted demo scene (used when no camera) — objects appear progressively.
const DEMO_OBJECTS = [
  { cls: 'chair', t: 0.5, base: [0.05, 0.45, 0.2, 0.42] },
  { cls: 'person', t: 1.0, base: [0.42, 0.34, 0.13, 0.5] },
  { cls: 'chair', t: 1.8, base: [0.28, 0.5, 0.18, 0.38] },
  { cls: 'tv', t: 2.6, base: [0.72, 0.12, 0.22, 0.3] },
  { cls: 'chair', t: 3.2, base: [0.55, 0.55, 0.18, 0.37] },
  { cls: 'bed', t: 4.0, base: [0.08, 0.2, 0.34, 0.3] },
  { cls: 'sink', t: 4.8, base: [0.78, 0.62, 0.16, 0.26] },
  { cls: 'bottle', t: 5.4, base: [0.46, 0.7, 0.06, 0.18] },
  { cls: 'refrigerator', t: 6.2, base: [0.62, 0.28, 0.12, 0.4] },
];

const fmtClock = (d) => d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function Walkthrough() {
  const [params] = useSearchParams();
  const sessionId = params.get('session');
  const navigate = useNavigate();
  const { user } = useAuth();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const startRef = useRef(0);
  const seenRef = useRef(new Set());
  const countsRef = useRef({});
  const eventsRef = useRef([]);
  const aliveRef = useRef(false);

  const det = useObjectDetector();

  const [session, setSession] = useState(null);
  const [phase, setPhase] = useState('idle'); // idle | recording | processing | done
  const [demo, setDemo] = useState(false);
  const [counts, setCounts] = useState({});
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [camError, setCamError] = useState('');
  const [progress, setProgress] = useState('');
  const [ai, setAi] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    getInspection(sessionId).then(setSession).catch((e) => setError(e.message));
  }, [sessionId]);

  // ── detection bookkeeping ──
  const ingest = useCallback((preds) => {
    const frame = {};
    for (const p of preds) {
      const key = COCO_TO_REQUIREMENT[p.class];
      if (key) frame[key] = (frame[key] || 0) + 1;
    }
    let changed = false;
    for (const [key, n] of Object.entries(frame)) {
      if (n > (countsRef.current[key] || 0)) { countsRef.current[key] = n; changed = true; }
      if (!seenRef.current.has(key)) {
        seenRef.current.add(key);
        const best = preds.filter((p) => COCO_TO_REQUIREMENT[p.class] === key).sort((a, b) => b.score - a.score)[0];
        eventsRef.current.push({
          eventType: 'detect', requirementKey: key, objectClass: best?.class,
          confidence: best ? Number(best.score.toFixed(3)) : undefined,
          bbox: best?.bbox?.map((x) => Math.round(x)),
          text: `Detected ${EQUIPMENT_CHECKLIST.find((e) => e.key === key)?.label || key}`,
        });
      }
    }
    if (changed) setCounts({ ...countsRef.current });
  }, []);

  function drawScene(preds, w, h, useVideo) {
    const ctx = canvasRef.current.getContext('2d');
    canvasRef.current.width = w; canvasRef.current.height = h;
    if (useVideo && videoRef.current?.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#1E1B4B'); g.addColorStop(1, '#3730A3');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let x = 0; x < w; x += 44) ctx.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += 44) ctx.fillRect(0, y, w, 1);
    }
    for (const p of preds) {
      const key = COCO_TO_REQUIREMENT[p.class];
      const color = REQ_COLOR[key] || 'rgba(148,163,184,0.7)';
      const [x, y, bw, bh] = p.bbox;
      ctx.lineWidth = key ? 3 : 1.5; ctx.strokeStyle = color; ctx.strokeRect(x, y, bw, bh);
      const item = key ? EQUIPMENT_CHECKLIST.find((e) => e.key === key) : null;
      const label = `${item ? item.label.split(' / ')[0] : p.class} ${Math.round(p.score * 100)}%`;
      ctx.font = '600 14px Inter, sans-serif';
      ctx.fillStyle = color; ctx.fillRect(x, y - 22, ctx.measureText(label).width + 12, 22);
      ctx.fillStyle = key ? '#1E1B4B' : '#fff'; ctx.fillText(label, x + 6, y - 6);
    }
    // timestamp watermark (recorded into the video for audit)
    ctx.font = '600 13px monospace'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(`${session?.inspectionNo || ''}  ${new Date().toLocaleString('en-IN')}`, 12, h - 14);
  }

  function demoPreds(t, w, h) {
    return DEMO_OBJECTS.filter((o) => t >= o.t).map((o, i) => {
      const j = Math.sin((t + i) * 1.6) * 0.006; const [bx, by, bw, bh] = o.base;
      return { class: o.cls, score: 0.78 + 0.18 * Math.abs(Math.sin(t * 0.8 + i)), bbox: [(bx + j) * w, (by + j) * h, bw * w, bh * h] };
    });
  }

  async function startRecording(useCamera) {
    setError(''); setCamError(''); setAi(null);
    seenRef.current = new Set(); countsRef.current = {}; eventsRef.current = []; chunksRef.current = [];
    setCounts({});
    let useVideo = false;
    if (useCamera) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
        useVideo = true; setDemo(false);
      } catch (e) { setCamError(e.message || 'Camera unavailable — using guided demo.'); setDemo(true); }
    } else { setDemo(true); }

    // Prime canvas size, then record the annotated canvas stream.
    const w = useVideo ? (videoRef.current.videoWidth || 960) : 960;
    const h = useVideo ? (videoRef.current.videoHeight || 540) : 540;
    canvasRef.current.width = w; canvasRef.current.height = h;
    const canvasStream = canvasRef.current.captureStream(15);
    let mr;
    try {
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      mr = new MediaRecorder(canvasStream, { mimeType: mime });
    } catch { mr = new MediaRecorder(canvasStream); }
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
    recorderRef.current = mr;
    mr.start(1000);
    startRef.current = performance.now();
    setElapsed(0);
    setPhase('recording');
    runLoop(useVideo, w, h);
  }

  function runLoop(useVideo, w, h) {
    aliveRef.current = true;
    async function loop() {
      if (!aliveRef.current) return;
      const t = (performance.now() - startRef.current) / 1000;
      setElapsed(t);
      let preds = [];
      if (useVideo && videoRef.current?.readyState >= 2) preds = await det.detect(videoRef.current);
      else preds = demoPreds(t, w, h);
      ingest(preds);
      drawScene(preds, w, h, useVideo);
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);
  }
  function stopLoop() {
    aliveRef.current = false;
    cancelAnimationFrame(rafRef.current);
  }

  async function stopRecording() {
    stopLoop();
    const durationSec = Math.round((performance.now() - startRef.current) / 1000);
    setPhase('processing');
    setProgress('Finalising recording…');

    const mr = recorderRef.current;
    const blob = await new Promise((resolve) => {
      if (!mr || mr.state === 'inactive') return resolve(new Blob(chunksRef.current, { type: 'video/webm' }));
      mr.onstop = () => resolve(new Blob(chunksRef.current, { type: 'video/webm' }));
      mr.stop();
    });
    streamRef.current?.getTracks().forEach((t) => t.stop());

    try {
      setProgress('Uploading walkthrough video…');
      await uploadWalkthroughVideo(sessionId, { blob, summaryCounts: countsRef.current, durationSec });
      if (eventsRef.current.length) { try { await addInspectionEvents(sessionId, eventsRef.current); } catch { /* best effort */ } }
      await updateInspectionCounts(sessionId, countsRef.current).catch(() => {});
      setProgress('AI is analysing the walkthrough & writing the report…');
      const result = await analyzeInspection(sessionId);
      setAi(result);
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('idle');
    }
  }

  useEffect(() => () => { aliveRef.current = false; cancelAnimationFrame(rafRef.current); streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  if (!sessionId) {
    return <Centered icon={ScanEye} title="No inspection selected" text="Open your allocated walkthrough from Dashboard → Inspections." />;
  }
  if (error && !session) return <Centered icon={AlertTriangle} title="Could not load inspection" text={error} />;

  const checklist = EQUIPMENT_CHECKLIST.map((item) => ({ ...item, detected: counts[item.key] || 0, satisfied: (counts[item.key] || 0) >= 1 }));
  const totalW = checklist.reduce((a, c) => a + (c.critical ? 2 : 1), 0);
  const gotW = checklist.reduce((a, c) => a + (c.satisfied ? (c.critical ? 2 : 1) : 0), 0);
  const liveScore = Math.round((gotW / totalW) * 100);
  const win = session?.window;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F5FBFC] via-[#EFF6FC] to-[#EBF2FA]">
      {/* Header */}
      <header className="border-b border-clinic-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-clinic to-azure-dark text-white shadow"><Video className="h-5 w-5" /></span>
          <div>
            <h1 className="font-display text-lg text-navy">Self-Service AI Walkthrough</h1>
            <p className="text-xs text-slate-500">Record a guided video tour of your institute — our AI verifies it remotely.</p>
          </div>
          <Link to="/dashboard/inspections" className="ml-auto text-xs font-semibold text-clinic-700 hover:text-clinic-800">← Back to inspections</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Allocation banner */}
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <InfoTile icon={ShieldCheck} label="Inspection" value={session?.inspectionNo || '—'} sub={session?.applicationId?.applicationNo} />
          <InfoTile icon={UserCheck} label="Allocated virtual observer" value={session?.allocatedObserverId?.name || 'Auto-assigned'} sub="Reviews remotely after AI" />
          <InfoTile icon={Clock} label="Inspection window" value={win?.start ? fmtClock(new Date(win.start)) : '—'} sub={win?.end ? `until ${fmtClock(new Date(win.end))}` : ''} />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Stage */}
          <div className="space-y-4">
            <div className="relative aspect-video overflow-hidden rounded-3xl border border-clinic-100 bg-navy-dark shadow-lg">
              <video ref={videoRef} className="hidden" muted playsInline />
              <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-cover" />
              {phase === 'idle' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-navy/95 to-clinic-900/95 p-6 text-center">
                  <ScanEye className="h-12 w-12 text-clinic-300" />
                  <div>
                    <p className="font-display text-xl text-white">Ready to record your walkthrough</p>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-white/60">Walk through each area showing dental chairs, hospital beds, X-ray, sterilisation, pharmacy and faculty. AI detects them live.</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button onClick={() => startRecording(true)} className="inline-flex items-center gap-2 rounded-xl bg-clinic px-5 py-2.5 font-semibold text-white transition hover:bg-clinic-600">
                      <Camera className="h-4 w-4" /> Record with camera
                    </button>
                    <button onClick={() => startRecording(false)} className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 font-semibold text-white transition hover:bg-white/20">
                      <Sparkles className="h-4 w-4" /> Guided demo
                    </button>
                  </div>
                  {camError && <p className="flex items-center gap-1.5 text-xs text-coral-light"><AlertTriangle className="h-3.5 w-3.5" /> {camError}</p>}
                </div>
              )}
              {phase === 'recording' && (
                <div className="absolute left-3 top-3 flex items-center gap-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 rounded bg-black/50 px-2 py-1 text-coral-light">
                    <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-coral" /></span>
                    REC {Math.floor(elapsed)}s
                  </span>
                  <span className="rounded bg-black/50 px-2 py-1 text-clinic-200">{demo ? 'DEMO' : 'LIVE'} · {det.status}</span>
                </div>
              )}
              {phase === 'processing' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy/85 p-6 text-center">
                  <Brain className="h-12 w-12 animate-pulse text-clinic-300" />
                  <p className="font-display text-lg text-white">{progress}</p>
                  <Loader2 className="h-5 w-5 animate-spin text-clinic-300" />
                  <p className="text-xs text-white/50">Local AI may take ~20–40s to write the report.</p>
                </div>
              )}
            </div>

            {/* Controls */}
            {phase === 'recording' && (
              <button onClick={stopRecording} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-5 py-3 font-semibold text-white transition hover:bg-coral-dark">
                <Square className="h-4 w-4" /> Stop & submit for AI analysis
              </button>
            )}
            {error && <div className="flex items-center gap-2 rounded-xl border border-coral/30 bg-coral/10 px-3 py-2.5 text-sm text-coral-dark"><AlertTriangle className="h-4 w-4" />{error}</div>}

            {/* AI result */}
            {phase === 'done' && ai && <AiResult ai={ai} onView={() => navigate(`/dashboard/report/${sessionId}`)} />}
          </div>

          {/* Live checklist */}
          <aside className="space-y-4">
            <div className="rounded-3xl border border-clinic-100 bg-white p-5 text-center shadow-sm">
              <p className="eyebrow eyebrow-clinic mb-3">Live AI compliance</p>
              <p className="font-display text-4xl text-navy">{liveScore}%</p>
              <p className="mt-1 text-xs text-slate-400">{gotW}/{totalW} weighted categories detected</p>
            </div>
            <div className="rounded-3xl border border-clinic-100 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-3"><h3 className="text-sm font-semibold text-navy">Annexure-II detection checklist</h3></div>
              <div className="space-y-1.5 p-3">
                {checklist.map((item) => (
                  <div key={item.key} className={`flex items-center gap-3 rounded-xl border p-3 transition ${item.satisfied ? 'border-clinic-200 bg-clinic-50/50' : 'border-slate-100'}`}>
                    <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: REQ_COLOR[item.key] }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy">{item.label}</p>
                      <p className="text-[11px] text-slate-500"><span className="font-semibold text-navy">{item.detected}</span> detected{item.min > 1 ? ` · min ${item.min}` : ''}</p>
                    </div>
                    {item.satisfied ? <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-clinic-500" /> : <Circle className="h-5 w-5 flex-shrink-0 text-slate-300" />}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function AiResult({ ai, onView }) {
  const v = ai.verdict;
  const color = v === 'Recommended' ? '#10B981' : v === 'Conditional' ? '#FCD34D' : '#FB7185';
  return (
    <div className="rounded-3xl border border-clinic-100 bg-white p-6 shadow-sm">
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl text-white" style={{ background: color }}><Brain className="h-5 w-5" /></span>
        <div>
          <h3 className="font-display text-lg text-navy">AI analysis complete</h3>
          <p className="text-xs text-slate-500">Score {ai.score}% · <span style={{ color }}>{v}</span> · model {ai.aiReport?.model}</p>
        </div>
        <button onClick={onView} className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-clinic to-azure-dark px-4 py-2 text-sm font-semibold text-white">
          View full report <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {ai.aiReport?.summary && <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{ai.aiReport.summary}</p>}
      {ai.aiAnalysis?.anomalies?.length > 0 && (
        <div className="mt-3 rounded-xl border border-coral/30 bg-coral/5 p-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-coral-dark"><AlertTriangle className="h-3.5 w-3.5" /> Anomaly Sentinel</p>
          {ai.aiAnalysis.anomalies.map((a, i) => (
            <p key={i} className="text-xs text-slate-600">Declared <b>{a.claimed}</b> {a.requirementKey.replace('_', ' ')}, AI detected <b>{a.detected}</b> ({a.severity}).</p>
          ))}
        </div>
      )}
    </div>
  );
}

function InfoTile({ icon: Icon, label, value, sub }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-clinic-100 bg-white p-3.5 shadow-sm">
      <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-clinic-50 text-clinic-600"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
        <p className="truncate text-sm font-semibold text-navy">{value}</p>
        {sub && <p className="truncate text-[11px] text-slate-400">{sub}</p>}
      </div>
    </div>
  );
}

function Centered({ icon: Icon, title, text }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#EEF4FB] p-6 text-center">
      <div>
        <Icon className="mx-auto mb-3 h-12 w-12 text-clinic-400" />
        <p className="font-display text-xl text-navy">{title}</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{text}</p>
        <Link to="/dashboard/inspections" className="btn-primary mt-4 inline-flex">Go to Inspections</Link>
      </div>
    </div>
  );
}
