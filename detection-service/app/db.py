"""Optional MongoDB logging (FastAPI -> MongoDB).

Disabled when MONGO_URI is empty. Failures never break the request path —
detection logging is best-effort.
"""
import logging
from datetime import datetime, timezone

from .config import get_settings

log = logging.getLogger("db")
_client = None
_db = None


def init_db():
    global _client, _db
    settings = get_settings()
    if not settings.mongo_uri:
        return None
    try:
        from motor.motor_asyncio import AsyncIOMotorClient

        _client = AsyncIOMotorClient(settings.mongo_uri)
        _db = _client[settings.mongo_db]
        log.info("MongoDB logging enabled (%s)", settings.mongo_db)
    except Exception as exc:  # noqa: BLE001
        log.warning("MongoDB init failed (%s) — logging disabled", exc)
        _db = None
    return _db


async def log_detection(session_id, backend, counts, score, verdict, n_detections):
    if _db is None:
        return
    try:
        await _db.detection_events.insert_one(
            {
                "sessionId": session_id,
                "backend": backend,
                "counts": counts,
                "score": score,
                "verdict": verdict,
                "nDetections": n_detections,
                "createdAt": datetime.now(timezone.utc),
            }
        )
    except Exception as exc:  # noqa: BLE001
        log.warning("Detection log write failed: %s", exc)
