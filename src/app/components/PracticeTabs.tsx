import { useEffect } from 'preact/hooks';
import { useStore } from '../context';
import { Link } from './Link';

export type PracticeTab = 'charts' | 'cards';

/** The Practice sub-tabs: Charts | Flashcards (architecture.md §3.1). Two 44 px links. */
export function PracticeTabs({ active }: { active: PracticeTab }) {
  const store = useStore();
  // Remember the last sub-tab so `#/practice` returns to it.
  useEffect(() => {
    if (store.settings.practiceTab !== active) store.updateSettings({ practiceTab: active });
  }, [active, store]);
  return (
    <div class="segmented" role="tablist" aria-label="Practice">
      <Link
        to="/practice/charts"
        role="tab"
        class="seg"
        aria-selected={active === 'charts'}
        aria-current={active === 'charts' ? 'page' : undefined}
      >
        Charts
      </Link>
      <Link
        to="/practice/cards"
        role="tab"
        class="seg"
        aria-selected={active === 'cards'}
        aria-current={active === 'cards' ? 'page' : undefined}
      >
        Flashcards
      </Link>
    </div>
  );
}
