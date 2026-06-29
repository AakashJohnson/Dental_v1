"""Mock DantaDrishti detection points (C4 · POC).

The ONLY mocked layer. These deterministic stubs stand in for the real
computer-vision / biometric / video analysis described in spec doc 06 §4. They
live at the detection-service boundary so a real engine (YOLO + face-match +
people-counting) can replace them without changing callers.

Mirrors backend/src/services/mock-detection.service.js. Every return value
carries ``mock: True`` so it can never be mistaken for a real detection.
"""
import hashlib

CONFIDENCE_THRESHOLD = 0.6  # below τ → route to human (FR-AI-11)


def _seeded(seed: str) -> float:
    h = hashlib.sha256(seed.encode()).digest()
    return int.from_bytes(h[:4], "big") / 0xFFFFFFFF


def mock_detect(college_id: str, scenario: str = "clean", intake: int = 100) -> dict:
    """Deterministic mocked evidence set for one inspection.

    scenario: 'clean' (passes) | 'deficient' (drives the WF7 deficiency loop).
    """
    deficient = scenario == "deficient"
    def r(salt: str) -> float:
        return _seeded(f"{college_id}:{scenario}:{salt}")

    req_chairs = 200 if intake >= 100 else 100
    req_beds = 100
    req_patients = 150 if intake >= 100 else 100

    chairs = round(req_chairs * (0.45 + r("chairs") * 0.2)) if deficient else req_chairs + round(r("chairs") * 6)
    beds = round(req_beds * (0.5 + r("beds") * 0.2)) if deficient else req_beds + round(r("beds") * 10)
    registered = round(req_patients * 0.7) if deficient else req_patients + round(r("opd") * 30)
    department_seen = round(registered * 0.6) if deficient else round(registered * 0.97)
    area_conf = 0.55  # judgemental → below τ

    return {
        "mock": True,
        "simulated": True,
        "scenario": scenario,
        "counts": {"dental_chair": chairs, "hospital_bed": beds, "opd_census": registered},
        "findings": {
            "opd_census": {"required": req_patients, "registered": registered,
                            "department_seen": department_seen,
                            "mismatch_flag": registered - department_seen > registered * 0.15,
                            "mock": True, "confidence": 0.82},
            "area_estimation": {"required_sqft": 6400,
                                 "estimated_sqft": 3200 if deficient else 6600,
                                 "needs_human_review": area_conf < CONFIDENCE_THRESHOLD,
                                 "mock": True, "confidence": area_conf},
            "infra": {"cctv": (not deficient) or r("cctv") > 0.6,
                       "stp_incinerator": (not deficient) or r("stp") > 0.6,
                       "fire_safety": (not deficient) or r("fire") > 0.6,
                       "mock": True, "confidence": 0.9},
        },
    }
