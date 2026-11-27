import { AppShell } from '@x10/shared/runtime';
import { Callout, Card, PageHeader, Section } from '@x10/shared/ui';

import { DEFAULT_AUDITOR_SAMPLES, INTERVAL_DAYS, RULES } from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <PageHeader title="About Rose Window" />

        <Callout tone="info">
          Rose Window scores controls, never the people who operate them. It supports audit readiness
          preparation and is not legal, compliance, or assurance advice.
        </Callout>

        <Section title="The transparent readiness model">
          <Card className="space-y-3 text-sm leading-relaxed text-fg">
            <p>
              <strong>1. Freshness:</strong> Each control has an expected cadence (daily {INTERVAL_DAYS.daily}d,
              weekly {INTERVAL_DAYS.weekly}d, monthly {INTERVAL_DAYS.monthly}d, quarterly {INTERVAL_DAYS.quarterly}d,
              annual {INTERVAL_DAYS.annual}d). Evidence is fresh (= 1.0) up to {RULES.staleMultiplier}× its interval,
              then decays exponentially as <code>exp(-(age - 1.25·interval) / interval)</code>.
            </p>
            <p>
              <strong>2. Auditor pass probability P(pass):</strong> Over the pooled last 12 months of evidence,
              the exception rate upper bound is the Jeffreys 80th percentile of{' '}
              <code>Beta(x + 0.5, n - x + 0.5)</code>. Implied defects{' '}
              <code>D = min(N, round(p_upper × N))</code>, and <code>P(pass) = C(N - D, n_aud) / C(N, n_aud)</code>{' '}
              using default auditor samples (annual {DEFAULT_AUDITOR_SAMPLES.annual}, quarterly{' '}
              {DEFAULT_AUDITOR_SAMPLES.quarterly}, monthly {DEFAULT_AUDITOR_SAMPLES.monthly}, weekly{' '}
              {DEFAULT_AUDITOR_SAMPLES.weekly}, daily {DEFAULT_AUDITOR_SAMPLES.daily}). Populations with{' '}
              <code>N ≤ {RULES.smallPopulationMax}</code> use the cycle rule (1 if latest cycle is clean, else 0).
            </p>
            <p>
              <strong>3. Readiness &amp; retest cap:</strong>{' '}
              <code>Readiness = Freshness × P(pass) × max(0, 1 - 0.1 × overdue remediations)</code>. A control
              with a failed test is capped at {Math.round(RULES.retestCap * 100)}% until a later clean test of at
              least the same sample size is logged.
            </p>
            <p>
              <strong>4. Forward view:</strong> Projects readiness at <code>Fieldwork.startsOn</code> assuming no
              new evidence is logged, and lists every control that needs new evidence to stay above{' '}
              {Math.round(RULES.forwardTargetReadiness * 100)}%.
            </p>
          </Card>
        </Section>

        <Section title="Known limits">
          <Card className="space-y-2 text-sm text-muted">
            <p>
              • Evidence rows are append-only at the database policy layer (no update or delete).
            </p>
            <p>
              • Compliance lead privileges (setting the fieldwork date and approving remediation closure) are
              enforced in domain functions.
            </p>
            <p>
              • Hypergeometric sampling assumes uniform random selection without stratification.
            </p>
          </Card>
        </Section>
      </div>
    </AppShell>
  );
}
