"""DantaDrishti detection microservice.

Architecture:
    React Webcam -> Frame Capture -> POST /api/detect -> FastAPI -> YOLOv11n
        -> JSON Response -> Checklist Update -> Compliance Score
                                   |
                                   +-> (optional) MongoDB detection log
"""
import logging
from collections import Counter

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings, EQUIPMENT_REQUIREMENTS
from app.schemas import (
    DetectRequest,
    DetectResponse,
    ScoreRequest,
    ScoreResponse,
)
from app.detector import get_detector, decode_image
from app.scoring import calculate_score
from app.db import init_db, log_detection

logging.basicConfig(level=logging.INFO)
settings = get_settings()

app = FastAPI(title="DantaDrishti Detection Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def _startup():
    init_db()
    # Warm the detector so the first /api/detect isn't slow.
    get_detector()


@app.get("/health")
def health():
    det = get_detector()
    return {"success": True, "status": "ok", "backend": det.backend}


@app.get("/api/requirements")
def requirements():
    return {"success": True, "data": EQUIPMENT_REQUIREMENTS}


@app.post("/api/detect", response_model=DetectResponse)
async def detect(req: DetectRequest):
    det = get_detector()
    try:
        img = decode_image(req.image)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Invalid image: {exc}")

    conf = req.conf if req.conf is not None else settings.conf_threshold
    detections = det.detect(img, conf)

    # Per-requirement counts for this frame.
    counts = Counter()
    for d in detections:
        if d.get("requirement_key"):
            counts[d["requirement_key"]] += 1
    counts = dict(counts)

    scored = calculate_score(counts)
    w, h = img.size

    # Best-effort async logging to MongoDB.
    await log_detection(
        req.session_id, det.backend, counts, scored["score"], scored["verdict"], len(detections)
    )

    return {
        "backend": det.backend,
        "image_width": w,
        "image_height": h,
        "detections": detections,
        "counts": counts,
        "checklist": scored["checklist"],
        "score": scored["score"],
        "verdict": scored["verdict"],
        "weighted_got": scored["weighted_got"],
        "weighted_total": scored["weighted_total"],
    }


@app.post("/api/score", response_model=ScoreResponse)
def score(req: ScoreRequest):
    return calculate_score(req.counts)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host=settings.host, port=settings.port, reload=True)
