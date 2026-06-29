"""
Standalone YOLOv11n video detection test for dental clinic videos.

This script supports both single and batch processing:
1. Loads dental clinic video(s)
2. Runs YOLOv11n inference frame-by-frame
3. Detects dental equipment (chairs, X-ray, beds, etc.)
4. Saves annotated video(s) with bounding boxes
5. Generates detection statistics report(s)

Usage (Single mode):
    python test_yolo_video.py <video_path> [--output output.mp4] [--conf 0.35]

Example (Single):
    python test_yolo_video.py dental_clinic.mp4 --output dental_annotated.mp4 --conf 0.35

Usage (Batch mode):
    python test_yolo_video.py --batch <directory> [--pattern dental_clinic_*.mp4] [--conf 0.35]

Example (Batch):
    python test_yolo_video.py --batch ./videos --pattern dental_clinic_*.mp4

    Input:  dental_clinic_2.mp4, dental_clinic_3.mp4, dental_clinic_4.mp4
    Output: annotated_output_2.mp4, annotated_output_3.mp4, annotated_output_4.mp4
"""

import cv2
import argparse
import logging
from pathlib import Path
from collections import defaultdict, Counter
from typing import Dict, List, Tuple
import numpy as np

# Dental equipment mapping (COCO classes → dental requirements)
COCO_TO_REQUIREMENT = {
    "chair": "dental_chair",
    "bed": "hospital_bed",
    "person": "faculty",
    "tv": "radiology",
    "laptop": "radiology",
    "sink": "scrub",
    "bottle": "sterilisation",
    "cup": "sterilisation",
    "vase": "sterilisation",
    "refrigerator": "pharmacy",
}

# DCI Annexure-II minimum requirements
DCI_REQUIREMENTS = {
    "dental_chair": {"required_min": 10, "critical": True},
    "hospital_bed": {"required_min": 5, "critical": True},
    "faculty": {"required_min": 1, "critical": True},
    "radiology": {"required_min": 1, "critical": True},
    "scrub": {"required_min": 1, "critical": False},
    "sterilisation": {"required_min": 1, "critical": False},
    "pharmacy": {"required_min": 1, "critical": False},
}

# Color map for visualization
CLASS_COLORS = {
    "dental_chair": (0, 255, 0),      # Green
    "hospital_bed": (255, 0, 0),      # Red
    "faculty": (0, 0, 255),           # Blue
    "radiology": (255, 255, 0),       # Cyan
    "scrub": (255, 0, 255),           # Magenta
    "sterilisation": (0, 255, 255),   # Yellow
    "pharmacy": (128, 0, 128),        # Purple
}

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger(__name__)


class YOLOVideoDetector:
    """YOLOv11n video detection with frame-by-frame processing."""

    def __init__(self, model_name: str = "yolo11n.pt", conf_threshold: float = 0.35):
        """Initialize YOLOv11n model."""
        try:
            from ultralytics import YOLO
            log.info(f"Loading {model_name}...")
            self.model = YOLO(model_name)
            self.conf_threshold = conf_threshold
            self.model_names = self.model.names
            log.info(f"Model loaded successfully. Confidence threshold: {conf_threshold}")
        except ImportError:
            raise ImportError("ultralytics not installed. Run: pip install ultralytics")

    def detect_frame(self, frame: np.ndarray) -> List[Dict]:
        """Run inference on a single frame."""
        results = self.model.predict(frame, conf=self.conf_threshold, verbose=False)
        detections = []

        if not results or not results[0].boxes:
            return detections

        boxes = results[0].boxes
        for box in boxes:
            cls_id = int(box.cls[0])
            cls_name = self.model_names[cls_id]
            
            # Skip if not in our dental equipment mapping
            if cls_name not in COCO_TO_REQUIREMENT:
                continue

            x1, y1, x2, y2 = [float(v) for v in box.xyxy[0]]
            conf = float(box.conf[0])
            
            detections.append({
                "cls": cls_name,
                "requirement": COCO_TO_REQUIREMENT[cls_name],
                "confidence": conf,
                "bbox": (int(x1), int(y1), int(x2), int(y2)),  # x1, y1, x2, y2
            })

        return detections

    def process_video(self, video_path: str, output_path: str = None) -> Dict:
        """Process entire video and save annotated output."""
        video_path = Path(video_path)
        if not video_path.exists():
            raise FileNotFoundError(f"Video not found: {video_path}")

        log.info(f"Opening video: {video_path}")
        cap = cv2.VideoCapture(str(video_path))

        if not cap.isOpened():
            raise RuntimeError(f"Cannot open video: {video_path}")

        # Get video properties
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        fps = cap.get(cv2.CAP_PROP_FPS)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        log.info(f"Video: {width}x{height} @ {fps:.1f} fps, {total_frames} frames")

        # Setup video writer if output requested
        out = None
        if output_path:
            output_path = Path(output_path)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            out = cv2.VideoWriter(str(output_path), fourcc, fps, (width, height))
            log.info(f"Output will be saved to: {output_path}")

        # Frame-by-frame processing
        frame_count = 0
        all_detections = []
        equipment_counts = defaultdict(int)

        try:
            while True:
                ret, frame = cap.read()
                if not ret:
                    break

                frame_count += 1
                if frame_count % 30 == 0:
                    log.info(f"Processing frame {frame_count}/{total_frames}")

                # Detect objects
                detections = self.detect_frame(frame)
                all_detections.extend(detections)

                # Count detections
                for det in detections:
                    equipment_counts[det["requirement"]] += 1

                # Draw bounding boxes
                annotated_frame = frame.copy()
                for det in detections:
                    x1, y1, x2, y2 = det["bbox"]
                    req = det["requirement"]
                    color = CLASS_COLORS.get(req, (200, 200, 200))
                    conf = det["confidence"]

                    # Draw box
                    cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), color, 2)

                    # Draw label
                    label = f"{req} ({conf:.2f})"
                    font = cv2.FONT_HERSHEY_SIMPLEX
                    font_scale = 0.5
                    thickness = 1
                    (text_w, text_h), _ = cv2.getTextSize(label, font, font_scale, thickness)
                    cv2.rectangle(
                        annotated_frame,
                        (x1, y1 - text_h - 4),
                        (x1 + text_w, y1),
                        color,
                        -1
                    )
                    cv2.putText(
                        annotated_frame,
                        label,
                        (x1, y1 - 2),
                        font,
                        font_scale,
                        (0, 0, 0),
                        thickness
                    )

                # Add frame info
                frame_info = f"Frame: {frame_count}/{total_frames} | Detections: {len(detections)}"
                cv2.putText(
                    annotated_frame,
                    frame_info,
                    (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (0, 255, 0),
                    2
                )

                # Write to output video
                if out:
                    out.write(annotated_frame)

        finally:
            cap.release()
            if out:
                out.release()

        # Generate statistics
        stats = self._generate_report(
            all_detections,
            equipment_counts,
            total_frames,
            fps
        )

        return stats

    def _generate_report(self, all_detections, equipment_counts, total_frames, fps):
        """Generate detection statistics and compliance report."""
        report = {
            "total_detections": len(all_detections),
            "total_frames": total_frames,
            "video_duration_seconds": total_frames / fps,
            "equipment_counts": dict(equipment_counts),
            "compliance": {},
            "summary": {},
        }

        # Calculate compliance
        log.info("\n" + "="*60)
        log.info("COMPLIANCE REPORT")
        log.info("="*60)

        total_required = 0
        total_satisfied = 0
        critical_satisfied = 0
        critical_required = 0

        for req_key, req_spec in DCI_REQUIREMENTS.items():
            detected_count = equipment_counts.get(req_key, 0)
            required_min = req_spec["required_min"]
            is_critical = req_spec["critical"]
            satisfied = detected_count >= required_min

            total_required += required_min
            if satisfied:
                total_satisfied += required_min
            if is_critical:
                critical_required += required_min
                if satisfied:
                    critical_satisfied += required_min

            status = "✓ PASS" if satisfied else "✗ FAIL"
            critical_tag = "[CRITICAL]" if is_critical else "[OPTIONAL]"
            
            log.info(
                f"{status} {critical_tag} {req_key:20} | "
                f"Detected: {detected_count:2} | Required: {required_min:2}"
            )

            report["compliance"][req_key] = {
                "detected": detected_count,
                "required": required_min,
                "satisfied": satisfied,
                "critical": is_critical,
            }

        # Overall score
        compliance_score = (total_satisfied / total_required * 100) if total_required > 0 else 0
        critical_score = (critical_satisfied / critical_required * 100) if critical_required > 0 else 0

        log.info("="*60)
        log.info(f"Overall Compliance Score: {compliance_score:.1f}%")
        log.info(f"Critical Items Score: {critical_score:.1f}%")
        log.info(f"Total Detections: {len(all_detections)}")
        log.info(f"Video Duration: {report['video_duration_seconds']:.1f} seconds")
        log.info("="*60 + "\n")

        report["summary"] = {
            "compliance_score": round(compliance_score, 1),
            "critical_score": round(critical_score, 1),
            "verdict": "PASS" if compliance_score >= 80 else "FAIL",
        }

        return report


def process_batch(directory: str, output_dir: str = None, pattern: str = "dental_clinic_*.mp4", conf_threshold: float = 0.35, model_name: str = "yolo11n.pt"):
    """Process multiple videos matching a pattern."""
    import glob
    import json
    import re

    dir_path = Path(directory)
    if not dir_path.exists():
        raise FileNotFoundError(f"Directory not found: {directory}")

    # Set output directory (default to sibling test_output folder)
    if output_dir:
        out_dir = Path(output_dir)
    else:
        out_dir = dir_path.parent / "test_output"

    out_dir.mkdir(parents=True, exist_ok=True)
    log.info(f"Output directory: {out_dir}")

    # Find all matching videos
    video_files = sorted(glob.glob(str(dir_path / pattern)))

    if not video_files:
        log.warning(f"No videos found matching pattern '{pattern}' in {directory}")
        return {"processed": 0, "results": []}

    log.info(f"Found {len(video_files)} video(s) matching pattern '{pattern}'")

    # Initialize detector once
    detector = YOLOVideoDetector(model_name=model_name, conf_threshold=conf_threshold)

    batch_results = []

    for idx, video_path in enumerate(video_files, 1):
        video_path = Path(video_path)
        log.info(f"\n[{idx}/{len(video_files)}] Processing: {video_path.name}")

        # Extract number from filename (e.g., "dental_clinic_2.mp4" → 2)
        match = re.search(r'_(\d+)\.mp4$', video_path.name)
        if not match:
            log.warning(f"Skipping {video_path.name} - cannot extract number from filename")
            continue

        file_number = match.group(1)
        output_path = out_dir / f"annotated_output_{file_number}.mp4"
        report_path = output_path.with_suffix(".json")

        try:
            report = detector.process_video(str(video_path), output_path=str(output_path))

            # Save report
            with open(report_path, "w") as f:
                json.dump(report, f, indent=2)

            batch_results.append({
                "input": video_path.name,
                "output": output_path.name,
                "report": report_path.name,
                "status": "success",
                "verdict": report["summary"]["verdict"]
            })

            log.info(f"✓ Completed: {output_path.name} | Verdict: {report['summary']['verdict']}")

        except Exception as e:
            log.error(f"✗ Failed: {video_path.name} - {e}")
            batch_results.append({
                "input": video_path.name,
                "status": "failed",
                "error": str(e)
            })

    # Summary
    log.info("\n" + "="*60)
    log.info("BATCH PROCESSING SUMMARY")
    log.info("="*60)
    log.info(f"Total videos processed: {len([r for r in batch_results if r['status'] == 'success'])}/{len(video_files)}")

    for result in batch_results:
        if result["status"] == "success":
            log.info(f"  ✓ {result['input']} → {result['output']} ({result['verdict']})")
        else:
            log.info(f"  ✗ {result['input']} - {result.get('error', 'Unknown error')}")

    log.info("="*60 + "\n")

    return {"processed": len(batch_results), "results": batch_results}


def main():
    parser = argparse.ArgumentParser(
        description="Test YOLOv11n on dental clinic videos (single or batch)"
    )

    # Mode selection
    mode_group = parser.add_mutually_exclusive_group(required=True)
    mode_group.add_argument(
        "video",
        nargs="?",
        help="Path to input video file (for single mode)"
    )
    mode_group.add_argument(
        "--batch",
        type=str,
        metavar="DIRECTORY",
        help="Process all matching videos in directory (batch mode)"
    )

    parser.add_argument(
        "--output",
        default=None,
        help="Output video path (single mode only)"
    )
    parser.add_argument(
        "--output-dir",
        default=None,
        help="Output directory for batch mode (default: ./test_output)"
    )
    parser.add_argument(
        "--pattern",
        default="dental_clinic_*.mp4",
        help="Video filename pattern for batch mode (default: dental_clinic_*.mp4)"
    )
    parser.add_argument(
        "--conf",
        type=float,
        default=0.35,
        help="Confidence threshold (default: 0.35)"
    )
    parser.add_argument(
        "--model",
        default="yolo11n.pt",
        help="YOLO model name (default: yolo11n.pt)"
    )

    args = parser.parse_args()

    try:
        if args.batch:
            # Batch mode
            log.info(f"Running in BATCH mode on directory: {args.batch}")
            process_batch(
                directory=args.batch,
                output_dir=args.output_dir,
                pattern=args.pattern,
                conf_threshold=args.conf,
                model_name=args.model
            )
        else:
            # Single mode
            if not args.video:
                parser.error("Either 'video' (single mode) or '--batch' (batch mode) required")

            log.info(f"Running in SINGLE mode on video: {args.video}")
            detector = YOLOVideoDetector(model_name=args.model, conf_threshold=args.conf)
            report = detector.process_video(args.video, output_path=args.output)

            # Save report as JSON
            import json
            report_path = Path(args.output or "output.mp4").with_suffix(".json")
            with open(report_path, "w") as f:
                json.dump(report, f, indent=2)
            log.info(f"Report saved to: {report_path}")

    except Exception as e:
        log.error(f"Error: {e}")
        return 1

    return 0


if __name__ == "__main__":
    exit(main())
