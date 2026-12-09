import { LOAD_FAILED, LOAD_FAILED_HELP } from '../lazy';

/**
 * Shown when a chart's code could not be fetched. Browsers remember a failed dynamic import of the
 * same URL, so Retry reloads the page (the hash keeps the chart), like the route screens do.
 */
export function ChartLoadFailed({ id }: { id: string }) {
  return (
    <div class="chart-view chart-failed" data-testid="chart-failed" data-chart={id} role="alert">
      <p>
        <strong>{LOAD_FAILED}</strong>
      </p>
      <p class="muted">{LOAD_FAILED_HELP}</p>
      <button type="button" class="btn" onClick={() => location.reload()}>
        Retry
      </button>
    </div>
  );
}
