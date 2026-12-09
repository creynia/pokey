import './sim.css';
// Page layout of the table: portrait stacks status, felt, hero cards, actions and sizing; landscape
// puts the felt left and a 284 px rail (actions, sizing, advice, steps) right. Slots in, no state.
import { useEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { LayoutId } from './layouts';

/** `auto` follows the viewport: landscape when wider than tall and short (a phone on its side). */
export function useLayout(pref: 'auto' | LayoutId = 'auto'): LayoutId {
  const calc = (): LayoutId =>
    pref !== 'auto'
      ? pref
      : typeof window !== 'undefined' &&
          window.innerWidth > window.innerHeight &&
          window.innerHeight <= 520
        ? 'landscape'
        : 'portrait';
  const [v, setV] = useState<LayoutId>(calc);
  useEffect(() => {
    const on = () => setV(calc());
    on();
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, [pref]);
  return v;
}

export interface TableFrameProps {
  layout: LayoutId;
  status?: ComponentChildren;
  felt: ComponentChildren;
  /** Portrait: the hero's card row under the felt. */
  hero?: ComponentChildren;
  actions: ComponentChildren;
  sizing?: ComponentChildren;
  /** Lesson step panel: above the felt in portrait (visible without scrolling), in the rail in landscape. */
  steps?: ComponentChildren;
  /** Landscape rail extras: compact advice, step panel, toasts. */
  rail?: ComponentChildren;
  /** Overlays (the advice sheet, toasts). */
  children?: ComponentChildren;
}

export function TableFrame({
  layout,
  status,
  felt,
  hero,
  actions,
  sizing,
  steps,
  rail,
  children,
}: TableFrameProps) {
  if (layout === 'landscape')
    return (
      <div class="sim-table sim-table-landscape" data-layout="landscape">
        <div class="sim-table-felt">{felt}</div>
        <aside class="sim-rail" aria-label="Controls">
          {status}
          <div class="sim-rail-actions">{actions}</div>
          {sizing}
          <div class="sim-rail-body">
            {steps}
            {rail}
          </div>
          {children}
        </aside>
      </div>
    );
  return (
    <div class={`sim-table sim-table-portrait${steps ? ' has-steps' : ''}`} data-layout="portrait">
      {status}
      {steps}
      <div class="sim-table-felt">{felt}</div>
      {hero}
      {actions}
      {sizing}
      {rail}
      {children}
    </div>
  );
}
