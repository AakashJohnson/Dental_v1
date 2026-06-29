// Server-side compliance scoring — enforces statutory minimum counts,
// not mere presence. Mirrors documentation section 7.
//
// satisfied      = detectedCount >= requirement.min
// critical weight = 2, normal weight = 1
// score          = weightedGot / weightedTotal * 100
// verdict:
//   score >= 80 AND no critical missing  => Recommended
//   score >= 50                          => Conditional
//   else                                 => Deficient

// `minOverrides` (A3 · B2): intake-scaled minimums from the NormSet resolver,
// keyed by requirement key. When provided they replace the flat req.min so a
// 100-seat case needs 200 chairs, not the flat establishment minimum of 10.
export function calculateInspectionScore(requirements, counts = {}, minOverrides = {}) {
  let total = 0;
  let got = 0;
  let criticalMissing = false;

  const checklistResult = requirements.map((req) => {
    const detected = Number(counts[req.key] || 0);
    const requiredMin = minOverrides[req.key] != null ? Number(minOverrides[req.key]) : (req.min || 0);
    const satisfied = detected >= requiredMin;
    const weight = req.critical ? 2 : 1;
    total += weight;
    if (satisfied) got += weight;
    if (req.critical && !satisfied) criticalMissing = true;

    return {
      requirementKey: req.key,
      requiredMin,
      detectedCount: detected,
      satisfied,
      critical: !!req.critical,
    };
  });

  const score = total > 0 ? Math.round((got / total) * 100) : 0;
  let verdict = 'Deficient';
  if (score >= 80 && !criticalMissing) verdict = 'Recommended';
  else if (score >= 50) verdict = 'Conditional';

  return { score, verdict, weightedGot: got, weightedTotal: total, checklistResult, criticalMissing };
}

export default calculateInspectionScore;
