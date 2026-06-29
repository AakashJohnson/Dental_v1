# README — Run DantaDrishti Locally

One-double-click local startup for the Monday demo. A teammate on a fresh machine runs **one batch file**, waits, opens the browser, and demos.

---

## First-Time Setup

Install these once (system-wide):

| Requirement | Version | Get it |
|---|---|---|
| **Node.js** | 18+ (tested v24) | https://nodejs.org |
| **Python** | 3.10+ (tested 3.13) | https://python.org |
| **MongoDB** | 6+ (Community) | https://www.mongodb.com/try/download/community — install as a **Windows service** (default) |
| *(optional)* **NVIDIA GPU + driver** | CUDA-capable, ≥4 GB VRAM | for fast detection; without it, use mock mode (below) |

> No manual `npm install` / `pip install` needed — `start-all.bat` does dependency checks and installs what's missing (including the CUDA PyTorch build into a local `detection-service\.venv` on machines that don't already have it).

### Seed the database (first run only)
The demo needs seeded users + equipment requirements:
```bat
cd backend
npm install
npm run seed
```
This creates the demo login accounts and the Annexure-II compliance rules.

---

## Starting the System

**Double-click:**
```
scripts\start-all.bat
```
It will:
1. Verify Node, Python, MongoDB.
2. Create `backend\.env` / `detection-service\.env` from their `.env.example` if missing.
3. Install backend + frontend deps if missing.
4. Use the global Python if it already has the stack, else build `detection-service\.venv` and install (incl. CUDA torch — large one-time download).
5. Launch **detection-service**, **backend**, **frontend** in 3 separate windows.
6. Open **http://localhost:5273** automatically.

Leave the 3 service windows open during the demo.

To stop everything: **double-click `scripts\stop-all.bat`**.

---

## Demo Login
```
Email:    inspector@dantasetu.gov.in
Password: inspect123
```
(Other roles share the `@dantasetu.gov.in` domain — e.g. `admin@dantasetu.gov.in` / `admin123`.)

Then: sidebar **Video Analysis** → drop a clip → **Upload & analyze** → watch processing → results (compliance score, detected equipment, annotated video) → **Download Report**.

Recommended demo clips (already in the repo, under the ignored `detection-service-poc/inputs/`): `dental_clinic_6.mp4` or `test_input_15.mp4`. See `docs/demo-validation.md`.

---

## Expected URLs
| Service | URL | Healthy response |
|---|---|---|
| Frontend | http://localhost:5273 | app loads |
| Backend | http://localhost:5000/health | `{"success":true,"status":"ok"}` |
| Detection | http://localhost:8000/health | `{"status":"ok","backend":"grounding-dino","device":"cuda"}` |

Check all at once: **double-click `scripts\health-check.bat`** (PASS/FAIL per service + MongoDB).
Full environment diagnostics: `powershell -ExecutionPolicy Bypass -File scripts\verify-env.ps1`.

---

## Troubleshooting

### MongoDB not running
- `health-check.bat` shows MongoDB FAIL, or backend logs a `[db]` error.
- Fix: `net start MongoDB` (run terminal **as Administrator**), or `docker compose up -d mongo`. Re-run `start-all.bat`.

### Port already in use (5000 / 8000 / 5273)
- A previous run is still holding the port (serves stale code).
- Fix: run `scripts\stop-all.bat`, then `start-all.bat` again.

### Python environment / detection-service won't start
- First run builds `detection-service\.venv` and downloads CUDA PyTorch (~2.5 GB) — be patient, watch the Detection window.
- If it still fails, run `powershell -ExecutionPolicy Bypass -File scripts\verify-env.ps1` to see which package/import is missing.
- No GPU or model trouble? Use **mock mode** (next).

### Detection-service failure / no GPU — mock fallback
Runs the full pipeline (upload → score → annotated video → PDF) with **no model and no GPU** (canned results, source copied as the annotated video):
1. Close the Detection window (or run `stop-all.bat`).
2. Start it in mock mode:
   ```bat
   cd detection-service
   set DETECT_BACKEND=mock
   python main.py
   ```
3. Leave backend + frontend running. The UI, scoring, and PDF all still work.

More detail + the full demo script: `RUN_DEMO.md`, `DEMO_SCRIPT.md`, `RECOVERY_PLAN.md`.

---

## What the scripts do
| Script | Purpose |
|---|---|
| `scripts\start-all.bat` | verify + install-if-missing + launch all services + open browser |
| `scripts\stop-all.bat` | stop the 3 services and free ports 5000/8000/5273 (Mongo left running) |
| `scripts\health-check.bat` | PASS/FAIL for Frontend, Backend, Detection, MongoDB |
| `scripts\verify-env.ps1` | Node/npm/Python/Torch/CUDA/Grounding-DINO deps/MongoDB diagnostics |