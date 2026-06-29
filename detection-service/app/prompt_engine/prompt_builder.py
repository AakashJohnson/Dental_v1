"""Build the short, constrained Grounding DINO prompt from active categories."""
from .categories import active


def build_prompt(tier="major_asset", categories=None):
    """
    categories: optional list of category keys to restrict the search
    (e.g. a compliance re-inspection that checks only radiology).
    """
    seen, terms = set(), []
    for key, cat in active(tier).items():
        if categories and key not in categories:
            continue
        for q in cat["dino_queries"]:
            if q not in seen:
                seen.add(q)
                terms.append(q)
    return " . ".join(terms) + " ."


if __name__ == "__main__":
    print(build_prompt())