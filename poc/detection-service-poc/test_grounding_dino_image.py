"""
Grounding DINO feasibility spike — single dental-clinic image.
Loads one image, runs open-vocab detection, draws colored boxes + labels,
saves an annotated image, and prints a per-detection table + timing.

Run:  python test_grounding_dino_image.py
"""
import time
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from transformers import AutoProcessor, AutoModelForZeroShotObjectDetection

HERE = Path(__file__).parent
IMAGE_PATH = HERE / "inputs" / "clinic.webp"
OUT_PATH = HERE / "outputs" / "test_image_annotated.jpg"
RESULTS_JSON = HERE / "outputs" / "image_results.json"

# Smaller model — fits a 4 GB GPU and runs on CPU. Swap to -base if VRAM allows.
MODEL_ID = "IDEA-Research/grounding-dino-tiny"

# Prompt from the spike brief. Grounding DINO wants lowercase, period-separated.
PROMPT = (
    "dental chair . dentist . doctor . hospital bed . autoclave . sterilizer . "
    "radiology equipment . x ray machine . sink . wash basin . dental light . "
    "medical equipment ."
)

BOX_THRESHOLD = 0.30
TEXT_THRESHOLD = 0.25


def main():
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[env] torch={torch.__version__}  cuda_available={torch.cuda.is_available()}  device={device}")

    if not IMAGE_PATH.exists():
        sys.exit(f"Missing test image: {IMAGE_PATH}")
    image = Image.open(IMAGE_PATH).convert("RGB")
    print(f"[img] {IMAGE_PATH.name}  size={image.size}")

    t0 = time.time()
    processor = AutoProcessor.from_pretrained(MODEL_ID)
    model = AutoModelForZeroShotObjectDetection.from_pretrained(MODEL_ID).to(device).eval()
    print(f"[load] model+processor loaded in {time.time()-t0:.1f}s")

    inputs = processor(images=image, text=PROMPT, return_tensors="pt").to(device)

    # warm-up + timed run
    with torch.no_grad():
        t1 = time.time()
        outputs = model(**inputs)
        infer_s = time.time() - t1

    target_sizes = [image.size[::-1]]  # (h, w)
    # transformers 5.x renamed args; try the current signature, fall back to older.
    try:
        results = processor.post_process_grounded_object_detection(
            outputs, threshold=BOX_THRESHOLD, text_threshold=TEXT_THRESHOLD, target_sizes=target_sizes
        )
    except TypeError:
        results = processor.post_process_grounded_object_detection(
            outputs, inputs["input_ids"], box_threshold=BOX_THRESHOLD,
            text_threshold=TEXT_THRESHOLD, target_sizes=target_sizes
        )
    res = results[0]

    boxes = res["boxes"].cpu().numpy()
    scores = res["scores"].cpu().numpy()
    labels = res.get("text_labels", res.get("labels"))
    if labels is not None and not isinstance(labels[0], str):
        labels = [str(l) for l in labels]

    print(f"\n[infer] {infer_s*1000:.0f} ms  ({len(boxes)} raw detections)")
    if device == "cuda":
        print(f"[gpu] peak VRAM: {torch.cuda.max_memory_allocated()/1e6:.0f} MB")

    # --- annotate with OpenCV (per-class color) ---
    import cv2
    img_bgr = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)
    palette = {}
    colors = [(235,64,52),(34,197,94),(212,107,6),(129,140,248),(245,158,11),
              (139,92,246),(100,116,139),(236,72,153),(99,102,241),(249,115,22)]
    rows = []
    for box, score, label in sorted(zip(boxes, scores, labels), key=lambda x: -x[1]):
        x1, y1, x2, y2 = [int(v) for v in box]
        if label not in palette:
            palette[label] = colors[len(palette) % len(colors)]
        c = palette[label]
        cv2.rectangle(img_bgr, (x1, y1), (x2, y2), c, 3)
        tag = f"{label} {score:.2f}"
        (tw, th), _ = cv2.getTextSize(tag, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
        cv2.rectangle(img_bgr, (x1, y1 - th - 8), (x1 + tw + 4, y1), c, -1)
        cv2.putText(img_bgr, tag, (x1 + 2, y1 - 5), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        rows.append({"label": label, "score": round(float(score), 3), "box": [x1, y1, x2, y2]})

    cv2.imwrite(str(OUT_PATH), img_bgr)
    RESULTS_JSON.write_text(json.dumps({
        "model": MODEL_ID, "device": device, "infer_ms": round(infer_s*1000),
        "box_threshold": BOX_THRESHOLD, "text_threshold": TEXT_THRESHOLD,
        "detections": rows,
    }, indent=2))

    print(f"\n[out] {OUT_PATH}")
    print(f"[out] {RESULTS_JSON}")
    print("\n=== detections (sorted by confidence) ===")
    for r in rows:
        print(f"  {r['score']:.2f}  {r['label']}")
    if not rows:
        print("  (none above threshold)")


if __name__ == "__main__":
    main()