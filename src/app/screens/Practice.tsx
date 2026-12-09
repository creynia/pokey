import { useEffect } from 'preact/hooks';
import { deckSources, dueCountFromState, localDay } from '../../sim/flash';
import { useStore } from '../context';

/**
 * `#/practice` goes to the sub-tab used last. With no history it opens Flashcards when cards are
 * due (the Leitner review is the thing that expires), else Charts.
 */
export function Practice() {
  const store = useStore();
  const last = store.settings.practiceTab;
  const tab =
    last ??
    (dueCountFromState(store.flash, localDay(), deckSources()).due > 0 ? 'cards' : 'charts');
  useEffect(() => {
    location.replace(`#/practice/${tab}`);
  }, [tab]);
  return (
    <div class="page">
      <h1>Practice</h1>
    </div>
  );
}
