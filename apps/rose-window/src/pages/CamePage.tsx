import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Card,
  DataState,
  Field,
  FilterSelect,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { DOMAIN_META, FREQUENCY_LABELS } from '../domain/config';
import { scoreProgramme } from '../domain/readiness';
import { approveRemediationClosure, createControl, loadProgramme } from '../domain/store';
import { DOMAINS, FREQUENCIES, type ControlDomain, type ControlFrequency, type Schema } from '../model';

export function CamePage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState<ControlDomain>('access');
  const [frequency, setFrequency] = useState<ControlFrequency>('monthly');
  const [populationSize, setPopulationSize] = useState('120');
  const [weight, setWeight] = useState('2');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const programme = useMemo(
    () => (data ? scoreProgramme(data.controls, data.evidence, data.remediations, todayIso) : null),
    [data, todayIso],
  );

  const filtered = useMemo(() => {
    if (!programme) return [];
    if (domainFilter === 'all') return programme.controls;
    return programme.controls.filter((c) => c.control.domain === domainFilter);
  }, [programme, domainFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await createControl(store, me, {
        code,
        title,
        domain,
        frequency,
        populationSize: Number.parseInt(populationSize, 10),
        weight: Number.parseInt(weight, 10),
      });
      setCode('');
      setTitle('');
      await reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCloseRemediation = async (id: string) => {
    setErrMsg(null);
    try {
      await approveRemediationClosure(store, me, id);
      await reload();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const controlMap = new Map((data?.controls ?? []).map((c) => [c.id, c]));

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-6">
        <PageHeader title="Lead came" />

        <DataState state={{ data: programme ?? undefined, loading: loading && !data, error, reload }}>
          {(prog) => (
            <div className="space-y-8">
              <StatStrip>
                <Stat label="Controls" value={String(prog.controls.length)} />
                <Stat label="Overall readiness" value={`${Math.round(prog.overall * 100)}%`} />
                <Stat label="Stale" value={String(prog.staleCount)} />
                <Stat label="Retest capped" value={String(prog.retestCappedCount)} />
                <Stat label="Overdue remediations" value={String(prog.overdueRemediationCount)} />
              </StatStrip>

              <Section title="Control register">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <FilterSelect
                    label="Domain"
                    value={domainFilter}
                    onChange={setDomainFilter}
                    options={[
                      { value: 'all', label: 'All domains' },
                      ...DOMAINS.map((d) => ({ value: d, label: DOMAIN_META[d].label })),
                    ]}
                  />
                </div>
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Code</Th>
                        <Th>Control</Th>
                        <Th>Domain</Th>
                        <Th>Frequency</Th>
                        <Th numeric>Pop. (N)</Th>
                        <Th numeric>Wt</Th>
                        <Th numeric>Readiness</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {filtered.map((s) => (
                        <Tr key={s.control.id}>
                          <Td className="font-mono font-medium">{s.control.code}</Td>
                          <Td>{s.control.title}</Td>
                          <Td>{DOMAIN_META[s.control.domain].label}</Td>
                          <Td>{FREQUENCY_LABELS[s.control.frequency]}</Td>
                          <Td numeric>{s.control.populationSize}</Td>
                          <Td numeric>{s.control.weight}</Td>
                          <Td numeric>
                            <Badge tone={s.readiness >= 0.8 ? 'ok' : s.readiness >= 0.6 ? 'warn' : 'bad'}>
                              {Math.round(s.readiness * 100)}%
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>

              <div className="grid gap-6 lg:grid-cols-2">
                <Section title="Add control">
                  <Card>
                    <form onSubmit={handleCreate} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Code" htmlFor="ctrl-code">
                          <Input
                            id="ctrl-code"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            placeholder="SEC-07"
                            required
                          />
                        </Field>
                        <Field label="Domain" htmlFor="ctrl-domain">
                          <Select
                            id="ctrl-domain"
                            value={domain}
                            onChange={(e) => setDomain(e.target.value as ControlDomain)}
                          >
                            {DOMAINS.map((d) => (
                              <option key={d} value={d}>
                                {DOMAIN_META[d].label}
                              </option>
                            ))}
                          </Select>
                        </Field>
                      </div>
                      <Field label="Title" htmlFor="ctrl-title">
                        <Input
                          id="ctrl-title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Automated secrets scan on pull requests"
                          required
                        />
                      </Field>
                      <div className="grid grid-cols-3 gap-3">
                        <Field label="Frequency" htmlFor="ctrl-freq">
                          <Select
                            id="ctrl-freq"
                            value={frequency}
                            onChange={(e) => setFrequency(e.target.value as ControlFrequency)}
                          >
                            {FREQUENCIES.map((f) => (
                              <option key={f} value={f}>
                                {FREQUENCY_LABELS[f]}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <Field label="Population (N)" htmlFor="ctrl-pop">
                          <Input
                            id="ctrl-pop"
                            type="number"
                            min={1}
                            value={populationSize}
                            onChange={(e) => setPopulationSize(e.target.value)}
                            required
                          />
                        </Field>
                        <Field label="Weight (1–3)" htmlFor="ctrl-wt">
                          <Select id="ctrl-wt" value={weight} onChange={(e) => setWeight(e.target.value)}>
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                          </Select>
                        </Field>
                      </div>
                      {errMsg && <InlineError error={errMsg} />}
                      <Button type="submit">Add control</Button>
                    </form>
                  </Card>
                </Section>

                <Section title="Remediations">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Control</Th>
                          <Th>Remediation</Th>
                          <Th>Due</Th>
                          <Th>Status</Th>
                          <Th />
                        </Tr>
                      </thead>
                      <tbody>
                        {(data?.remediations ?? []).map((r) => (
                          <Tr key={r.id}>
                            <Td className="font-mono">{controlMap.get(r.controlId)?.code ?? '—'}</Td>
                            <Td>{r.title}</Td>
                            <Td className="font-mono">{r.dueOn.slice(0, 10)}</Td>
                            <Td>
                              <Badge tone={r.status === 'done' ? 'ok' : r.dueOn < todayIso ? 'bad' : 'warn'}>
                                {r.status}
                              </Badge>
                            </Td>
                            <Td>
                              {r.status === 'open' && me.isAdmin && (
                                <Button size="sm" variant="secondary" onClick={() => handleCloseRemediation(r.id)}>
                                  Approve closure
                                </Button>
                              )}
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            </div>
          )}
        </DataState>
      </div>
    </AppShell>
  );
}
