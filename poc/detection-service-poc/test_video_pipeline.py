"""
Grounding DINO video feasibility — frame-extract (1 fps) → detect → annotate → rebuild mp4.

No real clinic video is available, so a short Ken-Burns clip is synthesized from the
single clinic image (pan + zoom) to exercise the full pipeline + measure per-frame timing.
Replace inputs/clinic_video.mp4 with a REAL walkthrough for a true accuracy read.

Run:  python test_video_pipeline.py
"""
import time
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
import torch
from transformers import AutoProcessor, AutoModelForZeroShotObjectDetection

HERE = Path(__file__).parent
SRC_IMAGE = HERE / "inputs" / "clinic.webp"
SYNTH_VIDEO = HERE / "inputs" / "synthetic_clinic.mp4"
REAL_VIDEO = HERE / "inputs" / "test_input_15.mp4"   # real clinic walkthrough
OUT_VIDEO = HERE / "outputs" / "annotated_output_15.mp4"
METRICS = HERE / "outputs" / "video_metrics.json"

MODEL_ID = "IDEA-Research/grounding-dino-tiny"
PROMPT = (
    "dental chair . dentist . doctor . hospital bed . autoclave . sterilizer . "
    "radiology equipment . x ray machine . sink . wash basin . dental light . "
    "medical equipment ."
)
BOX_THRESHOLD = 0.30
TEXT_THRESHOLD = 0.25
SAMPLE_FPS = 1          # 1 frame / second
SYNTH_SECONDS = 8
SYNTH_SRC_FPS = 25


def synthesize_video():
    """Ken-Burns pan/zoom over the still image → a short mp4 (simulates a walkthrough)."""
    img = cv2.cvtColor(np.array(Image.open(SRC_IMAGE).convert("RGB")), cv2.COLOR_RGB2BGR)
    H, W = img.shape[:2]
    out_w, out_h = 960, 540
    n = SYNTH_SECONDS * SYNTH_SRC_FPS
    vw = cv2.VideoWriter(str(SYNTH_VIDEO), cv2.VideoWriter_fourcc(*"mp4v"), SYNTH_SRC_FPS, (out_w, out_h))
    for i in range(n):
        p = i / max(n - 1, 1)
        zoom = 1.0 + 0.25 * p                       # zoom in over time
        cw, ch = int(W / zoom), int(H / zoom)
        x = int((W - cw) * p)                       # pan left→right
        y = int((H - ch) * 0.5)
        crop = img[y:y + ch, x:x + cw]
        vw.write(cv2.resize(crop, (out_w, out_h)))
    vw.release()
    print(f"[synth] wrote {SYNTH_VIDEO.name}  ({SYNTH_SECONDS}s @ {SYNTH_SRC_FPS}fps)")


def main():
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[env] device={device}")

    video_path = REAL_VIDEO if REAL_VIDEO.exists() else SYNTH_VIDEO
    if video_path == SYNTH_VIDEO and not SYNTH_VIDEO.exists():
        synthesize_video()
    print(f"[video] source = {video_path.name}{'  (SYNTHETIC)' if video_path==SYNTH_VIDEO else '  (REAL)'}")

    processor = AutoProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForZeroShotObjectDetection.from_pretrained(MODEL_ID).to(device).eval()

    cap = cv2.VideoCapture(str(video_path))
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 25
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    step = max(int(round(src_fps / SAMPLE_FPS)), 1)
    print(f"[video] {total} frames @ {src_fps:.0f}fps -> sampling every {step} frames")

    out_w, out_h = 960, 540
    writer = cv2.VideoWriter(str(OUT_VIDEO), cv2.VideoWriter_fourcc(*"mp4v"), SAMPLE_FPS, (out_w, out_h))

    palette, colors = {}, [(235,64,52),(34,197,94),(212,107,6),(129,140,248),
                           (245,158,11),(139,92,246),(100,116,139),(236,72,153)]
    per_frame_ms, sampled, peak_counts = [], 0, {}
    idx = 0
    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx % step == 0:
            frame = cv2.resize(frame, (out_w, out_h))
            pil = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            inputs = processor(images=pil, text=PROMPT, return_tensors="pt").to(device)
            t0 = time.time()
            with torch.no_grad():
                outputs = model(**inputs)
            per_frame_ms.append((time.time() - t0) * 1000)
            try:
                results = processor.post_process_grounded_object_detection(
                    outputs, threshold=BOX_THRESHOLD, text_threshold=TEXT_THRESHOLD,
                    target_sizes=[(out_h, out_w)])
            except TypeError:
                results = processor.post_process_grounded_object_detection(
                    outputs, inputs["input_ids"], box_threshold=BOX_THRESHOLD,
                    text_threshold=TEXT_THRESHOLD, target_sizes=[(out_h, out_w)])
            r = results[0]
            labels = r.get("text_labels", r.get("labels"))
            frame_counts = {}
            for box, score, label in zip(r["boxes"].cpu().numpy(), r["scores"].cpu().numpy(), labels):
                label = str(label)
                x1, y1, x2, y2 = [int(v) for v in box]
                palette.setdefault(label, colors[len(palette) % len(colors)])
                c = palette[label]
                cv2.rectangle(frame, (x1, y1), (x2, y2), c, 2)
                tag = f"{label} {score:.2f}"
                (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
                cv2.rectangle(frame, (x1, y1 - th - 6), (x1 + tw + 4, y1), c, -1)
                cv2.putText(frame, tag, (x1 + 2, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255,255,255), 1)
                frame_counts[label] = frame_counts.get(label, 0) + 1
            for k, v in frame_counts.items():
                peak_counts[k] = max(peak_counts.get(k, 0), v)
            writer.write(frame)
            sampled += 1
        idx += 1
    cap.release()
    writer.release()

    avg_ms = sum(per_frame_ms) / max(len(per_frame_ms), 1)
    metrics = {
        "device": device, "source": video_path.name, "synthetic": video_path == SYNTH_VIDEO,
        "sampled_frames": sampled, "avg_infer_ms_per_frame": round(avg_ms),
        "throughput_fps": round(1000 / avg_ms, 2) if avg_ms else None,
        "est_seconds_for_60s_clip_at_1fps": round(60 * avg_ms / 1000, 1),
        "peak_counts": peak_counts,
    }
    if device == "cuda":
        metrics["peak_vram_mb"] = round(torch.cuda.max_memory_allocated() / 1e6)
    METRICS.write_text(json.dumps(metrics, indent=2))

    print(f"\n[done] annotated → {OUT_VIDEO.name}")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()