"""
Normalize a raw Grounding DINO label span -> canonical category key, or REJECT.

DINO returns prompt spans that merge across separators and include sub-word
fragments ("##logy"). Strategy:
  1. clean: lowercase, strip "##", drop punctuation, collapse spaces.
  2. score each category by best fuzzy token_set_ratio over its synonyms+queries.
  3. pick the best category above FUZZ_CUTOFF; ties broken by category priority.
  4. nothing good enough -> None (off-list, rejected → allow-list enforcement).
"""
import re
from rapidfuzz import fuzz
from .categories import active

FUZZ_CUTOFF = 70   # token_set_ratio 0..100 (rejects near-misses like "office chair"=64)


def clean(label: str) -> str:
    label = label.lower().replace("##", " ")
    label = re.sub(r"[^a-z0-9 ]", " ", label)
    return re.sub(r"\s+", " ", label).strip()


def normalize(label: str, tier="major_asset"):
    """Return (category_key, match_score) or (None, best_score) if rejected."""
    text = clean(label)
    if not text:
        return None, 0.0
    best_key, best_score, best_prio = None, 0.0, -1
    for key, cat in active(tier).items():
        phrases = cat["synonyms"] + cat["dino_queries"]
        score = max(fuzz.token_set_ratio(text, p) for p in phrases)
        prio = cat.get("priority", 0)
        if score > best_score or (score == best_score and prio > best_prio):
            best_key, best_score, best_prio = key, score, prio
    if best_score >= FUZZ_CUTOFF:
        return best_key, best_score
    return None, best_score


if __name__ == "__main__":
    samples = [
        "##logy equipment x ray machine", "doctorrilizer dental light",
        "radiology equipment x machine medical", "dental chair hospital bed",
        "hospital bed sink", "dentist doctor", "sink wash basin",
        "chair hospital bed", "sterilizer", "ceiling fan", "office chair",
    ]
    for s in samples:
        k, sc = normalize(s)
        print(f"  {sc:5.1f}  {s:45s} -> {k}")