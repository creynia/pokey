import type { SimulatorProps } from './types';

/** WP0 placeholder card. The integration WP replaces it with the real container. */
export function Simulator({ scene, settings }: SimulatorProps) {
  return (
    <section
      class="sim-placeholder"
      data-testid="simulator"
      aria-label="Table"
      data-game={scene?.game ?? settings.game}
    >
      <p>The table is coming soon.</p>
    </section>
  );
}
