# RUN_DEMO — DantaDrishti Video Analysis

How to start the full stack for the Monday demo. 4 processes: **Mongo · detection-service · backend · frontend**.

## Prerequisites (one-time)
- **MongoDB** running (Windows service `MongoDB`, or `docker compose up -d mongo`).
- **Backend deps:** `cd backend && npm install`
- **Frontend deps:** `cd frontend && npm install`
- **Detection-service (GPU):** `cd detection-service` then
  `pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124` then `pip install -r requirements.txt`
- **Seed DB (users + equipment requirements):** `cd backend && npm run seed`
- **Warm the model once** (so first demo request isn't slow): `cd detection-service && python -c "from app import detector; detector.warmup(); print('warm', detector.device())"`

## Start order (4 terminals)
```bash
# 1) Mongo  (skip if the Windows service is already running)
docker compose up -d mongo

# 2) detection-service  (:8000)  — GPU
cd detection-service
python main.py
#   no GPU?  →  DETECT_BACKEND=mock python main.py   (see RECOVERY_PLAN.md)

# 3) backend  (:5000)
cd backend
node src/server.js

# 4) frontend  (:5273)
cd frontend
npm run dev          # or: npm run build && npx vite preview --port 5273
```

## Health checks (all should be green before the demo)
```bash
curl http://127.0.0.1:8000/health     # {"status":"ok","backend":"grounding-dino","device":"cuda"}
curl http://127.0.0.1:5000/health     # {"success":true,"status":"ok"}
curl http://localhost:5273/           # 200 (HTML)
```

## Demo login
`http://localhost:5273/login` → **inspector@dantasetu.gov.in** / **inspect123**
(DB users use the `@dantasetu.gov.in` domain.)

## The flow
Sidebar **Video Analysis** → drop a clip → **Upload & analyze** → watch processing → results
(compliance score, detected-equipment cards, annotated video) → **Download Report** (PDF).

## Recommended demo clips
- `detection-service-poc/inputs/dental_clinic_6.mp4` (clean operatory) — **best**
- `detection-service-poc/inputs/test_input_15.mp4`
- Avoid `dental_clinic_9.mp4` (bed product ad — weak detection). See `docs/demo-validation.md`.

## Tuned thresholds (already the defaults)
`BOX_THRESHOLD=0.30`, `TEXT_THRESHOLD=0.25`, radiology `min_confidence=0.42`. See `docs/demo-validation.md`.

## Before-demo checklist
- [ ] Kill stale `node`/`python` from earlier runs (a leftover on :5000/:8000 serves old code).
- [ ] Model warmed (`device=cuda`).
- [ ] 3 health checks green.
- [ ] One dry-run upload completed end-to-end.
- [ ] Tested clip(s) on hand locally.