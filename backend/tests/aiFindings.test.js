import { describe, it, expect } from 'vitest';
import { normalizeFinding } from '../src/services/ai-findings.service.js';
import { assertTransition } from '../src/services/application-workflow.service.js';
import { STATUS } from '../src/constants/workflow.js';

const app = { _id: 'a1' };

describe('AI findings ingestion', () => {
  it('lands every finding PENDING_OBSERVER_REVIEW (machine stage never auto-passes)', () => {
    const f = normalizeFinding(app, { section: 'Clinics', item: 'Dental chairs', aiVerdict: 'Compliant', confidence: 0.9 }, 's1');
    expect(f.status).toBe('PENDING_OBSERVER_REVIEW');
    expect(f.applicationId).toBe('a1');
    expect(f.sessionId).toBe('s1');
  });

  it('flags low-confidence (<0.6) findings for human determination', () => {
    const f = normalizeFinding(app, { item: 'Faculty present', confidence: 0.42 });
    expect(f.lowConfidence).toBe(true);
    const ok = normalizeFinding(app, { item: 'Beds', confidence: 0.8 });
    expect(ok.lowConfidence).toBe(false);
  });

  it('quarantines integrity findings for recapture', () => {
    const f = normalizeFinding(app, { item: 'Ghost faculty', riskImpact: 'integrity' });
    expect(f.integrityFlag).toBe(true);
    expect(f.quarantined).toBe(true);
  });

  it('clamps an unknown riskImpact to a safe default', () => {
    const f = normalizeFinding(app, { item: 'X', riskImpact: 'catastrophic' });
    expect(f.riskImpact).toBe('minor');
    expect(f.quarantined).toBe(false);
  });
});

describe('AI Inspection → Observer mandatory chain', () => {
  it('AI Inspection may only advance to AI + Observer', () => {
    expect(() => assertTransition(STATUS.AI_INSPECTION, STATUS.AI_OBSERVER)).not.toThrow();
    expect(() => assertTransition(STATUS.AI_INSPECTION, STATUS.ASSESSOR_REVIEW)).toThrow();
    expect(() => assertTransition(STATUS.AI_INSPECTION, STATUS.EC_REVIEW)).toThrow();
  });
});
