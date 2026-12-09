import { useEffect } from 'preact/hooks';
import type { RefObject } from 'preact';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Modal sheets: focus the title on open, trap Tab, Escape cancels, focus returns on close. */
export function useSheetFocus(root: RefObject<HTMLElement>, modal: boolean, onCancel?: () => void) {
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    if (modal) root.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      if (modal && prev && document.contains(prev)) prev.focus();
    };
  }, [modal]);
  return (e: KeyboardEvent) => {
    if (e.key === 'Escape' && onCancel) {
      e.stopPropagation();
      onCancel();
      return;
    }
    if (!modal || e.key !== 'Tab' || !root.current) return;
    const els = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    );
    if (els.length === 0) return;
    const first = els[0]!;
    const last = els[els.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !root.current.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !root.current.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };
}
