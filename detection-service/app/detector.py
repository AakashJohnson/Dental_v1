"""Detection backends: real YOLOv11n (ultralytics) with a mock fallback.

The mock backend lets the whole architecture run end-to-end without torch /
ultralytics installed — useful for demos and CI. If DETECT_BACKEND=yolo but
the ML stack is unavailable, we log a warning and fall back to mock.
"""
import base64
import io
import math
import time
import logging

from .config import get_settings, COCO_TO_REQUIREMENT, RELEVANT_COCO_CLASSES

log = logging.getLogger("detector")


def decode_image(image_str: str):
    """Decode a base64 / data-URL image into a PIL RGB image."""
    from PIL import Image

    if "," in image_str and image_str.strip().startswith("data:"):
        image_str = image_str.split(",", 1)[1]
    raw = base64.b64decode(image_str)
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    return img


class MockDetector:
    """Deterministic-ish synthetic scene mapped to DCI requirements."""

    backend = "mock"

    # normalized [x, y, w, h] + class, revealed progressively over time
    SCENE = [
        ("chair", [0.05, 0.45, 0.20, 0.42]),
        ("person", [0.42, 0.34, 0.13, 0.50]),
        ("chair", [0.28, 0.50, 0.18, 0.38]),
        ("tv", [0.72, 0.12, 0.22, 0.30]),
        ("chair", [0.55, 0.55, 0.18, 0.37]),
        ("bed", [0.08, 0.20, 0.34, 0.30]),
        ("sink", [0.78, 0.62, 0.16, 0.26]),
        ("bottle", [0.46, 0.70, 0.06, 0.18]),
        ("refrigerator", [0.62, 0.28, 0.12, 0.40]),
    ]

    def detect(self, img, conf: float):
        w, h = img.size
        t = time.time()
        out = []
        for i, (cls, (bx, by, bw, bh)) in enumerate(self.SCENE):
            # gentle jitter so successive frames differ slightly
            j = math.sin((t + i) * 1.6) * 0.006
            score = 0.78 + 0.18 * abs(math.sin(t * 0.8 + i))
            out.append(
                {
                    "cls": cls,
                    "requirement_key": COCO_TO_REQUIREMENT.get(cls),
                    "score": round(float(score), 3),
                    "bbox": [(bx + j) * w, (by + j) * h, bw * w, bh * h],
                }
            )
        return out


class YoloDetector:
    """Real YOLOv11n inference via ultralytics."""

    backend = "yolo"

    def __init__(self, model_path: str):
        from ultralytics import YOLO  # heavy import, done lazily

        self.model = YOLO(model_path)
        self.names = self.model.names

    def detect(self, img, conf: float):
        results = self.model.predict(img, conf=conf, verbose=False)
        out = []
        if not results:
            return out
        boxes = results[0].boxes
        for b in boxes:
            cls_id = int(b.cls[0])
            name = self.names.get(cls_id, str(cls_id)) if isinstance(self.names, dict) else self.names[cls_id]
            if name not in RELEVANT_COCO_CLASSES:
                continue
            x1, y1, x2, y2 = [float(v) for v in b.xyxy[0]]
            out.append(
                {
                    "cls": name,
                    "requirement_key": COCO_TO_REQUIREMENT.get(name),
                    "score": round(float(b.conf[0]), 3),
                    "bbox": [x1, y1, x2 - x1, y2 - y1],
                }
            )
        return out


_detector = None


def get_detector():
    """Lazily build the configured detector, falling back to mock on failure."""
    global _detector
    if _detector is not None:
        return _detector

    settings = get_settings()
    if settings.detect_backend == "mock":
        _detector = MockDetector()
        log.warning("Detection backend: MOCK (configured)")
        return _detector

    try:
        _detector = YoloDetector(settings.yolo_model)
        log.info("Detection backend: YOLO (%s)", settings.yolo_model)
    except Exception as exc:  # noqa: BLE001
        log.warning("YOLO unavailable (%s) — falling back to MOCK detector", exc)
        _detector = MockDetector()
    return _detector
