# RECOVERY_PLAN — DantaDrishti Demo

What to do if something fails mid-demo. Ordered by likelihood. Keep this open in a side terminal.

## Quick triage (run these first)
```bash
curl http://127.0.0.1:8000/health     # detection-service
curl http://127.0.0.1:5000/health     # backend
curl http://localhost:5273/           # frontend
```
Whichever fails points you to the section below.

---

## 1. Backend unavailable (:5000)
**Symptom:** upload button errors; `/health` on 5000 fails; frontend "Network error".
**Fixes:**
1. Check it's running / not crashed: `tail -50 /tmp/backend.log` (or the terminal).
2. **Port held by a stale process** (most common): a previous `node src/server.js` still owns :5000 and serves old code.
   ```bash
   # Windows: find + kill stale node on server.js
   powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*server.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
   cd backend && node src/server.js
   ```
3. Mongo down? Backend logs `[db]` error → start Mongo (service or `docker compose up -d mongo`), restart backend.
**Demo impact:** none if recovered in <1 min. Existing analyses + reports persist in Mongo.

---

## 2. Detection-service unavailable (:8000)
**Symptom:** upload succeeds, status goes `processing` then `failed`; backend log shows `detection-service` error/timeout.
**Fixes:**
1. Restart it: `cd detection-service && python main.py` (wait for `Application startup complete`).
2. If it won't load the model / crashes on startup → go to **§4 GPU/mock**.
**Demo impact:** new uploads fail until restored. **Fallback:** show a previously-completed analysis (open its Result/Report) while it restarts — past results are stored.

---

## 3. GPU unavailable (no CUDA / OOM / driver issue)
**Symptom:** `/health` shows `"device":"cpu"`, or startup logs CUDA errors, or processing is extremely slow / OOM on the 4 GB card.
**Options (fastest first):**
1. **Switch to mock** (recommended live save) — see §4. Instant, no model.
2. Run on **CPU** (works, ~10× slower): it auto-falls back when CUDA is absent. Only acceptable for a very short clip; otherwise use mock.
3. Free VRAM: close other GPU apps; ensure `MODEL_ID=...grounding-dino-tiny` (never `-base` on 4 GB).
**Demo impact:** mock keeps the full UI + report story intact.

---

## 4. DETECT_BACKEND=mock — the universal safety net
Runs the **entire** pipeline (upload → status → result → annotated video → compliance score → PDF) with **no model and no GPU**. Returns canned counts and copies the uploaded video as the "annotated" output.

**Verified end-to-end** (this session): upload `dental_clinic_5.mp4` → `status:done`, `score:44`, counts `{dental_chair:3, faculty:2, radiology:1, scrub:1, sterilisation:1}`, PDF (HTTP 200, `%PDF-`).

**Enable:**
```bash
# stop the real detection-service, then:
cd detection-service
DETECT_BACKEND=mock python main.py        # health shows "backend":"mock","device":"none"
```
No other change needed — backend + frontend are unaffected.

**To make the annotated video look real in mock mode:** pre-stage a known-good annotated clip and upload *that* source (mock copies the source through), or have a pre-rendered `dental_clinic_6` result ready to show.

**When to pull this lever:** any GPU/model/detection failure within ~2 min of the demo, or if you simply want a zero-risk run. Decide before the client arrives.

---

## 5. Frontend unavailable (:5273)
**Symptom:** browser can't load the app.
**Fixes:** restart `npm run dev` (or `npx vite preview --port 5273`); confirm `curl http://localhost:5273/` returns 200. Note vite binds `localhost` (IPv6) — use `localhost`, not `127.0.0.1`, in the browser.

---

## Pre-demo insurance (do this beforehand)
- [ ] Dry-run the **real** path once end-to-end.
- [ ] Dry-run **mock** mode once (prove the fallback).
- [ ] Pre-render one annotated clip + have its Result page / PDF saved as a backup to screen-share.
- [ ] Note the Analysis ID of a good completed run — you can reopen `/result` + `/report` for it anytime.
- [ ] Keep this file + `RUN_DEMO.md` open in side terminals.