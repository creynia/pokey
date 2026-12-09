// 13x13 heat grid of an opponent's likely starting hands. Convention (the math WP's `grid`):
// index = row * 13 + col with row/col 0 = ace down to 12 = deuce; pairs on the diagonal, suited
// above it (col > row), offsuit below. Weights are relative; the strongest cell is full colour.
const RANKS = 'AKQJT98765432';

export function cellName(row: number, col: number): string {
  const a = RANKS[Math.min(row, col)]!;
  const b = RANKS[Math.max(row, col)]!;
  return row === col ? `${a}${a}` : `${a}${b}${col > row ? 's' : 'o'}`;
}

export function RangeGrid({ grid, label }: { grid: Float64Array; label: string }) {
  let max = 0;
  for (let i = 0; i < 169; i++) max = Math.max(max, grid[i] ?? 0);
  const cells: preact.JSX.Element[] = [];
  for (let r = 0; r < 13; r++)
    for (let c = 0; c < 13; c++) {
      const w = grid[r * 13 + c] ?? 0;
      const a = max > 0 ? w / max : 0;
      cells.push(
        <span
          key={`${r}-${c}`}
          class={`sim-rg-cell${r === c ? ' is-pair' : c > r ? ' is-suited' : ''}${a > 0 ? ' is-on' : ''}`}
          style={`--a:${a.toFixed(2)}`}
          title={`${cellName(r, c)}: ${Math.round(a * 100)}% of the top weight`}
        >
          {a > 0.5 ? cellName(r, c).slice(0, r === c ? 2 : 2) : ''}
        </span>,
      );
    }
  return (
    <div class="sim-rg" role="img" aria-label={label}>
      <div class="sim-rg-grid">{cells}</div>
    </div>
  );
}
