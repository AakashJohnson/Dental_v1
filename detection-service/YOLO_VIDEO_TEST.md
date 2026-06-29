# YOLOv11n Video Detection Test Guide

Quick setup to test YOLOv11n on dental clinic videos.

## Setup

### 1. Install dependencies

```powershell
cd detection-service
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
pip install opencv-python  # For video processing
```

### 2. Prepare your dental clinic video

- Place your video file in the detection-service folder or provide full path
- Supported formats: `.mp4`, `.avi`, `.mov`, `.mkv`
- Recommended: 1-5 minute clips (smaller = faster testing)

### 3. Run the test

#### Basic test (saves annotated video)

```powershell
python test_yolo_video.py your_video.mp4 --output annotated_output.mp4
```

#### With custom confidence threshold

```powershell
python test_yolo_video.py your_video.mp4 --output annotated_output.mp4 --conf 0.5
```

#### Custom model

```powershell
python test_yolo_video.py your_video.mp4 --model yolo11m.pt
```

## Output

The script generates:

1. **Annotated Video** (`annotated_output.mp4`)
   - Bounding boxes around detected equipment
   - Confidence scores
   - Equipment labels

2. **Detection Report** (`annotated_output.json`)
   - Total detections
   - Equipment counts
   - **Compliance score** (vs DCI Annexure-II)
   - Pass/Fail verdict

## What Gets Detected

**Equipment Mapping (COCO → DCI Requirements):**

| COCO Class | DCI Requirement | Min Required | Critical |
|---|---|---|---|
| chair | dental_chair | 10 | ✓ |
| bed | hospital_bed | 5 | ✓ |
| person | faculty | 1 | ✓ |
| tv, laptop | radiology | 1 | ✓ |
| sink | scrub | 1 | ✗ |
| bottle, cup, vase | sterilisation | 1 | ✗ |
| refrigerator | pharmacy | 1 | ✗ |

## Example Output

```
============================================================
COMPLIANCE REPORT
============================================================
✓ PASS [CRITICAL] dental_chair       | Detected:  8 | Required: 10
✓ PASS [CRITICAL] hospital_bed       | Detected:  6 | Required:  5
✓ PASS [CRITICAL] faculty            | Detected:  3 | Required:  1
✓ PASS [CRITICAL] radiology          | Detected:  1 | Required:  1
✓ PASS [OPTIONAL] scrub              | Detected:  2 | Required:  1
✓ PASS [OPTIONAL] sterilisation      | Detected:  1 | Required:  1
✓ PASS [OPTIONAL] pharmacy           | Detected:  1 | Required:  1
============================================================
Overall Compliance Score: 94.3%
Critical Items Score: 100.0%
Total Detections: 23
Video Duration: 45.3 seconds
============================================================
```

## Troubleshooting

### Issue: "No module named 'ultralytics'"

```powershell
pip install ultralytics torch torchvision
```

### Issue: "CUDA out of memory"

- Use lighter model: `python test_yolo_video.py video.mp4 --model yolo11n.pt`
- Or reduce video resolution before testing

### Issue: Video plays back choppy

- The output video is compressed; playback in VLC or Chrome works best

## Performance Tips

- **For quick testing**: First 30 seconds of video
- **For accuracy**: Use full video
- **Confidence threshold** (default 0.35):
  - Higher (0.5-0.7) = fewer false positives
  - Lower (0.2-0.35) = more detections (may include false positives)

## Show to Manager

1. Run on representative dental clinic video
2. Play the **annotated_output.mp4** showing real-time detections
3. Show the **compliance report** with final scores
4. Highlight:
   - ✓ Accurate dental chair detection
   - ✓ Faculty/people detection
   - ✓ Equipment compliance scoring
   - ✓ DCI Annexure-II alignment

---

**Next Steps:** Fine-tune with custom dental equipment model if needed (contact for training data collection)
