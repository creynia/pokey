import { useEffect } from 'preact/hooks';
import { deckSources, dueCountFromState, localDay } from '../../sim/flash';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';

/**
 * `#/practice` goes to the sub-tab used last. With no history it opens Flashcards when cards are
 * due (the Leitner review is the thing that expires), else Charts.
 */
export function Practice() {
  const store = useStore();
  const last = store.settings.practiceTab;
  // the static decks' due cards count towards the default tab, so load them when it is needed
  const content = useRouteContent(useProvidedContent(), last === undefined);
  const tab =
    last ??
    (dueCountFromState(store.flash, localDay(), deckSources(content?.staticDecks)).due > 0
      ? 'cards'
      : 'charts');
  const ready = last !== undefined || !!content;
  useEffect(() => {
    if (ready) location.replace(`#/practice/${tab}`);
  }, [tab, ready]);
  return (
    <div class="page">
      <h1>Practice</h1>
    </div>
  );
}
