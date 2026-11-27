import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Card,
  DataState,
  Field,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
} from '@x10/shared/ui';

import { simulateCleanTest } from '../domain/readiness';
import { loadProgramme } from '../domain/store';
import type { Schema } from '../model';

export function LightTablePage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [controlId, setControlId] = useState('');
  const [sampleSize, setSampleSize] = useState('25');

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const selected = useMemo(() => {
    if (!data || data.controls.length === 0) return null;
    return data.controls.find((c) => c.id === controlId) ?? data.controls[1] ?? data.controls[0];
  }, [data, controlId]);

  const sim = useMemo(() => {
    if (!data || !selected) return null;
    const n = Math.max(1, Number.parseInt(sampleSize, 10) || 1);
    return simulateCleanTest(selected, data.evidence, data.remediations, todayIso, n);
  }, [data, selected, sampleSize, todayIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-6">
        <PageHeader title="Light table" />

        <DataState state={{ data: selected && sim ? { selected, sim } : undefined, loading: loading && !data, error, reload }}>
          {({ selected: ctrl, sim: s }) => (
            <div className="space-y-8">
              <Card>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Control" htmlFor="lt-control" className="sm:col-span-2">
                    <Select
                      id="lt-control"
                      value={ctrl.id}
                      onChange={(e) => setControlId(e.target.value)}
                    >
                      {(data?.controls ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Hypothetical clean sample" htmlFor="lt-sample">
                    <Input
                      id="lt-sample"
                      type="number"
                      min={1}
                      max={500}
                      value={sampleSize}
                      onChange={(e) => setSampleSize(e.target.value)}
                    />
                  </Field>
                </div>
              </Card>

              <StatStrip>
                <Stat label="Current readiness" value={`${Math.round(s.before.readiness * 100)}%`} />
                <Stat label="After clean test" value={`${Math.round(s.after.readiness * 100)}%`} />
                <Stat
                  label="Gain"
                  value={`${s.delta >= 0 ? '+' : ''}${Math.round(s.delta * 100)} pts`}
                />
                <Stat
                  label="Retest cap"
                  value={s.before.retestCapped ? (s.after.retestCapped ? 'Still capped' : 'Lifted') : 'None'}
                />
              </StatStrip>

              <Section title="Factor comparison">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Card className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Before</span>
                      <Badge tone={s.before.readiness >= 0.8 ? 'ok' : s.before.readiness >= 0.6 ? 'warn' : 'bad'}>
                        {Math.round(s.before.readiness * 100)}%
                      </Badge>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Freshness</span>
                      <span className="font-mono">{Math.round(s.before.freshness * 100)}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">P(pass)</span>
                      <span className="font-mono">{Math.round(s.before.pPass * 100)}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Jeffreys 80% upper</span>
                      <span className="font-mono">{(s.before.pUpper * 100).toFixed(2)}%</span>
                    </div>
                  </Card>

                  <Card className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">After (+{sampleSize} clean)</span>
                      <Badge tone={s.after.readiness >= 0.8 ? 'ok' : s.after.readiness >= 0.6 ? 'warn' : 'bad'}>
                        {Math.round(s.after.readiness * 100)}%
                      </Badge>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Freshness</span>
                      <span className="font-mono">{Math.round(s.after.freshness * 100)}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">P(pass)</span>
                      <span className="font-mono">{Math.round(s.after.pPass * 100)}%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted">Jeffreys 80% upper</span>
                      <span className="font-mono">{(s.after.pUpper * 100).toFixed(2)}%</span>
                    </div>
                  </Card>
                </div>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
