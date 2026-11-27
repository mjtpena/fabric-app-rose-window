import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { importEvidenceCsv, loadProgramme, logEvidence } from '../domain/store';
import type { Schema } from '../model';

export function BenchPage() {
  const { store, me } = useApp<Schema>();
  const [params] = useSearchParams();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);

  const [controlId, setControlId] = useState(params.get('control') ?? '');
  const [collectedOn, setCollectedOn] = useState(todayIso);
  const [sampleSize, setSampleSize] = useState('25');
  const [exceptions, setExceptions] = useState('0');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [csvText, setCsvText] = useState('');
  const [csvResult, setCsvResult] = useState<{ imported: number; errors: string[] } | null>(null);

  const selectedControlId = controlId || data?.controls[0]?.id || '';

  const handleLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSavedMsg(null);
    setSubmitting(true);
    try {
      await logEvidence(store, me, {
        controlId: selectedControlId,
        collectedOn,
        sampleSize: Number.parseInt(sampleSize, 10),
        exceptions: Number.parseInt(exceptions, 10),
        note,
      });
      setNote('');
      setSavedMsg('Evidence logged (append-only). Readiness updated.');
      await reload();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCsvImport = async () => {
    if (!data) return;
    setFormErr(null);
    setCsvResult(null);
    try {
      const res = await importEvidenceCsv(store, me, data.controls, csvText);
      setCsvResult(res);
      if (res.imported > 0) {
        setCsvText('');
        await reload();
      }
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        <PageHeader title="Glazier's bench" />

        <DataState state={{ data, loading: loading && !data, error, reload }}>
          {(d) => {
            const recentEvidence = [...d.evidence]
              .sort((a, b) => b.collectedOn.localeCompare(a.collectedOn))
              .slice(0, 20);
            const controlMap = new Map(d.controls.map((c) => [c.id, c]));
            return (
              <div className="space-y-8">
                <div className="grid gap-6 lg:grid-cols-2">
                  <Section title="Log evidence">
                    <Card>
                      <form onSubmit={handleLog} className="space-y-4">
                        <Field label="Control" htmlFor="ev-control">
                          <Select
                            id="ev-control"
                            value={selectedControlId}
                            onChange={(e) => setControlId(e.target.value)}
                          >
                            {d.controls.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.title}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <div className="grid grid-cols-3 gap-3">
                          <Field label="Collected on" htmlFor="ev-date">
                            <Input
                              id="ev-date"
                              type="date"
                              value={collectedOn}
                              onChange={(e) => setCollectedOn(e.target.value)}
                              required
                            />
                          </Field>
                          <Field label="Sample size" htmlFor="ev-sample">
                            <Input
                              id="ev-sample"
                              type="number"
                              min={1}
                              value={sampleSize}
                              onChange={(e) => setSampleSize(e.target.value)}
                              required
                            />
                          </Field>
                          <Field label="Exceptions" htmlFor="ev-exc">
                            <Input
                              id="ev-exc"
                              type="number"
                              min={0}
                              value={exceptions}
                              onChange={(e) => setExceptions(e.target.value)}
                              required
                            />
                          </Field>
                        </div>
                        <Field label="Note (optional)" htmlFor="ev-note">
                          <Input
                            id="ev-note"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="Source extract, ticket reference, or retest scope"
                            maxLength={300}
                          />
                        </Field>
                        {formErr && <InlineError error={formErr} />}
                        {savedMsg && <Callout tone="ok">{savedMsg}</Callout>}
                        <Button type="submit" disabled={submitting}>
                          {submitting ? 'Logging…' : 'Log evidence'}
                        </Button>
                      </form>
                    </Card>
                  </Section>

                  <Section title="CSV import">
                    <Card className="space-y-4">
                      <Field label="Paste CSV (code,collectedOn,sampleSize,exceptions,note)" htmlFor="ev-csv">
                        <TextArea
                          id="ev-csv"
                          rows={6}
                          value={csvText}
                          onChange={(e) => setCsvText(e.target.value)}
                          placeholder={`code,collectedOn,sampleSize,exceptions,note\nCHG-02,${todayIso},20,0,Q4 refresh`}
                        />
                      </Field>
                      {csvResult && (
                        <Callout tone={csvResult.errors.length > 0 ? 'warn' : 'ok'}>
                          Imported {csvResult.imported} rows.
                          {csvResult.errors.length > 0 && ` ${csvResult.errors.join(' · ')}`}
                        </Callout>
                      )}
                      <Button variant="secondary" onClick={handleCsvImport} disabled={!csvText.trim()}>
                        Import CSV rows
                      </Button>
                    </Card>
                  </Section>
                </div>

                <Section title="Recent evidence (append-only)">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Date</Th>
                          <Th>Control</Th>
                          <Th numeric>Sample</Th>
                          <Th numeric>Exceptions</Th>
                          <Th>Note</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {recentEvidence.map((ev) => {
                          const ctrl = controlMap.get(ev.controlId);
                          return (
                            <Tr key={ev.id}>
                              <Td className="font-mono">{ev.collectedOn.slice(0, 10)}</Td>
                              <Td className="font-mono font-medium">{ctrl?.code ?? ev.controlId}</Td>
                              <Td numeric>{ev.sampleSize}</Td>
                              <Td numeric>
                                <Badge tone={ev.exceptions === 0 ? 'ok' : 'bad'}>{ev.exceptions}</Badge>
                              </Td>
                              <Td className="text-muted">{ev.note ?? '—'}</Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </Section>
              </div>
            );
          }}
        </DataState>
      </div>
    </AppShell>
  );
}
