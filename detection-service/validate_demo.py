"""
Phase 6 demo validation — run real clinic clips through the detection pipeline,
capture summaryCounts, compliance score, processing time, and sample frames.

Run from detection-service/:  python validate_demo.py
Outputs under ../detection-service-poc/outputs/val/<name>/.
"""
import json
import time
from pathlib import Path

import cv2

from app import pipeline

HERE = Path(__file__).parent
INPUTS = HERE.parent / "detection-service-poc" / "inputs"
OUT = HERE.parent / "detection-service-poc" / "outputs" / "val"
OUT.mkdir(parents=True, exist_ok=True)

VIDEOS = ["dental_clinic_5", "dental_clinic_6", "dental_clinic_9"]

# Mirror of backend scoring.service + EquipmentRequirement seed (data.js).
REQS = [
    ("dental_chair", 10, True),
    ("hospital_bed", 100, True),
    ("faculty", 1, False),
    ("radiology", 1, False),
    ("scrub", 1, False),
    ("sterilisation", 1, False),
    ("pharmacy", 1, False),
]


def score(counts):
    total = got = 0
    rows = []
    for key, mn, crit in REQS:
        w = 2 if crit else 1
        total += w
        detected = counts.get(key, 0)
        ok = detected >= mn
        if ok:
            got += w
        rows.append((key, detected, mn, crit, ok))
    return round(got / total * 100) if total else 0, rows


def main():
    summary = {}
    for name in VIDEOS:
        vid = INPUTS / f"{name}.mp4"
        if not vid.exists():
            print(f"!! missing {vid}")
            continue
        print(f"\n=== {name} ===")
        t0 = time.time()
        res = pipeline.process_video(name, str(vid))
        elapsed = round(time.time() - t0, 1)
        counts = res["summaryCounts"]
        sc, rows = score(counts)
        print(f"device={res['device']} frames={res['frameCount']} avg_ms={res['avgInferMsPerFrame']} elapsed={elapsed}s")
        print(f"summaryCounts={json.dumps(counts)}")
        print(f"complianceScore={sc}%")

        # save 3 sample annotated frames for FP/FN inspection
        ann = Path(res["annotatedPath"])
        cap = cv2.VideoCapture(str(ann))
        n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        vdir = OUT / name
        vdir.mkdir(exist_ok=True)
        for i, fr in enumerate([max(0, n // 4), n // 2, max(0, 3 * n // 4)]):
            cap.set(cv2.CAP_PROP_POS_FRAMES, fr)
            ok, img = cap.read()
            if ok:
                cv2.imwrite(str(vdir / f"frame_{i}.jpg"), img)
        cap.release()

        summary[name] = {
            "frames": res["frameCount"], "avg_ms": res["avgInferMsPerFrame"],
            "elapsed_s": elapsed, "summaryCounts": counts, "complianceScore": sc,
            "checklist": [{"key": k, "detected": d, "min": m, "critical": c, "satisfied": s} for k, d, m, c, s in rows],
        }

    (OUT / "metrics.json").write_text(json.dumps(summary, indent=2))
    print(f"\n[done] metrics -> {OUT / 'metrics.json'}")


if __name__ == "__main__":
    main()