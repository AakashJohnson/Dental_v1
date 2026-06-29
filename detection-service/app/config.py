"""Configuration + DCI equipment master data for the detection service.

Mirrors EQUIPMENT_CHECKLIST / COCO_TO_REQUIREMENT in the React app and the
Node backend so detections map to the same DCI Annexure-II requirement keys.
"""
import os
from functools import lru_cache

try:
    from pydantic_settings import BaseSettings, SettingsConfigDict
except ImportError:  # pragma: no cover - fallback if pydantic-settings missing
    BaseSettings = object
    SettingsConfigDict = None


class Settings(BaseSettings if BaseSettings is not object else object):
    if SettingsConfigDict is not None:
        model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8000"))
    detect_backend: str = os.getenv("DETECT_BACKEND", "yolo")
    yolo_model: str = os.getenv("YOLO_MODEL", "yolo11n.pt")
    conf_threshold: float = float(os.getenv("CONF_THRESHOLD", "0.35"))
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5273")
    mongo_uri: str = os.getenv("MONGO_URI", "")
    mongo_db: str = os.getenv("MONGO_DB", "dci_portal")

    @property
    def cors_list(self):
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> "Settings":
    # Manual env load keeps this working even without pydantic-settings.
    return Settings()


# DCI Annexure-II equipment requirements (key, label, statutory minimum, weight).
EQUIPMENT_REQUIREMENTS = [
    {"key": "dental_chair", "label": "Dental Chair / Operating Unit", "clause": "Annexure II · Reg. 6(2)(i)", "min": 10, "critical": True,  "coco": ["chair"]},
    {"key": "hospital_bed", "label": "Hospital Bed (General Hospital)", "clause": "Annexure I · Reg. 6(2)(h)", "min": 100, "critical": True,  "coco": ["bed"]},
    {"key": "faculty",      "label": "Faculty / Clinical Staff present", "clause": "Annexure III",            "min": 1,  "critical": False, "coco": ["person"]},
    {"key": "radiology",    "label": "Radiology / X-ray Viewer & Display","clause": "Annexure II",            "min": 1,  "critical": False, "coco": ["tv", "laptop"]},
    {"key": "scrub",        "label": "Scrub / Wash Station",             "clause": "Annexure II",            "min": 1,  "critical": False, "coco": ["sink"]},
    {"key": "sterilisation","label": "Sterilisation Supplies / Autoclave","clause": "Annexure II",            "min": 1,  "critical": False, "coco": ["bottle", "cup", "vase"]},
    {"key": "pharmacy",     "label": "Pharmacy / Cold Storage",          "clause": "Annexure I",             "min": 1,  "critical": False, "coco": ["refrigerator"]},
]

# Fast lookup: COCO class name -> requirement key
COCO_TO_REQUIREMENT = {
    coco: req["key"] for req in EQUIPMENT_REQUIREMENTS for coco in req["coco"]
}

# All COCO classes we care about (used to filter YOLO output)
RELEVANT_COCO_CLASSES = set(COCO_TO_REQUIREMENT.keys())
