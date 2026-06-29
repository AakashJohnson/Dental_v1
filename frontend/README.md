# DCI portal — DCI Digital Approval & AI-Inspection Portal

**दंतसेतु** — the dental bridge. A standalone, frontend-only counterpart to the
Saatvika (Ayurveda/MARBISM) portal, built for the **Dental Council of India**
new-college approval workflow under the *Establishment of New Dental Colleges
Regulations, 2006* (and amendments).

The headline feature is **DantaDrishti** (दंतदृष्टि) — an **online, video-based AI
inspection** that detects dental chairs, X-ray units, autoclaves, hospital beds
and faculty live in the browser and scores them against DCI Annexure-II.

## Stack

- React 18 · Vite · React Router · Tailwind CSS · Framer Motion · lucide-react
- **TensorFlow.js + COCO-SSD** (loaded from CDN in `index.html`) for in-browser
  object detection — **no video ever leaves the device**.

## Run

Install and run the frontend from its own folder:

```bash
cd frontend
npm install
npm run dev         # dev server on http://localhost:5273
npm run build && npm run preview
```

## Pages

| Route          | Page                                                            |
| -------------- | --------------------------------------------------------------- |
| `/`            | Themed landing page (hero, AI-inspection feature, process, docs, personas, agents, state distribution, premier colleges, CTA) |
| `/colleges`    | Searchable directory with intake / chairs / beds / grade        |
| `/process`     | Four-phase approval journey + land & dental-chair requirement tables |
| `/documents`   | 39-document vault across 8 DCI-clause families                  |
| `/inspection`  | **DantaDrishti** live AI video inspection                       |
| `/regulations` | DCI 2006 regulations summary (Reg. 5–11A, bank guarantee)       |
| `/about`       | How the AI detection works                                      |

## DantaDrishti — how detection works

1. **Capture** — webcam stream via `getUserMedia` (or a scripted *Demo mode* when
   no camera/model is available).
2. **Detect** — COCO-SSD runs on each frame in-browser (`useObjectDetector.js`).
3. **Map** — detected COCO classes are mapped to DCI equipment categories
   (`chair → dental chair`, `bed → hospital bed`, `person → faculty`, `tv → X-ray
   display`, `sink → scrub station`, `bottle → sterilisation`, `refrigerator →
   pharmacy`) in `src/lib/data.js` (`EQUIPMENT_CHECKLIST`).
4. **Score & sign** — peak detected counts feed a presence-weighted compliance
   score (critical items ×2), a live checklist, a timestamped detection log,
   capturable evidence snapshots and a printable report.

> The demo maps generic COCO classes to dental equipment. A production build
> would swap in a model fine-tuned on dental instruments; the detection pipeline,
> checklist mapping and scoring stay identical.

## Theme — "DentaChromatic"

Clinic teal `#0E8F9E` · Azure `#1E6FD9` · Coral `#FB6F6F` · Gold `#F5B83D` ·
Navy `#0B2233` on a mint/enamel background. Tokens in `tailwind.config.js`.
