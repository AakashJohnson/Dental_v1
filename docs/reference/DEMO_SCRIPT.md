# DEMO_SCRIPT — DantaDrishti (Monday, ~6 min)

Spoken walkthrough for the client. Assumes the stack is up (`RUN_DEMO.md`) and you're logged in as the inspector.

## 0. One-line pitch (15s)
> "DantaDrishti analyzes a dental-clinic walkthrough video, automatically detects the installed equipment, scores it against DCI Annexure-II compliance, and produces an annotated video plus a downloadable report — no manual inspection."

## 1. Upload (45s)
- Open **Dashboard → Video Analysis**.
- Drag in `dental_clinic_6.mp4` (or `test_input_15.mp4`).
- Point out: file validation + upload progress bar.
- Click **Upload & analyze**.
> "We're uploading a real clinic walkthrough. The video goes to our detection service."

## 2. Processing (30s — while it runs)
- Show the live status (queued → processing) + Analysis ID.
> "Behind the scenes we sample one frame per second and run an open-vocabulary AI model — Grounding DINO — that detects clinic objects from plain-language prompts. A Prompt Engine cleans the labels into Annexure-II categories. On our GPU a 40-second clip takes well under a minute."

## 3. Results — the money shot (2 min)
When it lands on the Results screen:
- **Compliance Score** ring (e.g. 44%) + verdict.
  > "Presence-based compliance — it checks whether the clinic has the required assets."
- **Detected Equipment** cards: Dental Chair ×4, Faculty/Doctor ×2, Radiology, Sterilisation, Wash Basin.
  > "Each detected asset is counted across the whole walkthrough."
- **Annotated Video** — play it.
  > "Every detected object gets a colored box and a label — dental chairs in blue, doctors in green, radiology in amber. This is the auditable evidence."

## 4. Report (30s)
- Click **Download Report**.
- Open the PDF: header, analysis summary, detected equipment, evidence links.
> "A one-click compliance report — analysis ID, score, the equipment inventory, and links to the original and annotated video."

## 5. Close (30s)
> "Open-source and self-hosted — no per-call API cost, no data leaving the premises. The same pipeline works on an uploaded video today and extends to live mobile capture next."

## Honest framing (if asked about accuracy)
- "It's a zero-shot open-vocabulary model, not fine-tuned on dental equipment yet — so it's strong on prominent assets (chairs, staff, radiology, sterilisation) and we report **presence**, not exact counts."
- Known limitation: hospital beds can be confused with chairs; fine instruments aren't in demo scope. A fine-tuned model is the post-demo upgrade path.

## If something breaks
→ See `RECOVERY_PLAN.md`. Fastest save: switch detection to **mock mode** and continue the UI story with a pre-rendered annotated clip.