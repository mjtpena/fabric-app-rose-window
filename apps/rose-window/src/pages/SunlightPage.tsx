import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { DOMAIN_META } from '../domain/config';
import { addDaysIso, computeForwardView } from '../domain/readiness';
import { loadProgramme, saveFieldwork } from '../domain/store';
import type { Schema } from '../model';

export function SunlightPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const fieldworkIso = data?.fieldwork?.startsOn.slice(0, 10) ?? addDaysIso(todayIso, 24);

  const [fwName, setFwName] = useState('');
  const [fwDate, setFwDate] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const forward = useMemo(() => {
    if (!data) return null;
    return computeForwardView(data.controls, data.evidence, data.remediations, todayIso, fieldworkIso);
  }, [data, todayIso, fieldworkIso]);

  const handleSaveFieldwork = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await saveFieldwork(store, me, data?.fieldwork?.id ?? null, {
        name: fwName || data?.fieldwork?.name || 'External Audit Fieldwork',
        startsOn: fwDate || fieldworkIso,
      });
      await reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        <PageHeader title="Sunlight" />

        <DataState state={{ data: forward ?? undefined, loading: loading && !data, error, reload }}>
          {(fw) => (
            <div className="space-y-8">
              <StatStrip>
                <Stat label="Today" value={`${Math.round(fw.today.overall * 100)}%`} />
                <Stat
                  label={`At fieldwork (${fieldworkIso})`}
                  value={`${Math.round(fw.atFieldwork.overall * 100)}%`}
                />
                <Stat label="Days to fieldwork" value={String(fw.daysToFieldwork)} />
                <Stat label="Need evidence to hold 80%" value={String(fw.needsEvidence.length)} />
              </StatStrip>

              {me.isAdmin && (
                <Section title="Fieldwork schedule (Compliance lead)">
                  <Card>
                    <form onSubmit={handleSaveFieldwork} className="flex flex-wrap items-end gap-3">
                      <Field label="Fieldwork name" htmlFor="fw-name" className="min-w-[220px] flex-1">
                        <Input
                          id="fw-name"
                          value={fwName || data?.fieldwork?.name || ''}
                          onChange={(e) => setFwName(e.target.value)}
                        />
                      </Field>
                      <Field label="Starts on" htmlFor="fw-date">
                        <Input
                          id="fw-date"
                          type="date"
                          value={fwDate || fieldworkIso}
                          onChange={(e) => setFwDate(e.target.value)}
                        />
                      </Field>
                      <Button type="submit">Update fieldwork</Button>
                    </form>
                    {errMsg && <InlineError error={errMsg} className="mt-2" />}
                  </Card>
                </Section>
              )}

              <Section title="Controls needing evidence before fieldwork to stay ≥ 80%">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Code</Th>
                        <Th>Control</Th>
                        <Th>Domain</Th>
                        <Th numeric>Today</Th>
                        <Th numeric>At fieldwork</Th>
                        <Th>Refresh by</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {fw.needsEvidence.map((item) => (
                        <Tr key={item.controlId} data-testid={`need-${item.code}`}>
                          <Td className="font-mono font-medium">{item.code}</Td>
                          <Td>{item.title}</Td>
                          <Td>{DOMAIN_META[item.domain].label}</Td>
                          <Td numeric>{Math.round(item.currentReadiness * 100)}%</Td>
                          <Td numeric>
                            <Badge tone={item.fieldworkReadiness >= 0.6 ? 'warn' : 'bad'}>
                              {Math.round(item.fieldworkReadiness * 100)}%
                            </Badge>
                          </Td>
                          <Td className="font-mono">{item.needBy ?? 'Now'}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
