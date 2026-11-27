import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { addDaysIso } from './domain/readiness';
import type { ControlDomain, ControlFrequency, Schema } from './model';

interface ControlSeed {
  code: string;
  title: string;
  domain: ControlDomain;
  frequency: ControlFrequency;
  populationSize: number;
  weight: number;
  owner: 'demo-admin' | 'demo-owner';
  staleDays?: number;
  failedException?: 'capped' | 'retested';
}

const CONTROL_SEEDS: ControlSeed[] = [
  // Access (6)
  { code: 'ACC-01', title: 'Quarterly privileged access review', domain: 'access', frequency: 'quarterly', populationSize: 180, weight: 3, owner: 'demo-owner' },
  { code: 'ACC-02', title: 'Leaver deprovisioning within 24 hours', domain: 'access', frequency: 'weekly', populationSize: 420, weight: 3, owner: 'demo-owner', failedException: 'capped' },
  { code: 'ACC-03', title: 'MFA enforcement on production consoles', domain: 'access', frequency: 'monthly', populationSize: 260, weight: 2, owner: 'demo-admin' },
  { code: 'ACC-04', title: 'Break-glass account custody check', domain: 'access', frequency: 'quarterly', populationSize: 8, weight: 2, owner: 'demo-admin' },
  { code: 'ACC-05', title: 'Service account key rotation log', domain: 'access', frequency: 'monthly', populationSize: 95, weight: 2, owner: 'demo-owner' },
  { code: 'ACC-06', title: 'SSO federation certificate renewal', domain: 'access', frequency: 'annual', populationSize: 10, weight: 1, owner: 'demo-admin' },

  // Change (6)
  { code: 'CHG-01', title: 'Peer review on production pull requests', domain: 'change', frequency: 'daily', populationSize: 1400, weight: 3, owner: 'demo-owner' },
  { code: 'CHG-02', title: 'Emergency change post-implementation review', domain: 'change', frequency: 'monthly', populationSize: 64, weight: 2, owner: 'demo-owner', staleDays: 56 },
  { code: 'CHG-03', title: 'Separation of duties in CI/CD deployers', domain: 'change', frequency: 'quarterly', populationSize: 120, weight: 3, owner: 'demo-admin' },
  { code: 'CHG-04', title: 'Database schema migration approval', domain: 'change', frequency: 'weekly', populationSize: 190, weight: 2, owner: 'demo-owner' },
  { code: 'CHG-05', title: 'Release rollback rehearsal sign-off', domain: 'change', frequency: 'quarterly', populationSize: 12, weight: 1, owner: 'demo-admin' },
  { code: 'CHG-06', title: 'Infrastructure-as-code drift reconciliation', domain: 'change', frequency: 'weekly', populationSize: 310, weight: 2, owner: 'demo-owner' },

  // Data (6)
  { code: 'DAT-01', title: 'Production backup restoration test', domain: 'data', frequency: 'monthly', populationSize: 48, weight: 3, owner: 'demo-owner', failedException: 'retested' },
  { code: 'DAT-02', title: 'Encryption-at-rest key audit', domain: 'data', frequency: 'quarterly', populationSize: 150, weight: 2, owner: 'demo-admin' },
  { code: 'DAT-03', title: 'PII retention purge execution', domain: 'data', frequency: 'monthly', populationSize: 320, weight: 3, owner: 'demo-owner' },
  { code: 'DAT-04', title: 'Data warehouse lineage reconciliation', domain: 'data', frequency: 'weekly', populationSize: 280, weight: 2, owner: 'demo-owner' },
  { code: 'DAT-05', title: 'Non-production data masking check', domain: 'data', frequency: 'monthly', populationSize: 90, weight: 2, owner: 'demo-admin' },
  { code: 'DAT-06', title: 'Cross-border transfer register review', domain: 'data', frequency: 'annual', populationSize: 9, weight: 1, owner: 'demo-admin' },

  // Vendor (6)
  { code: 'VND-01', title: 'Tier-1 subprocessor SOC 2 review', domain: 'vendor', frequency: 'annual', populationSize: 24, weight: 3, owner: 'demo-admin' },
  { code: 'VND-02', title: 'New vendor security questionnaire gate', domain: 'vendor', frequency: 'monthly', populationSize: 72, weight: 2, owner: 'demo-owner', staleDays: 62 },
  { code: 'VND-03', title: 'Third-party API token scope audit', domain: 'vendor', frequency: 'quarterly', populationSize: 110, weight: 2, owner: 'demo-owner' },
  { code: 'VND-04', title: 'Vendor offboarding data deletion receipt', domain: 'vendor', frequency: 'quarterly', populationSize: 30, weight: 2, owner: 'demo-admin' },
  { code: 'VND-05', title: 'SLA breach credit reconciliation', domain: 'vendor', frequency: 'monthly', populationSize: 60, weight: 1, owner: 'demo-owner' },
  { code: 'VND-06', title: 'Fourth-party concentration check', domain: 'vendor', frequency: 'annual', populationSize: 11, weight: 1, owner: 'demo-admin' },

  // Continuity (6)
  { code: 'CNT-01', title: 'Multi-region failover drill', domain: 'continuity', frequency: 'quarterly', populationSize: 16, weight: 3, owner: 'demo-admin' },
  { code: 'CNT-02', title: 'Incident command tabletop exercise', domain: 'continuity', frequency: 'quarterly', populationSize: 10, weight: 2, owner: 'demo-admin' },
  { code: 'CNT-03', title: 'On-call escalation roster verification', domain: 'continuity', frequency: 'monthly', populationSize: 52, weight: 2, owner: 'demo-owner' },
  { code: 'CNT-04', title: 'Status page telemetry health check', domain: 'continuity', frequency: 'weekly', populationSize: 365, weight: 2, owner: 'demo-owner' },
  { code: 'CNT-05', title: 'Cold-storage runbook checksum', domain: 'continuity', frequency: 'monthly', populationSize: 40, weight: 1, owner: 'demo-owner', staleDays: 58 },
  { code: 'CNT-06', title: 'Business impact analysis annual sign-off', domain: 'continuity', frequency: 'annual', populationSize: 6, weight: 2, owner: 'demo-admin' },

  // Security (6)
  { code: 'SEC-01', title: 'Critical CVE patch SLA compliance', domain: 'security', frequency: 'weekly', populationSize: 520, weight: 3, owner: 'demo-owner' },
  { code: 'SEC-02', title: 'SIEM alert triage within 4 hours', domain: 'security', frequency: 'daily', populationSize: 1800, weight: 3, owner: 'demo-owner' },
  { code: 'SEC-03', title: 'External penetration test remediation', domain: 'security', frequency: 'annual', populationSize: 18, weight: 3, owner: 'demo-admin' },
  { code: 'SEC-04', title: 'Endpoint EDR agent coverage check', domain: 'security', frequency: 'weekly', populationSize: 480, weight: 2, owner: 'demo-owner' },
  { code: 'SEC-05', title: 'TLS certificate expiry scan', domain: 'security', frequency: 'monthly', populationSize: 140, weight: 2, owner: 'demo-owner' },
  { code: 'SEC-06', title: 'Security awareness completion audit', domain: 'security', frequency: 'quarterly', populationSize: 450, weight: 1, owner: 'demo-admin' },
];

/** Deterministic mulberry32 PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const todayIso = ctx.now.toISOString().slice(0, 10);
  const rng = mulberry32(9052026);

  const fieldworkRepo = store.repo('Fieldwork');
  const controlRepo = store.repo('Control');
  const evidenceRepo = store.repo('Evidence');
  const remediationRepo = store.repo('Remediation');

  // Fieldwork in 24 days
  await fieldworkRepo.create({
    name: 'FY26 External Audit Fieldwork',
    startsOn: addDaysIso(todayIso, 24),
    createdBy: 'demo-admin',
  });

  const createdIds = new Map<string, string>();

  for (let idx = 0; idx < CONTROL_SEEDS.length; idx++) {
    const c = CONTROL_SEEDS[idx];
    const ctrl = await controlRepo.create({
      code: c.code,
      title: c.title,
      domain: c.domain,
      frequency: c.frequency,
      populationSize: c.populationSize,
      weight: c.weight,
      createdBy: c.owner,
    });
    createdIds.set(c.code, ctrl.id);

    const sampleBase =
      c.populationSize <= 12
        ? c.populationSize
        : c.frequency === 'daily'
          ? 30
          : c.frequency === 'weekly'
            ? 18
            : c.frequency === 'monthly'
              ? 15
              : c.frequency === 'quarterly'
                ? 12
                : 10;

    const offsets =
      c.frequency === 'annual'
        ? [330, 18]
        : c.frequency === 'quarterly'
          ? [320, 230, 140, 45, 10]
          : [310, 220, 130, 60];

    for (const daysAgo of offsets) {
      if (c.staleDays && daysAgo < c.staleDays) continue;
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -daysAgo),
        sampleSize: sampleBase,
        exceptions: 0,
        note: 'Routine scheduled test — clean',
        createdBy: c.owner,
      });
    }

    if (c.staleDays) {
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -c.staleDays),
        sampleSize: sampleBase,
        exceptions: 0,
        note: 'Prior period test — awaiting refresh',
        createdBy: c.owner,
      });
    } else if (c.failedException === 'capped') {
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -4),
        sampleSize: 25,
        exceptions: 1,
        note: 'One contractor account deactivated at 29h; retest pending',
        createdBy: c.owner,
      });
    } else if (c.failedException === 'retested') {
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -28),
        sampleSize: 20,
        exceptions: 1,
        note: 'Replica checksum mismatch during restore drill',
        createdBy: c.owner,
      });
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -6),
        sampleSize: 24,
        exceptions: 0,
        note: 'Full retest after script fix — zero exceptions',
        createdBy: c.owner,
      });
    } else {
      const freshAgo =
        c.frequency === 'daily'
          ? 0
          : c.frequency === 'weekly'
            ? Math.floor(rng() * 5) + 1
            : c.frequency === 'monthly'
              ? Math.floor(rng() * 18) + 2
              : Math.floor(rng() * 30) + 5;
      await evidenceRepo.create({
        controlId: ctrl.id,
        collectedOn: addDaysIso(todayIso, -freshAgo),
        sampleSize: sampleBase + Math.floor(rng() * 5),
        exceptions: 0,
        note: 'Verified clean against source log',
        createdBy: c.owner,
      });
    }
  }

  const acc02 = createdIds.get('ACC-02')!;
  const chg02 = createdIds.get('CHG-02')!;
  const dat01 = createdIds.get('DAT-01')!;
  const sec01 = createdIds.get('SEC-01')!;

  await remediationRepo.create({
    controlId: acc02,
    title: 'Automate contractor termination webhook from HRIS',
    dueOn: addDaysIso(todayIso, -9),
    status: 'open',
    createdBy: 'demo-owner',
  });
  await remediationRepo.create({
    controlId: chg02,
    title: 'Enforce 48h post-emergency review ticket SLA',
    dueOn: addDaysIso(todayIso, -5),
    status: 'open',
    createdBy: 'demo-owner',
  });
  await remediationRepo.create({
    controlId: sec01,
    title: 'Backfill container image scanner on legacy cluster',
    dueOn: addDaysIso(todayIso, 11),
    status: 'open',
    createdBy: 'demo-owner',
  });
  await remediationRepo.create({
    controlId: dat01,
    title: 'Patch backup verification checksum script',
    dueOn: addDaysIso(todayIso, -14),
    status: 'done',
    createdBy: 'demo-admin',
  });
}
