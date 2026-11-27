import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  FloatingPanel,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  type LensOption,
  type StageView,
  type TodayItem,
} from '@x10/shared/ui';

import { DOMAIN_META, FREQUENCY_LABELS } from '../domain/config';
import { addDaysIso, computeForwardView, scoreProgramme } from '../domain/readiness';
import { loadProgramme } from '../domain/store';
import type { Schema } from '../model';
import { RoseWindowStage, type WindowLens } from '../stage/RoseWindowStage';

const LENSES: LensOption<WindowLens>[] = [
  { value: 'readiness', label: 'Readiness', swatch: '#d68c24' },
  { value: 'freshness', label: 'Freshness', swatch: '#b84c3a' },
  { value: 'pPass', label: 'Pass probability', swatch: '#4e6b8a' },
  { value: 'domain', label: 'Domain', swatch: '#b8324a' },
  { value: 'remediation', label: 'Open remediation', swatch: '#8c283e' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<StageView>('stage');
  const [lens, setLens] = useState<WindowLens>('readiness');
  const [viewAs, setViewAs] = useState<'lead' | 'owner'>(me.isAdmin ? 'lead' : 'owner');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [daysOffset, setDaysOffset] = useState(0);

  const load = useCallback(() => loadProgramme(store), [store]);
  const { data, loading, error, reload } = useAsync(load, [load]);
  usePolling(reload, 5000);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const fieldworkIso = data?.fieldwork?.startsOn.slice(0, 10) ?? addDaysIso(todayIso, 24);
  const viewIso = addDaysIso(todayIso, daysOffset);

  const forward = useMemo(() => {
    if (!data) return null;
    return computeForwardView(data.controls, data.evidence, data.remediations, todayIso, fieldworkIso);
  }, [data, todayIso, fieldworkIso]);

  const programme = useMemo(() => {
    if (!data) return null;
    if (daysOffset === 0) {
      return scoreProgramme(data.controls, data.evidence, data.remediations, todayIso);
    }
    return scoreProgramme(data.controls, data.evidence, data.remediations, viewIso, undefined, {
      freezeNonFreshnessAt: todayIso,
    });
  }, [data, daysOffset, todayIso, viewIso]);

  const focused = useMemo(
    () => programme?.controls.find((c) => c.control.id === focusedId) ?? null,
    [programme, focusedId],
  );

  const todayItems = useMemo<TodayItem[]>(() => {
    if (!programme || !forward) return [];
    const items: TodayItem[] = [];

    for (const c of programme.controls.filter((x) => x.retestCapped)) {
      items.push({
        id: c.control.id,
        title: `${c.control.code} capped at 60% (retest needed)`,
        meta: `Needs clean sample ≥ ${c.retestRequiredSample}`,
        severity: 'bad',
        value: `${Math.round(c.readiness * 100)}%`,
      });
    }
    for (const c of programme.controls.filter((x) => x.overdueRemediations > 0 && !x.retestCapped)) {
      items.push({
        id: c.control.id,
        title: `${c.control.code} has ${c.overdueRemediations} overdue remediation`,
        meta: `Readiness ${Math.round(c.readiness * 100)}%`,
        severity: 'bad',
        value: `${Math.round(c.readiness * 100)}%`,
      });
    }
    for (const need of forward.needsEvidence.slice(0, 3)) {
      if (items.some((i) => i.id === need.controlId)) continue;
      items.push({
        id: need.controlId,
        title: `${need.code} fades to ${Math.round(need.fieldworkReadiness * 100)}% by fieldwork`,
        meta: need.needBy ? `Refresh by ${need.needBy}` : 'Refresh now',
        severity: 'warn',
        value: `${Math.round(need.fieldworkReadiness * 100)}%`,
      });
    }
    if (items.length < 5) {
      items.push({
        id: '__fieldwork__',
        title: `${forward.daysToFieldwork} days to ${data?.fieldwork?.name ?? 'fieldwork'}`,
        meta: `Projected ${Math.round(forward.atFieldwork.overall * 100)}% if idle`,
        severity: 'info',
        value: `${forward.daysToFieldwork}d`,
      });
    }
    return items.slice(0, 5);
  }, [programme, forward, data?.fieldwork?.name]);

  const handleTodaySelect = (item: TodayItem) => {
    if (item.id === '__fieldwork__') {
      setDaysOffset(forward?.daysToFieldwork ?? 24);
      return;
    }
    setFocusedId(item.id);
  };

  const legendItems = [
    { label: 'Fresh & ≥ 80%', color: '#d68c24' },
    { label: 'Watch (60–79%)', color: '#b84c3a' },
    { label: 'At risk (< 60%)', color: '#8c283e' },
    { label: 'Stale glass', color: '#7c6f71' },
  ];

  const ownerSubFilter = viewAs === 'owner' ? 'demo-owner' : null;

  return (
    <AppShell immersive>
      <DataState state={{ data: programme && forward ? { programme, forward } : undefined, loading: loading && !data, error, reload }}>
        {({ programme: prog, forward: fw }) => (
          <StagePage
            label="Audit readiness rose window"
            view={view}
            title="The Rose Window"
            meta={`${Math.round(prog.overall * 100)}% overall · ${prog.staleCount} stale · ${fw.daysToFieldwork}d to fieldwork`}
            breadcrumb={
              focused
                ? [
                    { label: 'All domains', onClick: () => setFocusedId(null) },
                    { label: DOMAIN_META[focused.control.domain].label },
                    { label: focused.control.code },
                  ]
                : [{ label: 'Programme' }]
            }
            topRight={
              <ViewToggle value={view} onChange={setView} stageLabel="Window" glass={view === 'stage'} />
            }
            lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} />}
            legend={<Legend title="Glass key" items={legendItems} collapsible />}
            bottomRight={
              <ViewAsSwitch
                options={[
                  { value: 'lead', label: 'Compliance lead' },
                  { value: 'owner', label: 'Control owner' },
                ]}
                value={viewAs}
                onChange={setViewAs}
              />
            }
            side={
              <TodayPanel
                bare
                items={todayItems}
                activeId={focusedId ?? undefined}
                onSelect={handleTodaySelect}
              />
            }
            sideCount={todayItems.length}
            stage={
              <div className="relative h-full w-full">
                <RoseWindowStage
                  programme={prog}
                  lens={lens}
                  focusedId={focusedId}
                  onSelect={(id) => setFocusedId((prev) => (prev === id ? null : id))}
                  ownerSubFilter={ownerSubFilter}
                  daysOffset={daysOffset}
                  maxDaysOffset={fw.daysToFieldwork}
                  onDaysOffsetChange={setDaysOffset}
                  fieldworkName={data?.fieldwork?.name ?? 'Fieldwork'}
                />
                {focused && (
                  <div className="absolute bottom-16 left-4 z-20 w-80 max-w-[calc(100vw-2rem)]">
                    <FloatingPanel data-testid="pane-detail">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-xs text-muted">{focused.control.code}</div>
                          <div className="text-sm font-semibold text-fg">{focused.control.title}</div>
                        </div>
                        <Badge tone={focused.readiness >= 0.8 ? 'ok' : focused.readiness >= 0.6 ? 'warn' : 'bad'}>
                          {Math.round(focused.readiness * 100)}%
                        </Badge>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2 border-t border-border pt-2 text-xs">
                        <div>
                          <div className="text-muted">Freshness</div>
                          <div className="font-mono font-medium">{Math.round(focused.freshness * 100)}%</div>
                        </div>
                        <div>
                          <div className="text-muted">P(pass)</div>
                          <div className="font-mono font-medium">{Math.round(focused.pPass * 100)}%</div>
                        </div>
                        <div>
                          <div className="text-muted">Overdue rem.</div>
                          <div className="font-mono font-medium">{focused.overdueRemediations}</div>
                        </div>
                      </div>
                      {focused.retestCapped && (
                        <div className="mt-2 text-xs text-bad-fg">
                          Capped at 60% until a clean retest of ≥ {focused.retestRequiredSample} items is logged.
                        </div>
                      )}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <Link
                          to={`/bench?control=${focused.control.id}`}
                          className="text-xs font-medium text-accent-11 underline-offset-2 hover:underline"
                        >
                          Log evidence →
                        </Link>
                        <Button size="sm" variant="ghost" onClick={() => setFocusedId(null)}>
                          Close
                        </Button>
                      </div>
                    </FloatingPanel>
                  </div>
                )}
              </div>
            }
            list={
              <div className="mx-auto max-w-6xl px-4 py-6">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Code</Th>
                        <Th>Control</Th>
                        <Th>Domain</Th>
                        <Th>Frequency</Th>
                        <Th numeric>Freshness</Th>
                        <Th numeric>P(pass)</Th>
                        <Th numeric>Overdue rem.</Th>
                        <Th numeric>Readiness</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {prog.controls.map((s) => {
                        const pct = Math.round(s.readiness * 100);
                        return (
                          <Tr key={s.control.id} data-testid={`list-row-${s.control.code}`}>
                            <Td className="font-mono font-medium">{s.control.code}</Td>
                            <Td>
                              <div className="font-medium text-fg">{s.control.title}</div>
                              {s.retestCapped && (
                                <span className="text-xs text-bad-fg">Retest cap (60%)</span>
                              )}
                            </Td>
                            <Td>{DOMAIN_META[s.control.domain].label}</Td>
                            <Td>{FREQUENCY_LABELS[s.control.frequency]}</Td>
                            <Td numeric>{Math.round(s.freshness * 100)}%</Td>
                            <Td numeric>
                              {Math.round(s.pPass * 100)}%
                              {s.usedCycleRule ? ' (cycle)' : ''}
                            </Td>
                            <Td numeric>{s.overdueRemediations}</Td>
                            <Td numeric data-readiness={pct}>
                              <Badge tone={pct >= 80 ? 'ok' : pct >= 60 ? 'warn' : 'bad'}>{pct}%</Badge>
                            </Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </div>
            }
          />
        )}
      </DataState>
    </AppShell>
  );
}
