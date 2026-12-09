import './sim.css';
export interface ToastItem {
  id: string;
  text: string;
  tone?: 'info' | 'win' | 'loss';
}
/** Short messages ("Your flush wins $48."). Dismissible; the container removes them on a timer. */
export function Toasts({
  items,
  onDismiss,
  inline,
}: {
  items: readonly ToastItem[];
  onDismiss?: (id: string) => void;
  /** In the flow (landscape: put them in the rail) instead of floating over the felt. */
  inline?: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div class={`sim-toasts${inline ? ' is-inline' : ''}`} role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} class={`sim-toast sim-toast-${t.tone ?? 'info'}`}>
          <span>{t.text}</span>
          {onDismiss ? (
            <button
              type="button"
              class="sim-toast-x"
              aria-label="Dismiss"
              onClick={() => onDismiss(t.id)}
            >
              {'×'}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
