# Deliverable 06 — Compliance Rule Engine & DantaDrishti AI Integration

This deliverable turns the inspection proforma and the regulations into an executable compliance system, and specifies how the **DantaDrishti AI video-inspection platform** feeds it. (DantaDrishti is named only in your prompt; its design here is built to map 1:1 onto the proforma — Assumption A3.)

---

## 1. Design Principle: the Proforma Is the Rule Table

Every line of the inspection proforma already has the shape of a rule:

```
<requirement>  Required: <X>   Available: <____>   Remarks: <____>
```

The engine generalises this to:

```
Rule = {
  id,
  section,                  // I…IX (permissions, hospital, land, infra, faculty, library, equipment, departments)
  requirement_text,
  required_value,           // from NormSet (versioned by course/intake/purpose)
  type,                     // numeric | count | boolean | validity_date | ratio | presence | cross_entity
  data_source,              // ai_detected | document_verified | human_entered | system_derived
  evaluator,                // comparison logic
  severity_weight,          // contributes to risk score
  gating                    // true = blocks progression if failed (e.g., affiliation expired)
}
```

A **NormSet** supplies `required_value` for a given (regulation version, course, intake, purpose). This is why the 50-seat and 100-seat proformas differ only in numbers: same rules, different NormSet (100 vs 200 chairs; 100 vs 150 patients/day; 5 vs 10 book volumes; 3200 vs 6400 sq ft lecture halls). Adding MDS/Para-Dental = adding NormSets, not new code.

---

## 2. Rule Types & Evaluators (with proforma examples)

| Type | Evaluator | Proforma example | Verdict logic |
|---|---|---|---|
| **numeric (area)** | available ≥ required | Lecture Halls required 3200/6400 sq ft | ≥ → Compliant; shortfall → Deficient (quantified) |
| **count** | available ≥ required | Dental chairs required 100/200; faculty per designation | shortfall = deficiency count (e.g., "Reader required 2/available 1 → 1 deficient") |
| **boolean (Yes/No)** | must equal required | CCTV in order? Fire & Safety? Completion Certificate? | mismatch → Deficient |
| **validity_date** | valid_upto ≥ session date | Essentiality Cert / Affiliation / MOU "valid upto" | expired/missing → Deficient + **gating** |
| **ratio (% of intake)** | available ≥ required % | Hostel 50% of intake; library seating 50% of strength | below % → Deficient |
| **presence** | item detected/listed | Department equipment list (e.g., Milling machine, Microtome) | absent → Deficient |
| **cross_entity** | uniqueness/consistency | Faculty not simultaneously at another college; census = registration | conflict → Integrity flag |

---

## 3. Automated Validations (deterministic, pre-inspection)

Run at **Scrutiny** and re-checked at gates — no AI needed:

| Validation | Rule | Action on fail |
|---|---|---|
| Eligibility category | Institution type ∈ {State/UT, University, autonomous, society, trust} | Reject (ineligible) |
| Land | ≥ 5 acres, contiguous, ownership/lease ≥30 yrs | Deficiency / reject |
| Attachment | 100-bed own hospital OR medical college ≤10 km (≤30 km if own 100-bed) | Deficiency |
| One-college rule | Medical college not already attached to another dental college | Block |
| Gating documents | Essentiality, Affiliation, MOU, Bank Guarantee, Fire/AERB valid for session | **Block progression** |
| Fee | Correct amount paid or exemption (govt college) | Block submission |
| Window | Within statutory application dates per workflow/course | Block submission |
| Completeness | All mandatory annexures present | Return-incomplete |

---

## 4. DantaDrishti AI Inspection Logic

### 4.1 When AI inspection is triggered
On entering **AI Inspection** state (after Inspection Scheduled), once the assessment team is on-site and a capture session is opened for the case. One physical visit is fully instrumented (Assumption A8); AI runs section-by-section against the applicable proforma.

### 4.2 Evidence collected (per proforma section)
| Section | Evidence captured | AI task |
|---|---|---|
| Land & building | Geo-tagged exterior/interior video; floor walk-through | Confirm location; estimate constructed area; detect floors under construction (minutes: "Third/Fourth floor under construction") |
| Hospital | Ward walk-through; bed capture; OPD | Count beds by ward vs required (30/30/9/15/6/ICU 4/CCU 6); detect ICU/critical-care presence (minutes: "not available") |
| Clinical material | OPD registration desk + departments at open & close, timestamped | People-count new patients/day vs norm; **flag registration-vs-department census mismatch** (minutes observation) |
| Dental clinics/depts | Video of each department's clinic | **Count functional dental chairs** vs required; detect specified attachments |
| Labs | Pre-clinical/medical-subject labs | Area estimate; presence of lab fixtures/equipment |
| Library | Walk-through; shelves; journals | Seating count (≥50% strength); detect book titles/volumes & journals (minutes: "multiple copies not available", "only e-journals") |
| Equipment | Department equipment close-ups | Presence detection vs equipment list (minutes lists exact missing items, e.g., Soldering torch, Microtome, Milling machine) |
| Faculty | Biometric/face capture across **both** inspection days | Attendance match vs roster; **flag absentees** (minutes: "absent on both days") |
| Distances | GPS of dental college, medical college, hospital, satellite centres | Route distance vs ≤10/30/50 km rules (replaces taxi-meter) |
| Mandatory infra | CCTV room, biometric device, STP/incinerator, fire equipment | Presence/operational detection |

### 4.3 Evidence integrity (mandatory on every item)
- **Geo-tagging:** each clip carries GPS; out-of-campus or implausible geo → quarantine.
- **Timestamp:** capture time recorded; both-days faculty rule and OPD open/close depend on it; back-dating impossible.
- **Hash seal & chain-of-custody:** device, capturer, verifier, hash stored (EvidenceCustody) — tamper-evident.

### 4.4 AI validation → verdict
For each rule with `data_source = ai_detected`:
```
detected_value, confidence  ← model
if confidence < τ            → verdict = NEEDS_HUMAN_REVIEW (exception)
else                         → verdict = compare(detected_value, required_value)
```
Confidence threshold τ is configurable per rule type (counting chairs is high-confidence; area estimation lower → more human review).

### 4.5 Compliance scoring
- Each section → section score = compliant-weight / total-weight.
- Overall **Compliance Score** = weighted roll-up across sections.
- Output: per-rule verdict + section scores + overall score, each finding linked to its evidence clip and rule id.

### 4.6 Observer verification & human override
- **AI + Observer state:** Observer steps through each AI finding → accept or flag; **all exceptions must be dispositioned** (no silent pass/fail).
- **Assessor Review state:** Assessor may **override** any finding with a **mandatory reason**; original AI value + override + reason are both retained in audit.
- Legal posture (subject to Q2): for objectively countable items (chairs, beds, attendance) AI may be **binding unless overridden**; for judgemental items (area adequacy, quality) AI is **advisory** and human determination governs.

### 4.7 Where AI decisions affect workflow progression
- AI findings populate `ComplianceResult` → drive the **deficiency list** that the EC sees → drive the **EC decision** → drive **Government Decision**.
- **Exceptions block** the AI+Observer → Assessor Review transition until resolved.
- **Integrity failures** quarantine evidence and can force **re-capture** (loop within AI Inspection).
- AI never issues a statutory document; it informs the humans who do.

---

## 5. Risk Scoring Methodology

Each deficiency carries a **severity class** and weight; the case **risk score** aggregates them and maps to a recommended EC outcome band. Severity is inferred from the minutes' behaviour (ratified via Q3).

| Severity | Definition (from observed cases) | Examples (minutes) | Weight |
|---|---|---|---|
| **Minor** | Documentation/marginal shortfall, curable by undertaking | "valid upto not mentioned", 1 non-teaching post short | low |
| **Major** | Material shortfall in staff/equipment/space requiring rectification | reader/lecturer short; multiple equipment missing; lecture-hall area half | medium |
| **Gross** | Core viability failure (clinical material, hospital, ICU, distance, large infra gap) | ICU/critical-care absent; medical college >10 km; "inadequate dental chairs, two lecture halls, no mobile dental van" | high |
| **Integrity** | Misrepresentation / fraud indicators | census mismatch; patient says dental but recorded as medical admission; faculty absent both days; shared hostel mis-declared | high + flag |

```
risk_score = Σ(severity_weight × deficiency_count)  + integrity_penalty
band:
   0                      → "no deficiency" (clean approve)
   only Minor             → "approve on undertaking"
   Major present, curable  → "ask compliance" / "not grant till rectified"
   Gross present          → "partial / restrain" or "refuse"
   Integrity present      → escalate; for recognised colleges → stoppage/withdrawal (§16A)
```

---

## 6. Approval Recommendation Logic (engine → EC suggestion)

The engine **suggests** an outcome from the standard vocabulary; the EC decides (FR-CRE-6, FR-REV-3).

| Engine condition | Suggested EC outcome (vocabulary) | Mapped action (Del. 03 §7) |
|---|---|---|
| risk_score = 0 | "No deficiency — may be recognised / permitted" | Recommend approve |
| only Minor deficiencies | "May be considered on undertaking from Principal" | Approve conditional + undertaking |
| Major, curable, first pass | "Compliance may be asked from applicant" | Deficiency Letter → WF7 |
| Major persisting after compliance | "May not be granted till deficiencies rectified" | Hold + re-verify |
| Gross in a *new/increase* case | "May not be considered" or "restrained to lower seats" | Refuse / partial |
| Gross/Integrity in a *recognised* (periodic/recognition) case | "Stoppage of admissions / withdrawal of recognition" | Adverse (§16A) + hearing (Q5) |

---

## 7. Exception Management

| Exception | Detection | Handling |
|---|---|---|
| Low-confidence AI detection | confidence < τ | Route to human determination; never auto-decide |
| Evidence integrity failure | geo/time/hash anomaly | Quarantine; require re-capture; audit |
| Faculty absent on inspection day(s) | attendance match fail | Deficiency flag (minutes precedent) |
| Census/registration mismatch | cross-count inconsistency | Integrity flag to EC |
| Equipment "common with medical college" | detected absent in dental but claimed shared | Flag for EC judgement (minutes: IHC/Hematology shared) |
| Non-English document w/o translation | DMS check | Block; request certified translation |
| Gating document expired mid-process | validity_date rule | Block progression; notify |
| SLA/statutory-date breach | timer | Escalate per Del. 04 §5 |
| Disputed override | Assessor vs Observer | Escalate to 2nd Observer / Case Officer |

---

## 8. Automation Opportunities (prioritised)

| # | Opportunity | Mechanism | Benefit |
|---|---|---|---|
| 1 | **Digitise proforma → rule table** | NormSet + rule engine | Eliminates hand-filled forms; instant deficiency calc |
| 2 | **Auto dental-chair & bed counting** | Vision count vs NormSet | Removes manual counting error/dispute |
| 3 | **Geo-distance verification** | GPS/route vs km rules | Ends "taxi-meter" subjectivity; catches >10 km cases |
| 4 | **Faculty attendance & ghost-faculty detection** | Face/biometric + national Faculty master cross-college | Catches absentees and same-person-two-colleges |
| 5 | **OPD census + mismatch detection** | People-counting + registration cross-check | Detects inflated/contradictory patient claims |
| 6 | **Pre-computed EC packet** | Engine deficiency list + risk score + evidence links | EC reviews faster, more consistently |
| 7 | **Deadline/SLA automation** | Timers from statutory schedule | No missed statutory dates |
| 8 | **Compliance-delta on re-verification** | Re-run engine; resolved-vs-outstanding | Mirrors minutes strikethrough; speeds WF7 |
| 9 | **Document auto-generation + e-sign** | Templates + signature service | Consistent, instant statutory letters |
| 10 | **Gating-document expiry monitoring** | Validity tracking + alerts | Prevents progression on expired Essentiality/Affiliation/guarantee |
| 11 | **Equipment-presence checklisting** | Vision presence vs equipment list | Auto-detects missing instruments per department |
| 12 | **Fraud/integrity analytics** | Cross-case pattern detection | Portfolio-level risk surveillance |

---

## 9. Worked Example (from the minutes, end-to-end)

*LNCT Dental College (Establishment, 100 BDS seats):*
1. **Scrutiny** passes (eligible, fee paid, in window); affiliation/essentiality "valid upto" **flagged as not mentioned** → gating warning.
2. **AI Inspection** captures building → detects **3rd & 4th floors under construction**; counts non-teaching staff (Assistants 12/13, DSA 18/20, Electrician 2/3, Attenders 23/25, Dept Secretaries 7/8, Lab Techs 4/5); measures lecture halls → **3200 vs 6400 sq ft**; detects hostel shared.
3. **Compliance Engine** produces deficiency list: 1 Assistant, 2 DSA, 1 Electrician, 2 Attenders, 1 Secretary, 1 Lab Tech short; lecture-hall area shortfall; construction incomplete; hostel-shared; validity dates missing.
4. **Risk score** = Major (curable) → engine suggests **"Compliance may be asked from applicant."**
5. **EC** confirms → issues **Deficiency Letter**; case → **Workflow 7**.
6. Applicant submits compliance → **re-verification** recomputes delta → cleared items struck; remaining items drive next EC decision → Government → LOI (+₹200L guarantee for 100 seats) → LOP.

This is exactly the path the real EC minutes followed — now automated, evidenced, and auditable.

---

*End of Deliverable 06 — and of the document set. See `00_Master_Index_and_Executive_Summary.md` for assumptions (A#) and clarification questions (Q#) to confirm before build.*
