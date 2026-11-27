import type { Control, ControlDomain, ControlFrequency, Evidence, Remediation } from '../model';
import { DEFAULT_AUDITOR_SAMPLES, INTERVAL_DAYS, RULES } from './config';

export type AuditorSampleTable = Record<ControlFrequency, number>;

export interface ControlScore {
  control: Control;
  freshness: number;
  ageDays: number | null;
  stale: boolean;
  pPass: number;
  usedCycleRule: boolean;
  pooledSample: number;
  pooledExceptions: number;
  pUpper: number;
  impliedDefects: number;
  auditorSample: number;
  overdueRemediations: number;
  openRemediations: number;
  remediationFactor: number;
  retestCapped: boolean;
  retestRequiredSample: number | null;
  rawReadiness: number;
  readiness: number;
  latestEvidence: Evidence | null;
}

export interface ProgrammeScore {
  asOf: string;
  overall: number;
  weakest: ControlScore | null;
  controls: ControlScore[];
  byDomain: Record<ControlDomain, { readiness: number; count: number; staleCount: number }>;
  staleCount: number;
  retestCappedCount: number;
  overdueRemediationCount: number;
}

export interface EvidenceNeed {
  controlId: string;
  code: string;
  title: string;
  domain: ControlDomain;
  currentReadiness: number;
  fieldworkReadiness: number;
  needBy: string | null;
  daysUntilNeed: number | null;
}

export interface ForwardViewResult {
  today: ProgrammeScore;
  atFieldwork: ProgrammeScore;
  daysToFieldwork: number;
  needsEvidence: EvidenceNeed[];
}

const MS_PER_DAY = 86_400_000;

export function toDayStartMs(iso: string): number {
  const d = new Date(iso);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function daysBetween(fromIso: string, toIso: string): number {
  return (toDayStartMs(toIso) - toDayStartMs(fromIso)) / MS_PER_DAY;
}

export function addDaysIso(iso: string, days: number): string {
  const ms = toDayStartMs(iso) + Math.round(days) * MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Rule 1: Freshness score from age in days and control frequency. */
export function freshnessScore(ageDays: number | null, frequency: ControlFrequency): {
  fresh: number;
  stale: boolean;
} {
  if (ageDays === null || !Number.isFinite(ageDays)) {
    return { fresh: 0, stale: true };
  }
  const interval = INTERVAL_DAYS[frequency];
  const threshold = RULES.staleMultiplier * interval;
  const clampedAge = Math.max(0, ageDays);
  if (clampedAge <= threshold) {
    return { fresh: 1, stale: false };
  }
  return {
    fresh: Math.exp(-(clampedAge - threshold) / interval),
    stale: true,
  };
}

/** Lanczos log-gamma for exact Beta CDF computation. */
function logGamma(z: number): number {
  const coeffs = [
    676.5203681218851,
    -1259.1392167224028,
    771.3234287776531,
    -176.6150291621406,
    12.507343278686905,
    -0.13857109526572012,
    9.984369578019572e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const x = z - 1;
  let a = 0.9999999999998099;
  for (let i = 0; i < coeffs.length; i++) {
    a += coeffs[i] / (x + i + 1);
  }
  const t = x + coeffs.length - 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Regularized incomplete beta function I_x(a, b) via Lentz's continued fraction. */
function betacf(x: number, a: number, b: number): number {
  const maxIter = 200;
  const eps = 3e-12;
  const fpmin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

export function betaCdf(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(x, a, b)) / a;
  }
  return 1 - (bt * betacf(1 - x, b, a)) / b;
}

/** Inverse Beta CDF via bisection (monotone on [0, 1]). */
export function betaQuantile(p: number, a: number, b: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    if (betaCdf(mid, a, b) < p) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/** Rule 2a: Jeffreys 80th percentile of Beta(x + 0.5, n - x + 0.5). */
export function jeffreysUpperBound(
  exceptions: number,
  sampleSize: number,
  quantile: number = RULES.jeffreysQuantile,
): number {
  const n = Math.max(0, sampleSize);
  const x = Math.min(Math.max(0, exceptions), n);
  const alpha = x + RULES.jeffreysPrior;
  const beta = n - x + RULES.jeffreysPrior;
  return betaQuantile(quantile, alpha, beta);
}

/** Rule 2b: Hypergeometric P(0 exceptions in draw of nAud from N with D defects). */
export function hypergeometricPassProb(N: number, D: number, nAud: number): number {
  if (nAud <= 0) return 1;
  if (N <= 0) return 0;
  const draw = Math.min(Math.round(nAud), Math.round(N));
  const defects = Math.min(Math.max(0, Math.round(D)), Math.round(N));
  if (defects === 0) return 1;
  if (N - defects < draw) return 0;
  let prob = 1;
  for (let i = 0; i < draw; i++) {
    prob *= (N - defects - i) / (N - i);
  }
  return Math.max(0, Math.min(1, prob));
}

function sortEvidenceAsc(list: Evidence[]): Evidence[] {
  return [...list].sort((a, b) => {
    const diff = toDayStartMs(a.collectedOn) - toDayStartMs(b.collectedOn);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

/** Rule 4: Retest cap check. */
export function checkRetestCap(evidenceList: Evidence[], asOfIso: string): {
  capped: boolean;
  requiredSample: number | null;
} {
  const upTo = sortEvidenceAsc(
    evidenceList.filter((e) => daysBetween(e.collectedOn, asOfIso) >= 0),
  );
  let lastFailedIdx = -1;
  for (let i = upTo.length - 1; i >= 0; i--) {
    if (upTo[i].exceptions > 0) {
      lastFailedIdx = i;
      break;
    }
  }
  if (lastFailedIdx === -1) return { capped: false, requiredSample: null };
  const failed = upTo[lastFailedIdx];
  const hasCleanRetest = upTo
    .slice(lastFailedIdx + 1)
    .some((e) => e.exceptions === 0 && e.sampleSize >= failed.sampleSize);
  return hasCleanRetest
    ? { capped: false, requiredSample: null }
    : { capped: true, requiredSample: failed.sampleSize };
}

/** Score a single control at a given date. */
export function scoreControl(
  control: Control,
  allEvidence: Evidence[],
  allRemediations: Remediation[],
  asOfIso: string,
  sampleTable: AuditorSampleTable = DEFAULT_AUDITOR_SAMPLES,
  options?: { freezeNonFreshnessAt?: string },
): ControlScore {
  const nonFreshAsOf = options?.freezeNonFreshnessAt ?? asOfIso;
  const controlEvidence = sortEvidenceAsc(
    allEvidence.filter((e) => e.controlId === control.id && daysBetween(e.collectedOn, nonFreshAsOf) >= 0),
  );
  const latestEvidence = controlEvidence.length > 0 ? controlEvidence[controlEvidence.length - 1] : null;
  const ageDays = latestEvidence ? Math.max(0, daysBetween(latestEvidence.collectedOn, asOfIso)) : null;
  const { fresh, stale } = freshnessScore(ageDays, control.frequency);

  // Pool last 12 months up to nonFreshAsOf
  const pooled = controlEvidence.filter((e) => {
    const age = daysBetween(e.collectedOn, nonFreshAsOf);
    return age >= 0 && age <= RULES.poolingWindowDays;
  });
  const pooledSample = pooled.reduce((s, e) => s + e.sampleSize, 0);
  const pooledExceptions = pooled.reduce((s, e) => s + e.exceptions, 0);
  const auditorSample = sampleTable[control.frequency];

  const usedCycleRule = control.populationSize <= RULES.smallPopulationMax;
  let pUpper = 0;
  let impliedDefects = 0;
  let pPass = 0;

  if (usedCycleRule) {
    pPass = latestEvidence && latestEvidence.exceptions === 0 ? 1 : 0;
    pUpper = latestEvidence ? jeffreysUpperBound(pooledExceptions, pooledSample) : 1;
    impliedDefects = latestEvidence && latestEvidence.exceptions > 0 ? 1 : 0;
  } else {
    pUpper = jeffreysUpperBound(pooledExceptions, pooledSample);
    impliedDefects = Math.min(control.populationSize, Math.round(pUpper * control.populationSize));
    pPass = hypergeometricPassProb(control.populationSize, impliedDefects, auditorSample);
  }

  const controlRemediations = allRemediations.filter((r) => r.controlId === control.id);
  const openRemediations = controlRemediations.filter((r) => r.status === 'open').length;
  const overdueRemediations = controlRemediations.filter(
    (r) => r.status === 'open' && daysBetween(r.dueOn, nonFreshAsOf) > 0,
  ).length;
  const remediationFactor = Math.max(0, 1 - RULES.overdueRemediationPenalty * overdueRemediations);

  const retest = checkRetestCap(controlEvidence, nonFreshAsOf);
  const rawReadiness = fresh * pPass * remediationFactor;
  const readiness = retest.capped ? Math.min(rawReadiness, RULES.retestCap) : rawReadiness;

  return {
    control,
    freshness: fresh,
    ageDays,
    stale,
    pPass,
    usedCycleRule,
    pooledSample,
    pooledExceptions,
    pUpper,
    impliedDefects,
    auditorSample,
    overdueRemediations,
    openRemediations,
    remediationFactor,
    retestCapped: retest.capped,
    retestRequiredSample: retest.requiredSample,
    rawReadiness,
    readiness,
    latestEvidence,
  };
}

/** Rule 3: Weight-averaged overall programme score + weakest pane. */
export function scoreProgramme(
  controls: Control[],
  evidence: Evidence[],
  remediations: Remediation[],
  asOfIso: string,
  sampleTable: AuditorSampleTable = DEFAULT_AUDITOR_SAMPLES,
  options?: { freezeNonFreshnessAt?: string },
): ProgrammeScore {
  const scored = controls.map((c) => scoreControl(c, evidence, remediations, asOfIso, sampleTable, options));
  const totalWeight = scored.reduce((s, c) => s + c.control.weight, 0);
  const overall =
    totalWeight > 0 ? scored.reduce((s, c) => s + c.readiness * c.control.weight, 0) / totalWeight : 0;

  let weakest: ControlScore | null = null;
  for (const s of scored) {
    if (!weakest || s.readiness < weakest.readiness) weakest = s;
  }

  const domains: ControlDomain[] = ['access', 'change', 'data', 'vendor', 'continuity', 'security'];
  const byDomain = {} as Record<ControlDomain, { readiness: number; count: number; staleCount: number }>;
  for (const d of domains) {
    const items = scored.filter((s) => s.control.domain === d);
    const w = items.reduce((acc, s) => acc + s.control.weight, 0);
    byDomain[d] = {
      readiness: w > 0 ? items.reduce((acc, s) => acc + s.readiness * s.control.weight, 0) / w : 0,
      count: items.length,
      staleCount: items.filter((s) => s.stale).length,
    };
  }

  return {
    asOf: asOfIso,
    overall,
    weakest,
    controls: scored,
    byDomain,
    staleCount: scored.filter((s) => s.stale).length,
    retestCappedCount: scored.filter((s) => s.retestCapped).length,
    overdueRemediationCount: scored.reduce((s, c) => s + c.overdueRemediations, 0),
  };
}

/** Rule 5: Forward view to Fieldwork.startsOn (only freshness decays). */
export function computeForwardView(
  controls: Control[],
  evidence: Evidence[],
  remediations: Remediation[],
  todayIso: string,
  fieldworkIso: string,
  sampleTable: AuditorSampleTable = DEFAULT_AUDITOR_SAMPLES,
): ForwardViewResult {
  const today = scoreProgramme(controls, evidence, remediations, todayIso, sampleTable);
  const atFieldwork = scoreProgramme(controls, evidence, remediations, fieldworkIso, sampleTable, {
    freezeNonFreshnessAt: todayIso,
  });
  const daysToFieldwork = Math.max(0, Math.round(daysBetween(todayIso, fieldworkIso)));

  const needsEvidence: EvidenceNeed[] = [];
  for (let i = 0; i < today.controls.length; i++) {
    const cur = today.controls[i];
    const fw = atFieldwork.controls[i];
    if (fw.readiness >= RULES.forwardTargetReadiness) continue;

    // Solve for the day when readiness drops below 0.8:
    // fresh * base >= 0.8 => fresh >= 0.8 / base
    const base = cur.pPass * cur.remediationFactor;
    let needBy: string | null = null;
    let daysUntilNeed: number | null = null;

    if (!cur.latestEvidence || base < RULES.forwardTargetReadiness || cur.retestCapped) {
      needBy = todayIso.slice(0, 10);
      daysUntilNeed = 0;
    } else {
      const targetFresh = RULES.forwardTargetReadiness / base;
      const interval = INTERVAL_DAYS[cur.control.frequency];
      // fresh = exp(-(age - 1.25*interval)/interval) = targetFresh
      // => age = 1.25*interval - interval * ln(targetFresh)
      const maxAge = RULES.staleMultiplier * interval - interval * Math.log(targetFresh);
      const daysLeft = Math.floor(maxAge - (cur.ageDays ?? 0));
      daysUntilNeed = Math.max(0, daysLeft);
      needBy = addDaysIso(todayIso, daysUntilNeed);
    }

    needsEvidence.push({
      controlId: cur.control.id,
      code: cur.control.code,
      title: cur.control.title,
      domain: cur.control.domain,
      currentReadiness: cur.readiness,
      fieldworkReadiness: fw.readiness,
      needBy,
      daysUntilNeed,
    });
  }

  needsEvidence.sort((a, b) => (a.daysUntilNeed ?? 9999) - (b.daysUntilNeed ?? 9999));

  return { today, atFieldwork, daysToFieldwork, needsEvidence };
}

/** What-if simulator for Light Table: add a hypothetical clean test today. */
export function simulateCleanTest(
  control: Control,
  allEvidence: Evidence[],
  allRemediations: Remediation[],
  asOfIso: string,
  sampleSize: number,
  sampleTable: AuditorSampleTable = DEFAULT_AUDITOR_SAMPLES,
): { before: ControlScore; after: ControlScore; delta: number } {
  const before = scoreControl(control, allEvidence, allRemediations, asOfIso, sampleTable);
  const synthetic: Evidence = {
    id: 'zzzz-what-if',
    controlId: control.id,
    collectedOn: asOfIso,
    sampleSize: Math.max(1, Math.round(sampleSize)),
    exceptions: 0,
    note: 'Hypothetical clean test',
    createdBy: 'what-if',
  };
  const after = scoreControl(control, [...allEvidence, synthetic], allRemediations, asOfIso, sampleTable);
  return { before, after, delta: after.readiness - before.readiness };
}
