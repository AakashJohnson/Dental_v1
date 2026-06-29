"""
Resolve normalized detections for one frame into clean Annexure-II objects.

Steps (in order):
  1. confidence filter   (per-category min_confidence)
  2. per-category NMS     (drop overlapping dupes, keep max score)
  3. merge_group collapse (e.g. radiology sub-parts -> one union box)
  4. context_suppress     (drop cat-A boxes contained in a cat-B box)
  5. doctor<->patient      (a 'doctor' largely inside a chair -> 'patient')

A detection = dict(key, score, box=[x1,y1,x2,y2]).
"""
from .categories import active


def _iou(a, b):
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
    inter = iw * ih
    ua = (a[2]-a[0])*(a[3]-a[1]) + (b[2]-b[0])*(b[3]-b[1]) - inter
    return inter / ua if ua else 0.0


def _containment(inner, outer):
    """fraction of `inner` area that lies inside `outer`."""
    ix1, iy1 = max(inner[0], outer[0]), max(inner[1], outer[1])
    ix2, iy2 = min(inner[2], outer[2]), min(inner[3], outer[3])
    iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
    inter = iw * ih
    area = (inner[2]-inner[0]) * (inner[3]-inner[1])
    return inter / area if area else 0.0


def resolve(dets, tier="major_asset", iou_thr=0.5, contain_thr=0.6):
    cats = active(tier)
    dets = [d for d in dets if d["key"] in cats]

    # 1. confidence filter
    dets = [d for d in dets if d["score"] >= cats[d["key"]]["min_confidence"]]

    # 2. per-category NMS
    kept = []
    for key in {d["key"] for d in dets}:
        group = sorted([d for d in dets if d["key"] == key], key=lambda d: -d["score"])
        out = []
        for d in group:
            if all(_iou(d["box"], k["box"]) < iou_thr for k in out):
                out.append(d)
        kept.extend(out)
    dets = kept

    # 3. merge_group collapse
    merged, by_group = [], {}
    for d in dets:
        g = cats[d["key"]].get("merge_group")
        if g:
            by_group.setdefault(g, []).append(d)
        else:
            merged.append(d)
    for members in by_group.values():
        xs1 = min(m["box"][0] for m in members); ys1 = min(m["box"][1] for m in members)
        xs2 = max(m["box"][2] for m in members); ys2 = max(m["box"][3] for m in members)
        best = max(members, key=lambda m: m["score"])
        merged.append({"key": best["key"], "score": best["score"], "box": [xs1, ys1, xs2, ys2]})
    dets = merged

    # 4. context_suppress (drop inner cat if contained in a suppressor cat box)
    survivors = []
    for d in dets:
        supp = cats[d["key"]].get("context_suppress", [])
        drop = False
        if supp:
            for o in dets:
                if o is d:
                    continue
                if o["key"] in supp and _containment(d["box"], o["box"]) >= contain_thr:
                    drop = True
                    break
        if not drop:
            survivors.append(d)
    dets = survivors

    # 5. doctor -> patient when a doctor box sits inside a chair box
    chairs = [d for d in dets if d["key"] == "dental_chair"]
    for d in dets:
        if d["key"] == "doctor":
            for c in chairs:
                if _containment(d["box"], c["box"]) >= contain_thr:
                    d["key"] = "patient"
                    break
    return dets