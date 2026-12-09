import { LOAD_FAILED, LOAD_FAILED_HELP } from '../lazy';

/** Shown when a chart's code could not be fetched; Retry tries again (the cache is cleared). */
export function ChartLoadFailed({ id, onRetry }: { id: string; onRetry: () => void }) {
  return (
    <div class="chart-view chart-failed" data-testid="chart-failed" data-chart={id} role="alert">
      <p>
        <strong>{LOAD_FAILED}</strong>
      </p>
      <p class="muted">{LOAD_FAILED_HELP}</p>
      <button type="button" class="btn" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
