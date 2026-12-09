import { useEffect, useMemo, useState } from 'preact/hooks';
import type { DeckBlockData } from '../../content/types';
import type { FlashAnswer, FlashCard } from '../../sim/flash/types';
import { useContent, useStore } from '../context';
import { localDay } from '../dashboard';
import { Cards, InlineText } from './Cards';
import { Link } from './Link';

/** The correct answer as plain text, for the ungraded sample cards. */
export function answerText(a: FlashAnswer): string {
  switch (a.kind) {
    case 'choice':
      return a.choices[a.answer] ?? '';
    case 'multi':
      return a.answers.map((i) => a.choices[i]).join(', ');
    case 'order':
      return a.order.map((i) => a.items[i]).join(' > ');
    case 'number':
      return `${a.answer}${a.unit ? ` ${a.unit}` : ''}`;
    case 'reveal':
      return a.back;
  }
}

type FlashModule = typeof import('../../sim/flash');

/** `count` cards from a generated deck, from a fixed seed. */
function generatedSamples(flash: FlashModule, id: string, count: number): FlashCard[] {
  const gen = flash.getDeckGenerator(id);
  if (!gen) return [];
  return gen
    .sample(1, count)
    .map((code) => {
      try {
        return gen.card(code);
      } catch {
        return undefined;
      }
    })
    .filter((c): c is FlashCard => c !== undefined);
}

function SampleCard({ card }: { card: FlashCard }) {
  const [shown, setShown] = useState(false);
  const holes = card.prompt.hole ?? [];
  return (
    <li class="deck-sample" data-testid="deck-sample">
      <p>
        <InlineText text={card.prompt.text} />
      </p>
      {(holes.length > 0 || card.prompt.board) && (
        <p>
          {holes.map((h, i) => (
            <Cards key={i} cards={h} />
          ))}
          {card.prompt.board && <Cards cards={card.prompt.board} />}
        </p>
      )}
      {shown ? (
        <p class="deck-answer">
          <strong>Answer:</strong> <InlineText text={answerText(card.answer)} />.{' '}
          <InlineText text={card.explain} />
        </p>
      ) : (
        <button type="button" class="btn btn-ghost" onClick={() => setShown(true)}>
          Show answer
        </button>
      )}
    </li>
  );
}

/**
 * A lesson's ```deck block: a "Practise: <deck> (n due)" card that opens the study session, plus
 * `embed` sample cards that are neither graded nor stored (architecture.md §3.4).
 */
export function DeckBlock({ deck }: { deck: DeckBlockData }) {
  const content = useContent();
  const store = useStore();
  const copy = content.decks[deck.id];
  const today = localDay();
  const due = Object.values(store.flash.decks[deck.id]?.items ?? {}).filter(
    (i) => i.due <= today,
  ).length;
  const staticDeck = content.staticDecks[deck.id];
  // Static decks are in the content already; generated ones load the flash module after the
  // lesson has painted, so the generators stay off the lesson's critical path.
  const [generated, setGenerated] = useState<FlashCard[]>([]);
  useEffect(() => {
    if (!deck.embed || staticDeck) return;
    let live = true;
    import('../../sim/flash').then(
      (m) => live && setGenerated(generatedSamples(m, deck.id, deck.embed ?? 0)),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [deck.id, deck.embed, staticDeck]);
  const samples = useMemo(
    () => (staticDeck ? staticDeck.slice(0, deck.embed ?? 0) : generated),
    [staticDeck, deck.embed, generated],
  );
  return (
    <section class="card practise deck-block" aria-label="Practise" data-testid="deck-block">
      <h2>Practise</h2>
      {samples.length > 0 && (
        <>
          <p class="muted">Try a few. These are not graded or saved.</p>
          <ol class="deck-samples">
            {samples.map((c) => (
              <SampleCard key={c.code} card={c} />
            ))}
          </ol>
        </>
      )}
      <Link to={`/practice/cards/study?deck=${deck.id}`} class="practise-link">
        Practise: {copy?.title ?? deck.id} ({due} due)
      </Link>
    </section>
  );
}
