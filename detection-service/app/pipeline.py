"""
Video pipeline: sample @ FRAME_FPS -> detect -> prompt_engine clean -> annotate -> mp4.

Produces the annotated video, clean per-frame detections, summaryCounts, and zones.
The `mock` backend returns canned output so the whole stack can run with no model.
"""
import time
import shutil
import subprocess
from pathlib import Path

import cv2

from . import config, detector, aggregator
from .prompt_engine import build_prompt, normalize, resolve
from .prompt_engine.categories import active


def _encode_h264(src_path: Path, dst_path: Path) -> bool:
    """
    Re-encode an OpenCV-written mp4 (mp4v/FMP4 — NOT browser-playable) to
    H.264 + yuv420p + faststart so it plays in a <video> tag. Uses the ffmpeg
    binary bundled by imageio-ffmpeg (no system ffmpeg needed). Returns True on
    success; on failure leaves src in place as a fallback.
    """
    try:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return False
    try:
        subprocess.run(
            [ffmpeg, "-y", "-i", str(src_path),
             "-c:v", "libx264", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", str(dst_path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        return dst_path.exists() and dst_path.stat().st_size > 0
    except Exception:
        return False


def _annotate(frame, dets, cats):
    for d in dets:
        x1, y1, x2, y2 = d["box"]
        c = cats[d["key"]]["color"]
        disp = cats[d["key"]]["display"]
        cv2.rectangle(frame, (x1, y1), (x2, y2), c, 2)
        tag = f"{disp} {d['score']:.2f}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(frame, (x1, max(0, y1 - th - 6)), (x1 + tw + 4, y1), c, -1)
        cv2.putText(frame, tag, (x1 + 2, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
    return frame


def process_video(job_id: str, video_path: str, tier=None, categories=None, fps=None):
    tier = tier or config.TIER
    fps = fps or config.FRAME_FPS
    cats = active(tier)
    prompt = config.PROMPT_OVERRIDE or build_prompt(tier, categories)

    config.ensure_dirs()
    out_path = config.STORAGE_DIR / "annotated" / f"{job_id}.mp4"
    raw_path = config.STORAGE_DIR / "annotated" / f"{job_id}_raw.mp4"

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise FileNotFoundError(f"cannot open video: {video_path}")
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30
    step = max(int(round(src_fps / fps)), 1)
    # OpenCV writes mp4v (FMP4); we re-encode to H.264 after for browser playback.
    writer = cv2.VideoWriter(str(raw_path), cv2.VideoWriter_fourcc(*"mp4v"),
                             fps, (config.OUT_W, config.OUT_H))

    frame_dets_all, all_detections = [], []
    per_frame_ms, idx, sampled = [], 0, 0
    t_start = time.time()

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx % step == 0:
            frame = cv2.resize(frame, (config.OUT_W, config.OUT_H))
            t0 = time.time()
            raw = detector.detect(frame, prompt)
            per_frame_ms.append((time.time() - t0) * 1000)

            normalized = []
            for r in raw:
                key, _ = normalize(r["label"], tier)
                if key is None:
                    continue
                normalized.append({"key": key, "score": r["score"], "box": r["box"]})
            clean = resolve(normalized, tier)

            _annotate(frame, clean, cats)
            writer.write(frame)
            frame_dets_all.append(clean)
            t_sec = round(idx / src_fps, 2)
            for d in clean:
                all_detections.append({"t": t_sec, "key": d["key"],
                                       "score": round(d["score"], 3), "box": d["box"]})
            sampled += 1
        idx += 1

    cap.release()
    writer.release()

    # Re-encode FMP4 -> H.264 so the annotated video plays in the browser.
    if _encode_h264(raw_path, out_path):
        raw_path.unlink(missing_ok=True)
    else:
        # ffmpeg unavailable/failed — fall back to the raw file (plays in VLC).
        shutil.move(str(raw_path), str(out_path))

    summary_counts, zones = aggregator.aggregate(frame_dets_all)
    avg_ms = sum(per_frame_ms) / max(len(per_frame_ms), 1)
    return {
        "annotatedVideoUrl": f"/files/annotated/{job_id}.mp4",
        "annotatedPath": str(out_path),
        "summaryCounts": summary_counts,
        "zones": zones,
        "detections": all_detections,
        "frameCount": sampled,
        "prompt": prompt,
        "backend": config.DETECT_BACKEND,
        "device": detector.device(),
        "avgInferMsPerFrame": round(avg_ms),
        "elapsedSec": round(time.time() - t_start, 1),
    }


def process_mock(job_id: str, video_path: str, **_):
    """Canned result — no model. Copies the source video as the 'annotated' output."""
    import shutil
    config.ensure_dirs()
    out_path = config.STORAGE_DIR / "annotated" / f"{job_id}.mp4"
    try:
        if Path(video_path).exists():
            shutil.copyfile(video_path, out_path)
    except OSError:
        pass
    return {
        "annotatedVideoUrl": f"/files/annotated/{job_id}.mp4",
        "annotatedPath": str(out_path),
        "summaryCounts": {"dental_chair": 3, "faculty": 2, "radiology": 1, "scrub": 1, "sterilisation": 1},
        "zones": [{"name": "Operatory", "equipment": ["Dental Chair", "Dental Light", "Wash Basin / Sink"]},
                  {"name": "Radiology", "equipment": ["Radiology Equipment"]}],
        "detections": [], "frameCount": 0, "prompt": "(mock)",
        "backend": "mock", "device": "none", "avgInferMsPerFrame": 0, "elapsedSec": 0,
    }


def run(job_id, video_path, **kw):
    if config.DETECT_BACKEND == "mock":
        return process_mock(job_id, video_path, **kw)
    return process_video(job_id, video_path, **kw)