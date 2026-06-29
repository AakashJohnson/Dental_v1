"""
Annexure-II category registry (POC).

Single source of truth for:
  - what Grounding DINO searches for   (short `dino_queries`)
  - how raw/garbled spans normalize     (`synonyms` + fuzzy match)
  - the allow-list                       (anything not here is rejected)
  - per-category color, min confidence, merge group, suppression, priority

`description` (rich VLM text) is intentionally NOT used as a DINO query.
Higher `priority` wins when a garbled span matches several categories.
"""

# tier: "major_asset" runs in the demo; "instrument" is registry-defined but off.
CATEGORIES = {
    "dental_chair": {
        "display": "Dental Chair",
        "tier": "major_asset",
        "dino_queries": ["dental chair"],
        "synonyms": ["dental chair", "dentist chair", "patient chair", "treatment chair",
                     "dental unit chair", "chair hospital bed", "dental chair hospital bed"],
        "color": (235, 99, 37),       # blue  (BGR)
        "min_confidence": 0.30,
        "merge_group": None,
        "context_suppress": [],
        "priority": 8,
    },
    "doctor": {                        # -> EquipmentRequirement key 'faculty'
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
        "tier": "major_asset",
        "dino_queries": ["hospital bed"],
        "synonyms": ["hospital bed", "examination bed", "patient bed", "medical bed"],
        "color": (212, 191, 6),       # cyan
        "min_confidence": 0.40,       # raised: was a frequent false positive on counters/chairs
        "merge_group": None,
        "context_suppress": ["dental_chair"],   # drop if it sits inside a dental_chair box
        "priority": 3,
    },
    "sterilisation": {                 # autoclave
        "display": "Autoclave / Sterilizer",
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
        "tier": "major_asset",
        "dino_queries": ["x ray machine"],
        "synonyms": ["x ray machine", "xray", "x ray", "ray machine", "radiology equipment",
                     "radiography equipment", "imaging equipment", "tubehead", "radiograph",
                     "opg", "rvg", "logy equipment x ray machine"],
        "color": (11, 158, 245),      # amber
        "min_confidence": 0.30,
        "merge_group": "radiology_unit",   # sub-parts collapse into one unit
        "context_suppress": [],
        "priority": 9,
    },
    "scrub": {                         # sink / wash basin
        "display": "Wash Basin / Sink",
        "tier": "major_asset",
        "dino_queries": ["sink"],
        "synonyms": ["sink", "wash basin", "sink wash basin", "hand wash station",
                     "water sink", "hospital bed sink"],
        "color": (246, 92, 139),      # violet
        "min_confidence": 0.38,       # raised: chair headrests were misread as sinks
        "merge_group": None,
        "context_suppress": ["dental_chair"],   # drop if inside a dental_chair box
        "priority": 4,
    },
    "dental_light": {
        "display": "Dental Light",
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
    "medical_equipment": {             # generic catch — stats only, low priority
        "display": "Medical Equipment",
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