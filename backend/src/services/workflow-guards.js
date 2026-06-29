// ─────────────────────────────────────────────────────────────────────────────
// Pure stage-precondition guards (doc 03 §2.6 · §2.7). Kept side-effect-free so
// they are unit-testable and reused by the stage controllers. These encode the
// hard blockers the canonical transition graph cannot express on its own:
//   • AI + Observer → Assessor Review: EVERY AI finding must be dispositioned.
//   • Assessor Review → EC Review: BOTH assessors must have signed.
// ─────────────────────────────────────────────────────────────────────────────

// Findings still awaiting an observer disposition (accept / flag / override).
export function pendingFindings(findings = []) {
  return (findings || []).filter((f) => (f.status || 'PENDING_OBSERVER_REVIEW') === 'PENDING_OBSERVER_REVIEW');
}

// Observer may sign off only when there is at least one finding and none remain
// PENDING_OBSERVER_REVIEW (FR-AI-11 — the machine stage never auto-passes).
export function allFindingsDispositioned(findings = []) {
  const list = findings || [];
  return list.length > 0 && pendingFindings(list).length === 0;
}

// Two DISTINCT assessors must have signed the Joint Assessment Report before it
// can move to EC Review (doc 03 §2.7 dual e-signature).
export function distinctSigners(signoffs = []) {
  return new Set((signoffs || []).map((s) => String(s.assessorId))).size;
}

export function isDualSigned(signoffs = []) {
  return distinctSigners(signoffs) >= 2;
}
