"""
Aggregate clean per-frame detections into compliance summary + zones.

summaryCounts: peak SIMULTANEOUS count per EquipmentRequirement.key across frames
               (not the sum) — matches how the Node scoring.service expects counts.
zones:         lightweight grouping of co-occurring equipment into named clinic areas.
"""
from .prompt_engine.categories import compliance_key, CATEGORIES

# Co-occurrence rules → named clinic zone (demo-grade heuristic, not a segmenter).
ZONE_RULES = [
    ("Operatory", {"dental_chair", "dental_light", "scrub"}),
    ("Radiology", {"radiology"}),
    ("Sterilization", {"sterilisation"}),
    ("Ward", {"hospital_bed"}),
]


def aggregate(frames):
    """
    frames: list of per-frame detection lists (each detection has `key`).
    Returns (summary_counts_by_requirement_key, zones).
    """
    peak_by_category = {}
    seen_categories = set()

    for dets in frames:
        per_frame = {}
        for d in dets:
            per_frame[d["key"]] = per_frame.get(d["key"], 0) + 1
            seen_categories.add(d["key"])
        for k, n in per_frame.items():
            peak_by_category[k] = max(peak_by_category.get(k, 0), n)

    # Map category peaks -> EquipmentRequirement keys (scored categories only).
    summary_counts = {}
    for cat_key, n in peak_by_category.items():
        rk = compliance_key(cat_key)
        if rk:
            summary_counts[rk] = max(summary_counts.get(rk, 0), n)

    zones = []
    for name, members in ZONE_RULES:
        present = sorted(members & seen_categories)
        if present:
            zones.append({"name": name, "equipment": [CATEGORIES[k]["display"] for k in present]})

    return summary_counts, zones