# DantaDrishti Detection Service (FastAPI + YOLOv11n)

A Python microservice that performs server-side object detection for the
DantaDrishti AI inspection, fitting this architecture:

```
React Frontend
      ↓
FastAPI Backend           (this service)
      ↓
YOLO Detection Service    (YOLOv11n via ultralytics)
      ↓
MongoDB                   (optional detection log)
```

Per-frame flow:

```
React Webcam → Frame Capture → POST /api/detect → FastAPI → YOLOv11n
   → JSON Response → Checklist Update → Compliance Score
```

It runs alongside the Node/Express backend (which owns auth, applications,
inspection sessions and reports). This service only does inference + scoring of
a single frame and returns JSON; the React app accumulates peak counts across
the walkthrough exactly as before.

## Setup

```bash
cd detection-service
python -m venv .venv
# Windows: .venv\Scripts\activate   |  *nix: source .venv/bin/activate
python -m pip install -r requirements-docker.txt
cp .env.example .env
python -m uvicorn main:app --reload --port 8000
```

On Windows, install and start the mock service with:

```powershell
cd D:\dental\detection-service
.\start-mock.ps1
```

Python 3.14 is supported for the mock service. Real YOLO/Ultralytics inference
requires Python 3.12 or 3.13 because its Torch stack does not currently provide
a supported Python 3.14 Windows runtime.

Health check: `GET http://localhost:8000/health` → `{ "backend": "yolo" | "mock" }`.

### No-GPU / no-torch? Use the mock backend
The full `ultralytics` + `torch` stack is large. To run the pipeline without it,
set `DETECT_BACKEND=mock` in `.env` (or just omit the heavy deps — the service
auto-falls back to the mock detector and stays up). The mock returns a
deterministic synthetic dental-clinic scene so the end-to-end flow is testable.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/health` | Liveness + active backend |
| `GET`  | `/api/requirements` | DCI Annexure-II equipment requirements |
| `POST` | `/api/detect` | Detect objects in one frame → detections + counts + score |
| `POST` | `/api/score` | Compliance score from supplied counts |

### `POST /api/detect`
Request:
```json
{ "image": "data:image/jpeg;base64,...", "conf": 0.35, "session_id": "optional" }
```
Response:
```json
{
  "backend": "yolo",
  "image_width": 1280,
  "image_height": 720,
  "detections": [
    { "cls": "chair", "requirement_key": "dental_chair", "score": 0.91, "bbox": [120,60,180,220] }
  ],
  "counts": { "dental_chair": 3, "faculty": 1 },
  "checklist": [ { "requirement_key": "dental_chair", "required_min": 10, "detected_count": 3, "satisfied": false, "critical": true } ],
  "score": 29, "verdict": "Deficient", "weighted_got": 2, "weighted_total": 9
}
```
`bbox` is `[x, y, width, height]` in source-image pixels.

## Class → requirement mapping (COCO → DCI)
`chair→dental_chair`, `bed→hospital_bed`, `person→faculty`,
`tv/laptop→radiology`, `sink→scrub`, `bottle/cup/vase→sterilisation`,
`refrigerator→pharmacy` — identical to the React app and Node backend.

## Optional MongoDB logging
Set `MONGO_URI` to persist each detection to `detection_events`
(`{ sessionId, backend, counts, score, verdict, nDetections, createdAt }`).
Best-effort; never blocks a request.

## Notes
- YOLOv11n is general COCO; for production, fine-tune on dental instruments and
  the `coco→requirement` map can be replaced with native classes.
- Statutory minimums (10 chairs, 100 beds) are enforced in `app/scoring.py`,
  matching the Node `scoring.service.js`.
