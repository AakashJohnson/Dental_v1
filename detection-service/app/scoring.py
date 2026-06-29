"""Server-side compliance scoring — enforces statutory minimum counts.

Identical rules to the Node backend scoring.service.js:
  satisfied      = detected_count >= requirement.min
  critical weight = 2, normal weight = 1
  score          = weighted_got / weighted_total * 100
  verdict: >=80 and no critical missing -> Recommended
           >=50 -> Conditional
           else -> Deficient
"""
from .config import EQUIPMENT_REQUIREMENTS


def calculate_score(counts: dict[str, int]):
    total = 0
    got = 0
    critical_missing = False
    checklist = []

    for req in EQUIPMENT_REQUIREMENTS:
        detected = int(counts.get(req["key"], 0) or 0)
        satisfied = detected >= req["min"]
        weight = 2 if req["critical"] else 1
        total += weight
        if satisfied:
            got += weight
        if req["critical"] and not satisfied:
            critical_missing = True
        checklist.append(
            {
                "requirement_key": req["key"],
                "label": req["label"],
                "required_min": req["min"],
                "detected_count": detected,
                "satisfied": satisfied,
                "critical": req["critical"],
            }
        )

    score = round((got / total) * 100) if total else 0
    if score >= 80 and not critical_missing:
        verdict = "Recommended"
    elif score >= 50:
        verdict = "Conditional"
    else:
        verdict = "Deficient"

    return {
        "score": score,
        "verdict": verdict,
        "weighted_got": got,
        "weighted_total": total,
        "checklist": checklist,
    }
