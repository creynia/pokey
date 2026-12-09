import { Link } from '../components/Link';
import { OfflineLink } from '../components/OfflineLink';
import { InstallButton } from '../components/InstallButton';
import { ProgressRing } from '../components/ProgressRing';
import { useProvidedContent, useStore } from '../context';
import { dueSummary, localDay, quickPlayAction, quickPlayLine } from '../dashboard';
import { useRouteContent } from '../lazy';
import { nextLesson, overallProgress } from '../store';
import type { Settings } from '../settings';

type GameId = Settings['game'];
const PICKS: { id: GameId | 'hilo'; label: string }[] = [
  { id: 'nlhe', label: "Hold'em" },
  { id: 'plo4', label: 'PLO' },
  { id: 'plo5', label: 'PLO5' },
  { id: 'hilo', label: 'Hi-Lo' },
];
const HILO: { id: GameId; label: string }[] = [
  { id: 'plo8', label: 'PLO Hi-Lo (4 cards)' },
  { id: 'plo5-8', label: 'Big O (5 cards)' },
];
const isHilo = (g: GameId) => g === 'plo8' || g === 'plo5-8';

/** The game picker writes `settings.game`, which drives Play, charts and the deck filter. */
function GamePicker() {
  const store = useStore();
  const game = store.settings.game;
  // Open while a Hi-Lo game is current, or after tapping Hi-Lo (which selects PLO8 at once).
  const hiloOpen = isHilo(game);
  return (
    <section class="card" aria-label="Game">
      <h2>Game</h2>
      <div class="segmented" role="group" aria-label="Choose a game">
        {PICKS.map((p) => {
          const on = p.id === 'hilo' ? isHilo(game) : game === p.id;
          return (
            <button
              key={p.id}
              type="button"
              class="seg"
              aria-pressed={on}
              onClick={() => {
                if (p.id === 'hilo') {
                  if (!isHilo(game)) store.updateSettings({ game: 'plo8' });
                } else {
                  store.updateSettings({ game: p.id });
                }
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      {hiloOpen && (
        <div class="segmented" role="group" aria-label="Hi-Lo game">
          {HILO.map((h) => (
            <button
              key={h.id}
              type="button"
              class="seg"
              aria-pressed={game === h.id}
              onClick={() => store.updateSettings({ game: h.id })}
            >
              {h.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function Home() {
  // Home is in the entry chunk and paints at once; the lesson-derived bits (progress ring, the
  // next lesson) fill in when the lesson bundle arrives, in boxes that hold their size.
  const content = useRouteContent(useProvidedContent(), true);
  const store = useStore();
  const s = store.settings;
  const next = content ? nextLesson(content, store) : undefined;
  const nextL = content?.lessons.find((l) => l.id === next);
  const chapter = nextL && content?.chapters.find((c) => c.id === nextL.chapterId);
  const { done, total } = content ? overallProgress(content, store) : { done: 0, total: 0 };
  const started =
    !!content && (done > 0 || content.lessons.some((l) => store.status(l.id) === 'progress'));
  const due = dueSummary(store.flash, content, localDay());
  const action = quickPlayAction(store.play, s.game, s.stakes, store.heroStackCents(s.game));
  const recent = store.snapshot.recentCharts;
  return (
    <div class="page home">
      <section class="hero">
        {content ? (
          <ProgressRing done={done} total={total} />
        ) : (
          <span class="ring ring-skel" aria-hidden="true" />
        )}
        <div>
          <h1>pokey</h1>
          <p class="muted">
            Learn Texas Hold&apos;em and Omaha: lessons, odds charts, flashcards and a practice
            table. Nothing here costs real money.
          </p>
        </div>
      </section>

      <GamePicker />

      <section class="card" aria-label="Continue learning">
        <h2>{started ? 'Continue learning' : 'Start learning'}</h2>
        {!content ? (
          // Same boxes as the loaded card (a line of text and the big button), so the card keeps
          // its height when the lesson list arrives and nothing below it jumps.
          <div aria-hidden="true" class="continue-skel">
            <p class="muted">&nbsp;</p>
            <span class="btn btn-big">Start: a lesson title that is long enough to wrap</span>
          </div>
        ) : nextL ? (
          <>
            <p class="muted">
              {chapter?.title} · {nextL.minutes} min · {done}/{total} lessons done
            </p>
            <Link to={`/learn/${nextL.id}`} class="btn btn-big">
              {started ? 'Continue' : 'Start'}: {nextL.title}
            </Link>
          </>
        ) : total > 0 ? (
          <p>All lessons complete. Head to the practice table.</p>
        ) : (
          <p>No lessons yet.</p>
        )}
      </section>

      <section class="card" aria-label="Cards due today">
        <h2>Cards due today</h2>
        {due.due + due.fresh > 0 ? (
          <>
            <p>
              <strong>{due.due} due</strong> · {due.fresh} new
              {due.streak > 0 && <span class="muted"> · {due.streak}-day streak</span>}
            </p>
            <Link to="/practice/cards/study" class="btn">
              Study cards
            </Link>
          </>
        ) : (
          <>
            <p>
              <strong>All caught up.</strong>
              {due.streak > 0 && <span class="muted"> {due.streak}-day streak.</span>}
            </p>
            <Link to="/practice/cards" class="btn btn-ghost">
              Pick a deck
            </Link>
          </>
        )}
      </section>

      <section class="card" aria-label="Quick play">
        <h2>Quick play</h2>
        <p class="muted" data-testid="quick-play-line">
          {quickPlayLine(store.play, s.game, s.stakes)}
        </p>
        <Link to={action.to} class="btn">
          {action.label}
        </Link>
      </section>

      <section class="card" aria-label="Charts">
        <h2>Charts</h2>
        {recent.length > 0 && (
          <ul class="plain chips">
            {recent.slice(0, 2).map((id) => (
              <li key={id}>
                <Link to={`/practice/charts/${id}`} class="seg">
                  {content?.charts[id]?.title ?? id}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to="/practice/charts" class="btn btn-ghost">
          All charts
        </Link>
      </section>

      <div class="home-foot">
        <InstallButton />
        <OfflineLink />
        <p>
          <Link to="/play/history" class="inline-link">
            Last hands and replay
          </Link>
        </p>
      </div>
    </div>
  );
}
