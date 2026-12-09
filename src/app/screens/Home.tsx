import { Link } from '../components/Link';
import { OfflineLink } from '../components/OfflineLink';
import { ProgressRing } from '../components/ProgressRing';
import { useProvidedContent, useStore } from '../context';
import { useRouteContent } from '../lazy';
import { nextLesson, overallProgress } from '../store';

/** WP0 Home: the app WP turns it into the dashboard of architecture.md §3.1. */
export function Home() {
  // Home is in the entry chunk and paints at once; the lesson-derived bits (progress ring, the
  // next lesson) fill in when the lesson bundle arrives, in boxes that hold their size.
  const content = useRouteContent(useProvidedContent(), true);
  const store = useStore();
  const next = content ? nextLesson(content, store) : undefined;
  const nextL = content?.lessons.find((l) => l.id === next);
  const { done, total } = content ? overallProgress(content, store) : { done: 0, total: 0 };
  const started =
    !!content && (done > 0 || content.lessons.some((l) => store.status(l.id) === 'progress'));
  return (
    <div class="page">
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
      {!content ? (
        <div class="skel-block" aria-hidden="true" />
      ) : nextL ? (
        <Link to={`/learn/${nextL.id}`} class="btn btn-big">
          {started ? 'Continue' : 'Start'}: {nextL.title}
        </Link>
      ) : total > 0 ? (
        <p class="card">All lessons complete. Head to the practice table.</p>
      ) : (
        <p class="card">No lessons yet.</p>
      )}
      <div class="grid">
        <Link to="/learn" class="card tile">
          <strong>Learn</strong>
          <span class="muted">All lessons, by chapter</span>
        </Link>
        <Link to="/practice/charts" class="card tile">
          <strong>Charts</strong>
          <span class="muted">Odds, outs and preflop ranges</span>
        </Link>
        <Link to="/practice/cards" class="card tile">
          <strong>Flashcards</strong>
          <span class="muted">Learn hands with spaced repetition</span>
        </Link>
        <Link to="/play" class="card tile">
          <strong>Play</strong>
          <span class="muted">A 6-max table with live advice</span>
        </Link>
      </div>
      <OfflineLink />
    </div>
  );
}
