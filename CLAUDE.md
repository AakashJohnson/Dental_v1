# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

"DCI portal" (package name `dental-abhinash`) is a dental-college approval and AI
inspection portal modeled on Dental Council of India regulations. It has three
services managed as npm workspaces:

- `frontend/` — React 18 + Vite + Tailwind SPA (public site + role-aware dashboard)
- `backend/` — Node/Express + MongoDB (auth, applications, inspections, reports)
- `detection-service/` — FastAPI + YOLOv11n/mock per-frame object detection ("DantaDrishti")

## Common commands

From the repo root (npm workspaces):

```bash
npm run install:all     # install root + backend + frontend deps
npm run dev             # backend (5000/5001) + frontend (5273) together
npm run build           # build backend then frontend
```

Per service:

```bash
# backend (run first time to populate data)
cd backend && npm install && npm run seed && npm run seed:demo && npm run dev

# frontend
cd frontend && npm run dev        # http://localhost:5273

# detection service
cd detection-service && python -m venv .venv && .venv\Scripts\activate
python -m pip install -r requirements-docker.txt
python -m uvicorn main:app --reload --port 8000
```

Windows one-shot: `run-app.cmd` opens backend + frontend in separate windows
(installs, seeds, then `npm run dev`).

Full containerized stack:

```bash
cp .env.compose.example .env   # or Copy-Item on Windows
docker compose up --build       # web :5273, backend :5000, detection :8000, mongo :27017
```

Detection tests / validation (there is **no JS test runner** in this repo):

```bash
cd detection-service && python test_yolo_video.py   # YOLO video smoke test
python validate_demo.py                              # end-to-end demo validation
```

> `npm run lint` is currently **non-functional** — the root script delegates to
> `lint:backend`/`lint:frontend`, but neither sub-package defines a `lint` script
> and there is no ESLint config. Don't rely on it.

## Architecture

Request flow:

```
React SPA
  ├─ /api/*    → Node/Express (backend)        → MongoDB
  └─ /detect/* → FastAPI detection-service      → YOLOv11n or mock → MongoDB log (optional)
```

- **backend** (`src/server.js` → `src/app.js`): mounts route modules under
  `/api/*` (auth, public, workflows, colleges, applications, documents,
  inspections, proforma, admin). Layered as routes → controllers → services →
  Mongoose models. Uploaded files are stored locally and served from `/files`.
  Health at `/health`.
- **detection-service** (`main.py`): one frame in (`POST /api/detect`, base64
  image), detections + per-requirement counts + compliance score out. Pipeline:
  `detector.py` (YOLO/mock) → `config.py` COCO→requirement map → `scoring.py`.
- **frontend**: `App.jsx` defines public routes and a `/dashboard` whose
  sub-routes are gated by `ProtectedRoute` using role sets from
  `src/lib/roles.js`. API calls go through `src/api/client.js` (`apiFetch`).

The inspection ("DantaDrishti") flow: webcam frames are POSTed to the detection
service, peak counts accumulate across the walkthrough, and the backend computes
the final server-side score/verdict on session completion.

## Critical gotchas

- **Frontend demo-data mode is ON by default.** In `src/api/client.js`,
  `VITE_USE_DEMO_DATA` defaults to `'true'`, so **every non-auth API call is
  served by the in-memory engine in `src/lib/demoApi.js`** — the real backend is
  bypassed for data (only `/auth` hits the network). To exercise the live
  backend you must set `VITE_USE_DEMO_DATA=false`. Check this first when frontend
  data doesn't match backend behavior.
- **Port / DB-name inconsistency between local and Docker.**
  `backend/.env.example` uses `PORT=5001` and DB `dantasetu`, and the frontend's
  default API base is `:5001`; but `docker-compose.yml` runs the backend on
  `:5000` with DB `dci_portal`. Verify which config is active before debugging
  connectivity. Web app is always `:5273`, detection `:8000`.
- **No reverse proxy in local Vite.** Local dev uses absolute URLs
  (`VITE_API_BASE_URL`, `VITE_DETECT_API_URL`). In Docker, nginx in the `web`
  container reverse-proxies `/api` and `/detect`.
- **Scoring logic is duplicated** in `backend/src/services/scoring.service.js`
  and `detection-service/app/scoring.py`, both driven by the same DCI
  Annexure-II equipment requirements + COCO→requirement map. Statutory minimums
  (10 chairs, 100 beds) and verdict thresholds (≥80 → Recommended, ≥50 →
  Conditional, else Deficient) live in both — **keep them in sync**.
- **Detection has two Docker build targets:** `mock` (default, no Torch —
  deterministic synthetic dental scene) and `yolo` (real YOLOv11n). For real
  inference set both `DETECTION_TARGET=yolo` and `DETECT_BACKEND=yolo`; the mock
  auto-falls-back if Torch is unavailable. Real YOLO needs Python 3.12/3.13.
- **`videoAnalysis` routes are not wired up.** `backend/src/routes/videoAnalysis.routes.js`
  (plus its service/model and the frontend `VideoAnalysisPage`) exist but are
  **not mounted** in `app.js` — don't assume that path is live.
- **Backend "reports" are HTML, not real PDFs** — generated, hashed, and stored
  via `services/report.service.js` (swap for pdf-lib/Puppeteer for true PDFs).

## Conventions

- Backend and frontend are both ESM (`"type": "module"`).
- Backend API responses use a `{ success, data }` envelope; `apiFetch` unwraps
  `.data` and throws on `success === false` or non-2xx.
- Auth: JWT via `requireAuth`/`optionalAuth` (`src/middleware/auth.js`).
  Role-based access is enforced server-side and mirrored client-side by the role
  sets in `frontend/src/lib/roles.js` (10 roles, seeded by `npm run seed`).
- AI report text uses a local Ollama instance (`OLLAMA_URL`/`OLLAMA_MODEL`,
  `services/llm.service.js`) with a deterministic template fallback when
  unreachable. Geo-compliance optionally uses Google Maps with a haversine fallback.
- Vite alias `@` → `frontend/src`.

## Reference docs

- Product/spec: `docs/files/` (00 master index, 01 BRD, 02 FRS, 03 workflow,
  04 RACI/permissions, 05 architecture/data-model, 06 compliance engine).
- Service details: `backend/README.md` (full endpoint list, demo users, scoring),
  `detection-service/README.md` (endpoints, COCO→requirement map), `ARCHITECTURE.md`.
