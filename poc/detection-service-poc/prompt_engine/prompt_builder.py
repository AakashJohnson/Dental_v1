"""Build the short, constrained Grounding DINO prompt from active categories."""
from .categories import active


def build_prompt(tier="major_asset"):
    seen, terms = set(), []
    for cat in active(tier).values():
        for q in cat["dino_queries"]:
            if q not in seen:
                seen.add(q)
                terms.append(q)
    return " . ".join(terms) + " ."


if __name__ == "__main__":
    print(build_prompt())