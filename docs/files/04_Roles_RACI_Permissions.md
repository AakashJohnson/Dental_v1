# Deliverable 04 — Roles, RACI & Permission Matrices

Roles are reconciled from your 12-role list against the actors actually named in the documents. Source-document actors: **Principal/Dean** (signs proforma & undertakings), **Inspector → Assessor** (joint assessment), **Observer**, **Expert Committee member**, **Government official**. Platform roles **Consultant, Case Officer, Scrutiny Officer, Compliance Officer, Super Admin, System Administrator** are defined per your list + best practice (Assumption A2).

---

## 1. Role Definitions

For each: **Responsibilities · Permissions · Allowed · Restricted · Stage ownership · Approval authority · Escalation.**

### 1.1 Applicant (Institution — Principal/Dean as authorised signatory)
- **Responsibilities:** Submit accurate Form 1/2/3 + annexures; sign proforma data & undertakings; respond to deficiencies; furnish bank guarantee.
- **Permissions:** Create/edit own Draft; upload documents; view own case status & letters; submit compliance; e-sign undertakings/acceptances.
- **Allowed:** Withdraw own Draft; pay fees; nominate Consultant.
- **Restricted:** Cannot view other institutions; cannot alter submitted snapshot; cannot see assessor identities pre-visit (COI) or internal scores until released.
- **Stage ownership:** Draft; compliance submission; LOI acceptance.
- **Approval authority:** Signs institutional declarations/undertakings only.
- **Escalation:** To Case Officer for process queries; grievance/hearing (Q5) for adverse decisions.

### 1.2 Consultant (delegated agent) (A2)
- **Responsibilities:** Prepare/submit applications for delegating institutions.
- **Permissions:** Same as Applicant but scoped to institutions that delegated, with explicit, revocable mandate; actions attributed to the consultant + institution.
- **Restricted:** Cannot sign statutory undertakings unless expressly authorised; no cross-institution data beyond mandate.
- **Stage ownership:** Draft (on behalf).
- **Escalation:** To the institution / Case Officer.

### 1.3 Case Officer (NDC/DARB Secretariat)
- **Responsibilities:** Own case lifecycle administration; intake routing; assessor/observer assignment & scheduling; SLA monitoring.
- **Permissions:** View all cases; assign teams; set schedules; return-incomplete; manage clarifications.
- **Allowed:** Re-assign on COI/availability; reschedule; escalate breaches.
- **Restricted:** Cannot make compliance verdicts or EC decisions; cannot edit captured evidence.
- **Stage ownership:** Submitted (intake), Inspection Scheduled.
- **Approval authority:** Approves team & schedule.
- **Escalation:** To Compliance Officer / Super Admin.

### 1.4 Scrutiny Officer
- **Responsibilities:** Technical scrutiny (eligibility, completeness, gating docs, fee, window).
- **Permissions:** View case package; run/record scrutiny checklist; raise clarifications; pass/return/reject (eligibility).
- **Restricted:** No inspection or decision authority; cannot alter applicant documents.
- **Stage ownership:** Under Scrutiny.
- **Approval authority:** Scrutiny sign-off.
- **Escalation:** Disputed eligibility → Case Officer.

### 1.5 Inspection Officer / Assessor (formerly Inspector)
- **Responsibilities:** Conduct on-site joint assessment; operate DantaDrishti capture; review/override AI findings with reason; author strengths/shortcomings; co-sign Joint Assessment Report within 24h.
- **Permissions:** Access assigned case + applicable proforma; capture evidence; enter/override findings; e-sign report.
- **Allowed:** Override AI (mandatory reason); add observations.
- **Restricted:** Only assigned cases; cannot assess where COI; cannot self-assign; cannot edit after dual-sign lock; cannot make EC/government decisions.
- **Stage ownership:** AI Inspection, Assessor Review (joint).
- **Approval authority:** Dual assessor e-signature on report.
- **Escalation:** Disputes → Observer/Case Officer; integrity issues → Compliance Officer.

### 1.6 Observer
- **Responsibilities:** Independent verification of AI findings on-site; disposition exceptions; co-attest the assessment ("AI + Observer").
- **Permissions:** View AI findings; accept/flag each; record observations; sign verification.
- **Restricted:** Cannot author/sign the assessment report as assessor; cannot capture in place of assessors; only assigned case.
- **Stage ownership:** AI + Observer.
- **Approval authority:** Verification sign-off.
- **Escalation:** Persistent disputes → second Observer / Case Officer.

### 1.7 Assessor Review function
*(Performed by the assigned Assessors jointly; not a separate person — see 1.5. Captured here because your prompt lists "Assessor" distinctly: in this platform the Assessor both inspects and authors the review, signing jointly.)*

### 1.8 Expert Committee (EC) member
- **Responsibilities:** Evaluate Joint Assessment Report; finalise deficiency list; decide via standard vocabulary; require undertakings; recommend to Government; sign minutes.
- **Permissions:** View report + computed deficiencies + risk + evidence; add/strike deficiencies; record decision + rationale; e-sign EC recommendation/minutes.
- **Allowed:** Ask-compliance; approve-on-undertaking; partial/refuse; recommend stoppage/withdrawal.
- **Restricted:** Cannot alter raw evidence or assessor signatures; cannot issue LOI/LOP (government power).
- **Stage ownership:** EC Review.
- **Approval authority:** Collective EC recommendation (≥2 members signing, per minutes).
- **Escalation:** To full Board/Government as configured.

### 1.9 Government Authority
- **Responsibilities:** Final statutory decision; issue LOI with conditions; issue LOP/Recognition on acceptance + guarantee; order refusal/stoppage/withdrawal.
- **Permissions:** View EC recommendation + dossier; record decision; trigger LOI/LOP generation; sign.
- **Restricted:** Bound to statutory dates; adverse actions require hearing hook (Q5); cannot alter assessment evidence.
- **Stage ownership:** Government Decision, LOI, LOP.
- **Approval authority:** Highest — issues permission/recognition/adverse orders.
- **Escalation:** N/A (apex) — except external government system integration (Q6).

### 1.10 Super Admin
- **Responsibilities:** Platform governance — roles/permissions, norm versions, decision rules, SLA dates, templates, fee schedule.
- **Permissions:** Full configuration; user/role management; master-data versioning; audit access.
- **Restricted:** Should not act inside case decisions (segregation of duties); configuration changes are themselves audited & versioned.
- **Stage ownership:** None (cross-cutting config).
- **Approval authority:** Configuration approvals only.
- **Escalation:** N/A.

### 1.11 System Administrator
- **Responsibilities:** Environment, integrations, security, backups, monitoring.
- **Permissions:** Infrastructure & integration config; no business-data editing.
- **Restricted:** No access to case decisions or evidence content beyond operational necessity (and audited).
- **Stage ownership:** None.
- **Escalation:** N/A.

### 1.12 Compliance Officer
- **Responsibilities:** Own the deficiency backlog and **Workflow 7**; validate compliance submissions; trigger re-verification; monitor integrity flags & audit; ensure statutory-deadline adherence.
- **Permissions:** View all cases & deficiencies; validate compliance; trigger re-verification; run compliance/fraud reports.
- **Restricted:** Cannot make EC/government decisions; cannot edit evidence.
- **Stage ownership:** Deficiency (Workflow 7) administration.
- **Approval authority:** Accept/return compliance submissions.
- **Escalation:** To EC/Government for adverse escalation.

---

## 2. Role–Permission Matrix

Legend: **C** create · **R** read · **U** update · **A** approve/sign · **X** execute action · — none. (Scope: own = own institution.)

| Capability | Applicant | Consultant | Case Off. | Scrutiny | Assessor | Observer | EC | Govt | Compliance | Super Admin | Sys Admin |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Create/edit application | C/U (own) | C/U (deleg.) | — | — | — | — | — | — | — | — | — |
| Submit application | X (own) | X (deleg.) | — | — | — | — | — | — | — | — | — |
| Return-incomplete | — | — | X | — | — | — | — | — | — | — | — |
| Technical scrutiny | — | — | R | C/U/A | — | — | — | — | R | — | — |
| Assign assessors/observer | — | — | X/A | — | — | — | — | — | R | config | — |
| Capture inspection evidence | — | — | — | — | C/X | R | — | — | R | — | — |
| Verify AI findings | — | — | — | — | R | A | R | — | R | — | — |
| Override AI finding | — | — | — | — | U/A | — | — | — | R | — | — |
| Sign Joint Assessment Report | — | — | — | — | A (×2) | — | R | — | R | — | — |
| Compute compliance/risk (engine) | — | — | R | R | R | R | R | R | R | config | — |
| Decide (EC vocabulary) | — | — | — | — | — | — | A | R | R | — | — |
| Issue Deficiency Letter | — | — | — | — | — | — | X | — | X | — | — |
| Submit compliance | C/X (own) | C/X | — | — | — | — | — | — | R | — | — |
| Validate compliance / re-verify | — | — | — | — | — | — | R | — | A/X | — | — |
| Issue LOI / LOP / Recognition | — | — | — | — | — | — | — | A/X | — | — | — |
| Accept LOI + upload guarantee | A/X (own) | X | — | — | — | — | — | R | R | — | — |
| Manage norms/rules/SLA/templates | — | — | — | — | — | — | — | — | — | C/U/A | — |
| Manage users/roles | — | — | — | — | — | — | — | — | — | C/U/A | — |
| Manage integrations/infra | — | — | — | — | — | — | — | — | — | — | C/U/A |
| View audit trail | own | deleg. | R | R | R (own cases) | R (own) | R | R | R (all) | R (all) | R (system) |

---

## 3. RACI — by Workflow Activity

R = Responsible · A = Accountable · C = Consulted · I = Informed.

| Activity | Applicant/Consult. | Case Off. | Scrutiny | Assessor | Observer | EC | Govt | Compliance | Super Admin |
|---|---|---|---|---|---|---|---|---|---|
| Prepare & submit application | R/A | I | — | — | — | — | — | — | — |
| Intake & forward | C | A/R | — | — | — | — | I | — | — |
| Technical scrutiny | C | C | A/R | — | — | — | — | I | — |
| Assign team & schedule | I | A/R | — | C | C | — | — | I | C (config) |
| On-site AI capture | I | I | — | A/R | C | — | — | I | — |
| Verify AI findings | I | — | — | C | A/R | I | — | I | — |
| Author & sign assessment report | C | I | — | A/R | C | I | — | I | — |
| Compute deficiency + risk | I | I | I | C | C | C | I | C | A (rules) |
| EC decision | I | I | — | C | — | A/R | C | C | — |
| Issue deficiency / manage WF7 | R (compliance) | I | — | C (re-verify) | C | C | — | A/R | — |
| Government decision (LOI) | I | I | — | — | — | C | A/R | I | — |
| Accept LOI + bank guarantee | A/R | I | — | — | — | — | C | I | — |
| Issue LOP / Recognition | I | I | — | — | — | I | A/R | I | — |
| Adverse action (stoppage/withdrawal §16A) | I (+hearing) | I | — | C | — | A/R (recommend) | A/R (order) | C | — |
| Configure norms/templates/SLA | — | I | I | I | I | C | C | C | A/R |

---

## 4. Approval Hierarchy

```
Applicant declaration/undertaking
        │  (institutional sign)
        ▼
Scrutiny Officer  ── sign-off ──▶  Case Officer (assignment approval)
        ▼
Assessors (×2)  ── dual e-sign Joint Assessment Report
        ▼
Expert Committee  ── collective recommendation (≥2 members)
        ▼
Government Authority  ── LOI ──▶ (applicant accept + guarantee) ──▶ LOP / Recognition / Approval Order
                         └────────────────── adverse ─────────────▶ Refusal / Stoppage / Withdrawal (post-hearing)
```

**Segregation of duties:** the role that *captures* evidence (Assessor) is distinct from the role that *verifies* it (Observer); the role that *recommends* (EC) is distinct from the role that *decides* (Government); *configuration* (Super/System Admin) is excluded from case decisions.

## 5. Escalation Rules (summary)

| Trigger | Escalates to |
|---|---|
| SLA/statutory-date breach in any state | Case Officer → Compliance Officer → Super Admin |
| Assessor COI / unavailability | Case Officer (re-assign) |
| Disputed AI finding | Observer → Assessor → 2nd Observer |
| Evidence-integrity failure | Compliance Officer (quarantine + re-capture) |
| Disputed eligibility at scrutiny | Case Officer |
| Adverse decision dispute by applicant | Hearing / grievance process (Q5) |
| Configuration error in norms/rules | Super Admin (versioned rollback) |

---

*End of Deliverable 04. Continue to `05_Architecture_SiteMap_DataModel_Reporting.md`.*
