import type { ControlDomain, ControlFrequency } from '../model';

export const INTERVAL_DAYS: Record<ControlFrequency, number> = {
  daily: 1,
  weekly: 7,
  monthly: 31,
  quarterly: 92,
  annual: 366,
};

export const DEFAULT_AUDITOR_SAMPLES: Record<ControlFrequency, number> = {
  annual: 1,
  quarterly: 2,
  monthly: 2,
  weekly: 5,
  daily: 25,
};

export const RULES = {
  staleMultiplier: 1.25,
  jeffreysPrior: 0.5,
  jeffreysQuantile: 0.8,
  poolingWindowDays: 366,
  smallPopulationMax: 12,
  overdueRemediationPenalty: 0.1,
  retestCap: 0.6,
  forwardTargetReadiness: 0.8,
} as const;

export const DOMAIN_META: Record<
  ControlDomain,
  { label: string; short: string; angleDeg: number }
> = {
  access: { label: 'Access', short: 'ACC', angleDeg: -90 },
  change: { label: 'Change', short: 'CHG', angleDeg: -30 },
  data: { label: 'Data', short: 'DAT', angleDeg: 30 },
  vendor: { label: 'Vendor', short: 'VND', angleDeg: 90 },
  continuity: { label: 'Continuity', short: 'CNT', angleDeg: 150 },
  security: { label: 'Security', short: 'SEC', angleDeg: 210 },
};

export const FREQUENCY_LABELS: Record<ControlFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};
