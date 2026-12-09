import '../styles/study.css';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { ChartBlockData } from '../../content/types';
import { loadChartDef } from '../../sim/charts/lazy';
import type { ChartCell, ChartData, ChartDef, Exactness } from '../../sim/charts/types';
import type { GameId } from '../../sim/engine/types';
import { GAMES } from '../../sim/engine/games';
import { InlineText } from './Cards';
import { ChartLoadFailed } from './ChartLoadFailed';
import { CHARTS_WITH_TOOLS } from './chartToolIds';

/** Charts that are models (stated assumptions), not counts or simulations. */
const MODEL_CHARTS = new Set(['rake-cost', 'variance']);
const RANKS = 'AKQJT98765432';

function gridLabel(r: number, c: number): string {
  const a = RANKS[r]!;
  const b = RANKS[c]!;
  return r === c ? a + b : r < c ? `${a}${b}s` : `${b}${a}o`;
}

export function ExactBadge({ exactness, model }: { exactness: Exactness; model?: boolean }) {
  if (model) return <span class="badge badge-model">Model: stated assumptions</span>;
  return exactness.exact ? (
    <span class="badge badge-exact">Exact</span>
  ) : (
    <span class="badge badge-sim">Simulated, n = {exactness.samples.toLocaleString('en-US')}</span>
  );
}

function CellText({ cell }: { cell: ChartCell }) {
  return cell.text.includes('{{') ? <InlineText text={cell.text} /> : <>{cell.text}</>;
}

function Table({ data }: { data: Extract<ChartData, { kind: 'table' }> }) {
  return (
    <div class="chart-scroll" tabIndex={0} role="region" aria-label="Chart table, scrolls sideways">
      <table class="chart-table">
        <thead>
          <tr>
            {data.columns.map((c, i) => (
              <th key={i} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) =>
                ci === 0 ? (
                  <th key={ci} scope="row" class={cell.tone ? `tone-${cell.tone}` : undefined}>
                    <CellText cell={cell} />
                  </th>
                ) : (
                  <td
                    key={ci}
                    class={cell.tone ? `tone-${cell.tone}` : undefined}
                    aria-label={cell.label}
                  >
                    <CellText cell={cell} />
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Grid({
  data,
  highlight,
}: {
  data: Extract<ChartData, { kind: 'grid13' }>;
  highlight: ReadonlySet<string>;
}) {
  const [sel, setSel] = useState<string | null>([...highlight][0] ?? null);
  const cell = sel ? data.cells[sel] : undefined;
  return (
    <div class="grid13-wrap">
      <div class="grid13" role="group" aria-label="13 by 13 starting hand grid">
        <span class="g13-corner" aria-hidden="true" />
        {[...RANKS].map((r) => (
          <span key={`c${r}`} class="g13-head" aria-hidden="true">
            {r}
          </span>
        ))}
        {[...RANKS].map((rr, r) => [
          <span key={`r${rr}`} class="g13-head" aria-hidden="true">
            {rr}
          </span>,
          ...[...RANKS].map((_, c) => {
            const l = gridLabel(r, c);
            const x = data.cells[l];
            return (
              <button
                key={l}
                type="button"
                class={`g13-cell tone-${x?.tone ?? 'none'}${highlight.has(l) ? ' g13-hl' : ''}${sel === l ? ' g13-sel' : ''}`}
                aria-label={x?.label ?? l}
                aria-pressed={sel === l}
                data-hand={l}
                onClick={() => setSel(l)}
              >
                {x?.text}
              </button>
            );
          }),
        ])}
      </div>
      <ul class="g13-legend" aria-label="Legend">
        {data.legend.map((l) => (
          <li key={l.tone}>
            <span class={`g13-key tone-${l.tone}`} aria-hidden="true" /> {l.label}
          </li>
        ))}
      </ul>
      <p class="g13-detail" role="status" aria-live="polite">
        {cell ? (
          <>
            <strong>{sel}</strong>: {cell.label ?? cell.text}
          </>
        ) : (
          'Tap a square for the hand and what to do with it.'
        )}
      </p>
    </div>
  );
}

export interface ChartViewProps {
  chart: ChartBlockData;
  /** Called when the reader changes the game or a parameter (the chart screen mirrors it in the URL). */
  onChange?: (next: { game: GameId; params: Record<string, string> }) => void;
  /** Hide the selectors (lesson blocks that pin a game and parameters). */
  fixed?: boolean;
  /** Show the calculator that goes with the chart (the chart screen; lessons leave it out). */
  tools?: boolean;
}

/**
 * One chart: selectors, the table or 13x13 grid, an Exact / Simulated badge and the footnote.
 * Used by the lesson `chart` block and by `#/practice/charts/:chartId`.
 */
type ToolComponent = typeof import('./ChartTools').ChartTool;
/** The calculators (and the PLO points math behind them) load only for charts that have one. */
function LazyTool({ id, game }: { id: string; game: GameId }) {
  const [Tool, setTool] = useState<ToolComponent | null>(null);
  useEffect(() => {
    let live = true;
    void import('./ChartTools').then((m) => live && setTool(() => m.ChartTool));
    return () => {
      live = false;
    };
  }, []);
  return Tool ? <Tool id={id} game={game} /> : null;
}

export function ChartView(props: ChartViewProps) {
  // undefined: still loading; null: no such chart
  const [def, setDef] = useState<ChartDef | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const id = props.chart.id;
  useEffect(() => {
    let live = true;
    setDef(undefined);
    setFailed(false);
    loadChartDef(id).then(
      (d) => live && setDef(d ?? null),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [id, attempt]);
  if (failed) return <ChartLoadFailed id={id} onRetry={() => setAttempt((n) => n + 1)} />;
  if (def === undefined)
    return (
      <div
        class="chart-view"
        data-testid="chart-view"
        data-chart={id}
        aria-busy="true"
        style={{ minHeight: '14rem' }}
      >
        <p class="muted">Loading chart…</p>
      </div>
    );
  return <LoadedChart key={id} def={def} {...props} />;
}

function LoadedChart({
  def,
  chart,
  onChange,
  fixed,
  tools,
}: ChartViewProps & { def: ChartDef | null }) {
  const [game, setGame] = useState<GameId>(
    def && chart.game && def.games.includes(chart.game) ? chart.game : (def?.games[0] ?? 'nlhe'),
  );
  const [params, setParams] = useState<Record<string, string>>(chart.params ?? {});
  const g = def && def.games.includes(game) ? game : (def?.games[0] ?? 'nlhe');
  const resolved = useMemo(() => {
    const p: Record<string, string> = {};
    for (const x of def?.params ?? []) {
      const v = params[x.id];
      p[x.id] = v && x.values.some((o) => o.id === v) ? v : x.default;
    }
    return p;
  }, [def, params]);
  const data = useMemo(() => def?.data(g, resolved), [def, g, resolved]);
  const highlight = useMemo(() => new Set(chart.highlight ?? []), [chart.highlight]);
  if (!def || !data) {
    return (
      <div class="chart-view" data-testid="chart-view" data-chart={chart.id}>
        <p class="muted">Unknown chart &ldquo;{chart.id}&rdquo;.</p>
      </div>
    );
  }
  const change = (ng: GameId, np: Record<string, string>) => {
    setGame(ng);
    setParams(np);
    onChange?.({ game: ng, params: np });
  };
  return (
    <div class="chart-view" data-testid="chart-view" data-chart={chart.id} data-game={g}>
      {!fixed && def.games.length > 1 && (
        <div class="segmented" role="group" aria-label="Game">
          {def.games.map((x) => (
            <button
              key={x}
              type="button"
              class="seg"
              aria-pressed={x === g}
              onClick={() => change(x, resolved)}
            >
              {GAMES[x].short}
            </button>
          ))}
        </div>
      )}
      {!fixed &&
        def.params?.map((p) => (
          <div key={p.id} class="segmented" role="group" aria-label={p.label}>
            {p.values.map((v) => (
              <button
                key={v.id}
                type="button"
                class="seg"
                aria-pressed={resolved[p.id] === v.id}
                onClick={() => change(g, { ...resolved, [p.id]: v.id })}
              >
                {v.label}
              </button>
            ))}
          </div>
        ))}
      <p class="chart-badge">
        <ExactBadge exactness={data.exactness} model={MODEL_CHARTS.has(chart.id)} />
      </p>
      {data.kind === 'table' ? (
        <Table data={data} />
      ) : (
        <Grid key={`${chart.id}-${g}`} data={data} highlight={highlight} />
      )}
      {data.note && <p class="chart-note muted">{data.note}</p>}
      {tools && CHARTS_WITH_TOOLS.has(chart.id) && <LazyTool id={chart.id} game={g} />}
    </div>
  );
}
