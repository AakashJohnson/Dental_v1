"""
Annexure-II category registry — single source of truth for the detection pipeline.

Drives BOTH ends:
  - what Grounding DINO searches for   (short `dino_queries`)
  - how raw/garbled spans normalize     (`synonyms` + fuzzy match)
  - the allow-list                       (anything not here is rejected)
  - per-category color, min confidence, merge group, suppression, priority
  - `compliance_key` -> EquipmentRequirement.key for scoring (Node scoring.service)

`description` (rich VLM text) is intentionally NOT used as a DINO query — long
prompts cause Grounding DINO to merge spans (proven in the POC). Descriptions are
reserved for the optional vlm_validator.

Validated in detection-service-poc: 41 garbled DINO label variants -> 8 clean keys.
"""

# Colors are BGR (OpenCV). tier: "major_asset" runs by default; "instrument" is off.
CATEGORIES = {
    "dental_chair": {
        "display": "Dental Chair",
        "compliance_key": "dental_chair",
        "tier": "major_asset",
        "dino_queries": ["dental chair"],
        "synonyms": ["dental chair", "dentist chair", "patient chair", "treatment chair",
                     "dental unit chair", "chair hospital bed", "dental chair hospital bed"],
        "color": (235, 99, 37),       # blue
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 8,
    },
    "doctor": {
        "display": "Doctor / Dentist",
        "compliance_key": "faculty",
        "tier": "major_asset",
        "dino_queries": ["dentist", "doctor"],
        "synonyms": ["dentist", "doctor", "dentist doctor", "dental surgeon",
                     "clinical staff", "medical staff"],
        "color": (94, 197, 34),       # green
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 6,
    },
    "patient": {
        "display": "Patient",
        "compliance_key": None,        # not scored; annotation/inventory only
        "tier": "major_asset",
        "dino_queries": ["patient"],
        "synonyms": ["patient", "seated patient", "person sitting in dental chair"],
        "color": (22, 115, 249),      # orange
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 5,
    },
    "hospital_bed": {
        "display": "Hospital Bed",
        "compliance_key": "hospital_bed",
        "tier": "major_asset",
        "dino_queries": ["hospital bed"],
        "synonyms": ["hospital bed", "examination bed", "patient bed", "medical bed"],
        "color": (212, 191, 6),       # cyan
        "min_confidence": 0.40,       # raised — frequent false positive on counters/chairs
        "merge_group": None,
        "context_suppress": ["dental_chair"],
        "priority": 3,
    },
    "sterilisation": {
        "display": "Autoclave / Sterilizer",
        "compliance_key": "sterilisation",
        "tier": "major_asset",
        "dino_queries": ["autoclave"],
        "synonyms": ["autoclave", "sterilizer", "sterilization machine",
                     "dental sterilizer", "doctorrilizer"],
        "color": (129, 185, 16),      # emerald
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 7,
    },
    "radiology": {
        "display": "Radiology Equipment",
        "compliance_key": "radiology",
        "tier": "major_asset",
        "dino_queries": ["x ray machine"],
        "synonyms": ["x ray machine", "xray", "x ray", "ray machine", "radiology equipment",
                     "radiography equipment", "imaging equipment", "tubehead", "radiograph",
                     "opg", "rvg", "logy equipment x ray machine"],
        "color": (11, 158, 245),      # amber
        "min_confidence": 0.42,       # raised (Phase 6) — was firing on screens/trays/window blinds
        "merge_group": "radiology_unit",
        "context_suppress": [],
        "priority": 9,
    },
    "scrub": {
        "display": "Wash Basin / Sink",
        "compliance_key": "scrub",
        "tier": "major_asset",
        "dino_queries": ["sink"],
        "synonyms": ["sink", "wash basin", "sink wash basin", "hand wash station",
                     "water sink", "hospital bed sink"],
        "color": (246, 92, 139),      # violet
        "min_confidence": 0.38,       # raised — chair headrests misread as sinks
        "merge_group": None,
        "context_suppress": ["dental_chair"],
        "priority": 4,
    },
    "dental_light": {
        "display": "Dental Light",
        "compliance_key": None,        # annotation only (not a scored requirement)
        "tier": "major_asset",
        "dino_queries": ["dental light"],
        "synonyms": ["dental light", "operating light", "examination light", "dental lamp",
                     "ray machine dental light", "doctorrilizer dental light"],
        "color": (8, 179, 234),       # yellow
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 6,
    },
    "medical_equipment": {
        "display": "Medical Equipment",
        "compliance_key": None,        # generic catch — stats only
        "tier": "major_asset",
        "dino_queries": ["medical equipment"],
        "synonyms": ["medical equipment", "dental equipment", "clinical equipment",
                     "treatment equipment", "equipment"],
        "color": (139, 116, 100),     # slate
        "min_confidence": 0.40,
        "merge_group": None,
        "context_suppress": [],
        "priority": 1,
    },
}


def active(tier="major_asset"):
    return {k: v for k, v in CATEGORIES.items() if v["tier"] == tier}


def compliance_key(category_key: str):
    """Map a category to its EquipmentRequirement.key (or None if not scored)."""
    cat = CATEGORIES.get(category_key)
    return cat.get("compliance_key") if cat else None