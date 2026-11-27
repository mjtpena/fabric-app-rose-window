import { describe, expect, it } from 'vitest';

import type { Control, Evidence, Remediation } from '../model';
import {
  addDaysIso,
  checkRetestCap,
  computeForwardView,
  freshnessScore,
  hypergeometricPassProb,
  jeffreysUpperBound,
  scoreControl,
  simulateCleanTest,
} from './readiness';

const baseControl: Control = {
  id: 'c-1',
  code: 'ACC-01',
  title: 'Quarterly privileged access review',
  domain: 'access',
  frequency: 'monthly',
  populationSize: 200,
  weight: 2,
  createdBy: 'demo-admin',
};

describe('Rose Window readiness rules', () => {
  it('AC1: hypergeometric P(pass) for N=100, D=5, n=10 is 0.584', () => {
    const p = hypergeometricPassProb(100, 5, 10);
    expect(p).toBeCloseTo(0.584, 3);
  });

  it('hypergeometric edge cases: D=0 gives 1, D > N-n gives 0, n=0 gives 1', () => {
    expect(hypergeometricPassProb(100, 0, 10)).toBe(1);
    expect(hypergeometricPassProb(10, 5, 6)).toBe(0);
    expect(hypergeometricPassProb(100, 5, 0)).toBe(1);
  });

  it('Rule 1: freshness is 1 within 1.25*interval and decays exponentially after', () => {
    expect(freshnessScore(38, 'monthly')).toEqual({ fresh: 1, stale: false });
    const stale = freshnessScore(69.75, 'monthly'); // 1.25*31 + 31 = 69.75 -> exp(-1)
    expect(stale.stale).toBe(true);
    expect(stale.fresh).toBeCloseTo(Math.exp(-1), 4);
    expect(freshnessScore(null, 'monthly')).toEqual({ fresh: 0, stale: true });
  });

  it('Rule 2: Jeffreys 80th percentile decreases as clean sample size grows', () => {
    const small = jeffreysUpperBound(0, 5);
    const large = jeffreysUpperBound(0, 50);
    expect(small).toBeGreaterThan(large);
    expect(large).toBeLessThan(0.05);
  });

  it('AC4: population of 8 uses the cycle rule, not hypergeometric', () => {
    const smallCtrl: Control = { ...baseControl, id: 'c-small', populationSize: 8, frequency: 'quarterly' };
    const cleanEv: Evidence[] = [
      { id: 'e-1', controlId: 'c-small', collectedOn: '2026-11-10', sampleSize: 8, exceptions: 0, note: null, createdBy: 'u' },
    ];
    const cleanScore = scoreControl(smallCtrl, cleanEv, [], '2026-11-26');
    expect(cleanScore.usedCycleRule).toBe(true);
    expect(cleanScore.pPass).toBe(1);

    const failEv: Evidence[] = [
      { id: 'e-2', controlId: 'c-small', collectedOn: '2026-11-10', sampleSize: 8, exceptions: 1, note: null, createdBy: 'u' },
    ];
    const failScore = scoreControl(smallCtrl, failEv, [], '2026-11-26');
    expect(failScore.usedCycleRule).toBe(true);
    expect(failScore.pPass).toBe(0);
  });

  it('AC2: control with failed test is capped at 0.6 until a clean retest >= failed sample size is logged', () => {
    const evFailed: Evidence[] = [
      { id: 'e-1', controlId: 'c-1', collectedOn: '2026-11-01', sampleSize: 25, exceptions: 1, note: '1 missing approval', createdBy: 'u' },
    ];
    const capped = scoreControl(baseControl, evFailed, [], '2026-11-10');
    expect(capped.retestCapped).toBe(true);
    expect(capped.readiness).toBeLessThanOrEqual(0.6);

    // Smaller clean retest (10 < 25) does NOT lift the cap
    const evSmallRetest: Evidence[] = [
      ...evFailed,
      { id: 'e-2', controlId: 'c-1', collectedOn: '2026-11-05', sampleSize: 10, exceptions: 0, note: 'partial', createdBy: 'u' },
    ];
    expect(checkRetestCap(evSmallRetest, '2026-11-10').capped).toBe(true);

    // Full clean retest (25 >= 25) lifts the cap
    const evFullRetest: Evidence[] = [
      ...evFailed,
      { id: 'e-3', controlId: 'c-1', collectedOn: '2026-11-08', sampleSize: 25, exceptions: 0, note: 'clean retest', createdBy: 'u' },
    ];
    const lifted = scoreControl(baseControl, evFullRetest, [], '2026-11-10');
    expect(lifted.retestCapped).toBe(false);
    expect(lifted.readiness).toBeGreaterThan(0.6);
  });

  it('Rule 3: overdue remediations reduce readiness by 10% each', () => {
    const ev: Evidence[] = [
      { id: 'e-1', controlId: 'c-1', collectedOn: '2026-11-20', sampleSize: 40, exceptions: 0, note: null, createdBy: 'u' },
    ];
    const rem: Remediation[] = [
      { id: 'r-1', controlId: 'c-1', title: 'Fix script', dueOn: '2026-11-01', status: 'open', createdBy: 'u' },
      { id: 'r-2', controlId: 'c-1', title: 'Closed item', dueOn: '2026-11-01', status: 'done', createdBy: 'u' },
    ];
    const withoutRem = scoreControl(baseControl, ev, [], '2026-11-26');
    const withRem = scoreControl(baseControl, ev, rem, '2026-11-26');
    expect(withRem.overdueRemediations).toBe(1);
    expect(withRem.remediationFactor).toBeCloseTo(0.9, 5);
    expect(withRem.readiness).toBeCloseTo(withoutRem.readiness * 0.9, 5);
  });

  it('AC3: forward view at fieldwork date shows lower freshness for controls that go stale', () => {
    const today = '2026-11-26';
    const fieldwork = addDaysIso(today, 24);
    const weeklyCtrl: Control = { ...baseControl, id: 'c-w', frequency: 'weekly' };
    const ev: Evidence[] = [
      { id: 'e-1', controlId: 'c-w', collectedOn: '2026-11-24', sampleSize: 20, exceptions: 0, note: null, createdBy: 'u' },
    ];
    const fw = computeForwardView([weeklyCtrl], ev, [], today, fieldwork);
    expect(fw.today.controls[0].freshness).toBe(1);
    expect(fw.atFieldwork.controls[0].freshness).toBeLessThan(1);
    expect(fw.needsEvidence.length).toBe(1);
  });

  it('What-if clean test improves readiness for a stale or capped control', () => {
    const ev: Evidence[] = [
      { id: 'e-1', controlId: 'c-1', collectedOn: '2026-09-01', sampleSize: 20, exceptions: 0, note: null, createdBy: 'u' },
    ];
    const sim = simulateCleanTest(baseControl, ev, [], '2026-11-26', 25);
    expect(sim.after.freshness).toBe(1);
    expect(sim.delta).toBeGreaterThan(0);
  });
});
