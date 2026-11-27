import { useMemo } from 'react';
import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import { DOMAIN_META } from '../domain/config';
import type { ControlScore, ProgrammeScore } from '../domain/readiness';
import { DOMAINS, type ControlDomain } from '../model';

export type WindowLens = 'readiness' | 'freshness' | 'pPass' | 'domain' | 'remediation';

interface Props {
  programme: ProgrammeScore;
  lens: WindowLens;
  focusedId: string | null;
  onSelect: (id: string) => void;
  ownerSubFilter: string | null;
  daysOffset: number;
  maxDaysOffset: number;
  onDaysOffsetChange: (days: number) => void;
  fieldworkName: string;
}

const DOMAIN_HUES: Record<ControlDomain, { light: string; dark: string; dust: string }> = {
  access: { light: '#b8324a', dark: '#d94862', dust: '#7c6f71' },
  change: { light: '#c97a2b', dark: '#e39b47', dust: '#83786c' },
  data: { light: '#9e4770', dark: '#c4638f', dust: '#7a6e74' },
  vendor: { light: '#b35c37', dark: '#d67c54', dust: '#7f736d' },
  continuity: { light: '#4e6b8a', dark: '#6d91b8', dust: '#6e767f' },
  security: { light: '#8a3b52', dark: '#b85470', dust: '#786c70' },
};

function polar(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function annularSectorPath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const [x1, y1] = polar(cx, cy, rOuter, startDeg);
  const [x2, y2] = polar(cx, cy, rOuter, endDeg);
  const [x3, y3] = polar(cx, cy, rInner, endDeg);
  const [x4, y4] = polar(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function crackPath(cx: number, cy: number, rInner: number, rOuter: number, midDeg: number): string {
  const [sx, sy] = polar(cx, cy, rInner + 4, midDeg - 2);
  const [m1x, m1y] = polar(cx, cy, rInner + (rOuter - rInner) * 0.36, midDeg + 3.5);
  const [m2x, m2y] = polar(cx, cy, rInner + (rOuter - rInner) * 0.68, midDeg - 3);
  const [ex, ey] = polar(cx, cy, rOuter - 4, midDeg + 1.5);
  return `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${m1x.toFixed(1)} ${m1y.toFixed(1)} L ${m2x.toFixed(1)} ${m2y.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`;
}

function paneMetric(score: ControlScore, lens: WindowLens): number {
  switch (lens) {
    case 'freshness':
      return score.freshness;
    case 'pPass':
      return score.pPass;
    case 'remediation':
      return score.openRemediations === 0 ? 1 : Math.max(0.15, 1 - 0.35 * score.openRemediations);
    case 'domain':
    case 'readiness':
    default:
      return score.readiness;
  }
}

export function RoseWindowStage({
  programme,
  lens,
  focusedId,
  onSelect,
  ownerSubFilter,
  daysOffset,
  maxDaysOffset,
  onDaysOffsetChange,
  fieldworkName,
}: Props) {
  const theme = useThemeColors();
  const reducedMotion = useReducedMotion();
  const isDark = theme.dark;

  const cx = 320;
  const cy = 278;
  const outerR = 224;
  const midR = 148;
  const innerR = 76;

  const panes = useMemo(() => {
    const result: Array<{
      score: ControlScore;
      path: string;
      crack: string | null;
      labelPos: [number, number];
      midDeg: number;
      rMid: number;
    }> = [];

    for (const domain of DOMAINS) {
      const meta = DOMAIN_META[domain];
      const petalStart = meta.angleDeg - 28;
      const petalSpan = 56;
      const items = programme.controls.filter((s) => s.control.domain === domain);
      const innerItems = items.slice(0, Math.ceil(items.length / 2));
      const outerItems = items.slice(Math.ceil(items.length / 2));

      const layoutRing = (ringItems: ControlScore[], r0: number, r1: number) => {
        const totalW = ringItems.reduce((s, x) => s + x.control.weight, 0) || 1;
        let cursor = petalStart + 1.5;
        const usableSpan = petalSpan - 3;
        for (const sc of ringItems) {
          const span = (sc.control.weight / totalW) * usableSpan;
          const start = cursor + 0.6;
          const end = cursor + span - 0.6;
          const mid = (start + end) / 2;
          const rMid = (r0 + r1) / 2;
          result.push({
            score: sc,
            path: annularSectorPath(cx, cy, r0, r1, start, end),
            crack: sc.retestCapped || sc.pooledExceptions > 0 ? crackPath(cx, cy, r0, r1, mid) : null,
            labelPos: polar(cx, cy, rMid, mid),
            midDeg: mid,
            rMid,
          });
          cursor += span;
        }
      };

      layoutRing(innerItems, innerR + 4, midR - 3);
      layoutRing(outerItems, midR + 3, outerR - 14);
    }
    return result;
  }, [programme.controls]);

  const stoneOuter = isDark ? '#1c191d' : '#e6dfd5';
  const stoneMid = isDark ? '#272228' : '#d8cfc2';
  const stoneStroke = isDark ? '#3a333c' : '#b7ab9a';
  const leadColor = isDark ? '#121014' : '#2c2623';
  const floorBg = isDark ? '#151317' : '#dfd7cb';
  const overallPct = Math.round(programme.overall * 100);
  const poolRx = 75 + programme.overall * 175;
  const poolRy = 14 + programme.overall * 24;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center px-3 pb-20 pt-14 md:w-[calc(100%-var(--side-w,0px))] md:pb-16">
      <svg
        viewBox="0 0 640 600"
        className="h-full max-h-[640px] w-full max-w-[680px] select-none"
        role="img"
        aria-label={`Rose window audit readiness: ${overallPct}% overall across ${programme.controls.length} controls`}
        data-testid="rose-window-svg"
      >
        <defs>
          <radialGradient id="rw-backlight" cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor={isDark ? '#f5b952' : '#fff3cf'} stopOpacity={0.35 + programme.overall * 0.45} />
            <stop offset="55%" stopColor={isDark ? '#c4455e' : '#e8a45c'} stopOpacity={0.18 + programme.overall * 0.22} />
            <stop offset="100%" stopColor={isDark ? '#161218' : '#efe9df'} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rw-floor-pool" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isDark ? '#f5be5b' : '#e3983b'} stopOpacity={0.15 + programme.overall * 0.45} />
            <stop offset="55%" stopColor={isDark ? '#b8324a' : '#c4455e'} stopOpacity={0.1 + programme.overall * 0.28} />
            <stop offset="100%" stopColor={floorBg} stopOpacity="0" />
          </radialGradient>
          <pattern id="rw-dust" width="6" height="6" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="0.8" fill={isDark ? '#d6cfc7' : '#5c534a'} opacity="0.28" />
            <circle cx="5" cy="5" r="0.6" fill={isDark ? '#d6cfc7' : '#5c534a'} opacity="0.22" />
          </pattern>
        </defs>

        {/* Cathedral stone floor & pool of coloured light */}
        <ellipse cx={cx} cy={550} rx={270} ry={40} fill={floorBg} opacity={isDark ? 0.65 : 0.75} />
        <ellipse
          cx={cx}
          cy={550}
          rx={poolRx}
          ry={poolRy}
          fill="url(#rw-floor-pool)"
          style={{ transition: reducedMotion ? undefined : 'all 320ms ease-out' }}
          data-testid="light-pool"
        />

        {/* Ambient sunlight behind window */}
        <circle cx={cx} cy={cy} r={outerR + 28} fill="url(#rw-backlight)" />

        {/* Carved stone surround */}
        <circle cx={cx} cy={cy} r={outerR + 14} fill={stoneOuter} stroke={stoneStroke} strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r={outerR} fill={stoneMid} stroke={stoneStroke} strokeWidth="1.5" />

        {/* Six petal radial stone mullions & domain labels */}
        {DOMAINS.map((domain) => {
          const meta = DOMAIN_META[domain];
          const [x1, y1] = polar(cx, cy, innerR, meta.angleDeg - 30);
          const [x2, y2] = polar(cx, cy, outerR, meta.angleDeg - 30);
          const [lx, ly] = polar(cx, cy, outerR + 7, meta.angleDeg);
          const domStat = programme.byDomain[domain];
          return (
            <g key={domain}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stoneStroke} strokeWidth="4" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fontWeight="600"
                letterSpacing="0.08em"
                fill={isDark ? '#cfc6bc' : '#4a4139'}
              >
                {meta.short} {Math.round(domStat.readiness * 100)}%
              </text>
            </g>
          );
        })}

        {/* Stained-glass control panes */}
        {panes.map(({ score, path, crack, labelPos }) => {
          const metric = paneMetric(score, lens);
          const brightnessPct = Math.round(score.readiness * 100);
          const isFocused = focusedId === score.control.id;
          const dimmedByOwner = ownerSubFilter !== null && score.control.createdBy !== ownerSubFilter;
          const hue = DOMAIN_HUES[score.control.domain];

          let fill: string;
          if (lens === 'domain') {
            fill = isDark ? hue.dark : hue.light;
          } else if (score.stale && lens !== 'pPass') {
            fill = hue.dust;
          } else if (metric >= 0.8) {
            fill = isDark ? '#e6a83e' : '#d68c24';
          } else if (metric >= 0.6) {
            fill = isDark ? '#c45b47' : '#b84c3a';
          } else {
            fill = isDark ? '#7a2b3d' : '#8c283e';
          }

          const fillOpacity = dimmedByOwner
            ? 0.16
            : Math.max(0.28, Math.min(0.96, 0.25 + metric * 0.72));

          return (
            <g
              key={score.control.id}
              onClick={() => onSelect(score.control.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(score.control.id);
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${score.control.code} ${score.control.title}, readiness ${brightnessPct}%`}
              data-testid={`pane-${score.control.code}`}
              data-brightness={brightnessPct}
              className="cursor-pointer outline-none"
            >
              <path
                d={path}
                fill={fill}
                fillOpacity={fillOpacity}
                stroke={isFocused ? (isDark ? '#fff5d6' : '#1b1410') : leadColor}
                strokeWidth={isFocused ? 3.2 : 1.8}
                style={{ transition: reducedMotion ? undefined : 'fill-opacity 240ms ease, fill 240ms ease' }}
              />
              {score.stale && !dimmedByOwner && (
                <path d={path} fill="url(#rw-dust)" pointerEvents="none" />
              )}
              {crack && !dimmedByOwner && (
                <path
                  d={crack}
                  fill="none"
                  stroke={isDark ? '#1a1114' : '#24181a'}
                  strokeWidth={score.retestCapped ? 2.2 : 1.2}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              )}
              <text
                x={labelPos[0]}
                y={labelPos[1]}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="8"
                fontWeight="600"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fill={isDark ? '#faf4ec' : '#1f1814'}
                opacity={dimmedByOwner ? 0.25 : 0.9}
                pointerEvents="none"
              >
                {score.control.code.split('-')[1]}
              </text>
            </g>
          );
        })}

        {/* Inner tracery ring */}
        <circle cx={cx} cy={cy} r={midR} fill="none" stroke={leadColor} strokeWidth="2.5" pointerEvents="none" />
        <circle cx={cx} cy={cy} r={outerR - 14} fill="none" stroke={leadColor} strokeWidth="2.5" pointerEvents="none" />

        {/* Central oculus */}
        <circle cx={cx} cy={cy} r={innerR} fill={stoneOuter} stroke={stoneStroke} strokeWidth="3" />
        <circle cx={cx} cy={cy} r={innerR - 6} fill={isDark ? '#1b161c' : '#f7f2ea'} stroke={leadColor} strokeWidth="1.5" />
        <text
          x={cx}
          y={cy - 12}
          textAnchor="middle"
          fontSize="30"
          fontWeight="700"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fill={isDark ? '#f8e6c8' : '#2b1f1a'}
          data-testid="overall-readiness"
        >
          {overallPct}%
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          letterSpacing="0.08em"
          fill={isDark ? '#b5a99d' : '#6b5e54'}
        >
          READINESS
        </text>
        {programme.weakest && (
          <text
            x={cx}
            y={cy + 28}
            textAnchor="middle"
            fontSize="9"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
            fill={isDark ? '#e68c9a' : '#9e263c'}
          >
            Weakest: {programme.weakest.control.code} ({Math.round(programme.weakest.readiness * 100)}%)
          </text>
        )}
      </svg>

      {/* Time-to-fieldwork scrubber */}
      <div className="mt-1 flex w-full max-w-md items-center gap-3 rounded-xl border border-border bg-surface/90 px-4 py-2 backdrop-blur">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-fg">
              {daysOffset === 0 ? 'Today' : `+${daysOffset}d (${programme.asOf})`}
            </span>
            <span className="font-mono text-muted">
              {fieldworkName} (+{maxDaysOffset}d)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, maxDaysOffset)}
            value={daysOffset}
            onChange={(e) => onDaysOffsetChange(Number(e.target.value))}
            aria-label="Scrub time to fieldwork"
            data-testid="fieldwork-slider"
            className="mt-1.5 h-2 w-full cursor-pointer accent-accent-9"
          />
        </div>
      </div>
    </div>
  );
}
