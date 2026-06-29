"""
Prompt Engine POC — re-run Grounding DINO on the real clip with the CONSTRAINED
short prompt + normalize/resolve cleanup, and produce a clean annotated video.

Compares raw DINO labels (garbled) vs clean Annexure-II labels after the engine.

Run:  python test_prompt_engine.py
"""
import time
import json
from collections import Counter
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
import torch
from transformers import AutoProcessor, AutoModelForZeroShotObjectDetection

from prompt_engine import build_prompt, normalize, resolve
from prompt_engine.categories import active

HERE = Path(__file__).parent
VIDEO = HERE / "inputs" / "test_input_15.mp4"
OUT_VIDEO = HERE / "outputs" / "annotated_output_15_clean.mp4"
METRICS = HERE / "outputs" / "prompt_engine_metrics.json"

MODEL_ID = "IDEA-Research/grounding-dino-tiny"
TEXT_THRESHOLD = 0.20
BOX_THRESHOLD = 0.25          # engine applies per-category min_confidence after
SAMPLE_FPS = 1
OUT_W, OUT_H = 960, 540


def main():
    device = "cuda" if torch.cuda.is_available() else "cpu"
    prompt = build_prompt("major_asset")
    cats = active("major_asset")
    print(f"[env] device={device}")
    print(f"[prompt] {prompt}")

    processor = AutoProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForZeroShotObjectDetection.from_pretrained(MODEL_ID).to(device).eval()

    cap = cv2.VideoCapture(str(VIDEO))
    src_fps = cap.get(cv2.CAP_PROP_FPS) or 30
    step = max(int(round(src_fps / SAMPLE_FPS)), 1)
    writer = cv2.VideoWriter(str(OUT_VIDEO), cv2.VideoWriter_fourcc(*"mp4v"), SAMPLE_FPS, (OUT_W, OUT_H))

    raw_labels, clean_keys, peak_counts = Counter(), Counter(), {}
    rejected = Counter()
    per_frame_ms, idx, sampled = [], 0, 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if idx % step == 0:
            frame = cv2.resize(frame, (OUT_W, OUT_H))
            pil = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            inputs = processor(images=pil, text=prompt, return_tensors="pt").to(device)
            t0 = time.time()
            with torch.no_grad():
                outputs = model(**inputs)
            per_frame_ms.append((time.time() - t0) * 1000)
            try:
                results = processor.post_process_grounded_object_detection(
                    outputs, threshold=BOX_THRESHOLD, text_threshold=TEXT_THRESHOLD,
                    target_sizes=[(OUT_H, OUT_W)])
            except TypeError:
                results = processor.post_process_grounded_object_detection(
                    outputs, inputs["input_ids"], box_threshold=BOX_THRESHOLD,
                    text_threshold=TEXT_THRESHOLD, target_sizes=[(OUT_H, OUT_W)])
            r = results[0]
            labels = r.get("text_labels", r.get("labels"))

            # raw -> normalize -> collect frame detections
            frame_dets = []
            for box, score, label in zip(r["boxes"].cpu().numpy(), r["scores"].cpu().numpy(), labels):
                label = str(label)
                raw_labels[label] += 1
                key, _ = normalize(label)
                if key is None:
                    rejected[label] += 1
                    continue
                frame_dets.append({"key": key, "score": float(score),
                                   "box": [int(v) for v in box]})

            # resolve (NMS, merge, suppress, doctor/patient)
            clean = resolve(frame_dets, "major_asset")

            # annotate clean
            fc = {}
            for d in clean:
                clean_keys[d["key"]] += 1
                fc[d["key"]] = fc.get(d["key"], 0) + 1
                x1, y1, x2, y2 = d["box"]
                c = cats[d["key"]]["color"]
                disp = cats[d["key"]]["display"]
                cv2.rectangle(frame, (x1, y1), (x2, y2), c, 2)
                tag = f"{disp} {d['score']:.2f}"
                (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
                cv2.rectangle(frame, (x1, y1 - th - 6), (x1 + tw + 4, y1), c, -1)
                cv2.putText(frame, tag, (x1 + 2, y1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
            for k, v in fc.items():
                peak_counts[k] = max(peak_counts.get(k, 0), v)
            writer.write(frame)
            sampled += 1
        idx += 1
    cap.release()
    writer.release()

    avg_ms = sum(per_frame_ms) / max(len(per_frame_ms), 1)
    metrics = {
        "device": device, "prompt": prompt, "sampled_frames": sampled,
        "avg_infer_ms_per_frame": round(avg_ms),
        "raw_dino_label_variants": len(raw_labels),
        "clean_category_keys": sorted(clean_keys.keys()),
        "rejected_label_variants": len(rejected),
        "peak_counts": peak_counts,
        "raw_labels_sample": raw_labels.most_common(20),
        "rejected_sample": rejected.most_common(10),
    }
    METRICS.write_text(json.dumps(metrics, indent=2))

    print(f"\n[out] {OUT_VIDEO.name}")
    print(f"[raw] {len(raw_labels)} distinct DINO label variants")
    print(f"[clean] keys: {sorted(clean_keys.keys())}")
    print(f"[reject] {len(rejected)} off-list variants dropped")
    print(f"[peak_counts] {json.dumps(peak_counts)}")


if __name__ == "__main__":
    main()