import { useCallback, useMemo } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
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
import { loadProgramme } from '../domain/store';
import { DOMAINS, type Schema } from '../model';

export function CartoonPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const fieldworkIso = data?.fieldwork?.startsOn.slice(0, 10) ?? addDaysIso(todayIso, 24);

  const forward = useMemo(() => {
    if (!data) return null;
    return computeForwardView(data.controls, data.evidence, data.remediations, todayIso, fieldworkIso);
  }, [data, todayIso, fieldworkIso]);

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <PageHeader
          title="Cartoon"
          actions={
            <Button variant="secondary" onClick={() => window.print()}>
              Print summary
            </Button>
          }
        />

        <DataState state={{ data: forward ?? undefined, loading: loading && !data, error, reload }}>
          {(fw) => (
            <div className="space-y-6">
              <StatStrip>
                <Stat label="Overall today" value={`${Math.round(fw.today.overall * 100)}%`} />
                <Stat
                  label="Weakest pane"
                  value={
                    fw.today.weakest
                      ? `${fw.today.weakest.control.code} (${Math.round(fw.today.weakest.readiness * 100)}%)`
                      : '—'
                  }
                />
                <Stat label="At fieldwork" value={`${Math.round(fw.atFieldwork.overall * 100)}%`} />
                <Stat label="Fieldwork date" value={fieldworkIso} />
              </StatStrip>

              <Section title="Domain readiness">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Domain</Th>
                        <Th numeric>Controls</Th>
                        <Th numeric>Stale today</Th>
                        <Th numeric>Readiness today</Th>
                        <Th numeric>Readiness at fieldwork</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {DOMAINS.map((d) => {
                        const cur = fw.today.byDomain[d];
                        const proj = fw.atFieldwork.byDomain[d];
                        return (
                          <Tr key={d}>
                            <Td className="font-medium">{DOMAIN_META[d].label}</Td>
                            <Td numeric>{cur.count}</Td>
                            <Td numeric>{cur.staleCount}</Td>
                            <Td numeric>
                              <Badge tone={cur.readiness >= 0.8 ? 'ok' : cur.readiness >= 0.6 ? 'warn' : 'bad'}>
                                {Math.round(cur.readiness * 100)}%
                              </Badge>
                            </Td>
                            <Td numeric>{Math.round(proj.readiness * 100)}%</Td>
                          </Tr>
                        );
                      })}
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
