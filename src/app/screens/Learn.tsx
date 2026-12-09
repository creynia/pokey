import { useState } from 'preact/hooks';
import { Link } from '../components/Link';
import { useContent, useStore } from '../context';

const MARK = { done: '✓', progress: '◐', new: '○' } as const;
const WORD = { done: 'Complete', progress: 'In progress', new: 'New' } as const;

type Filter = 'all' | 'holdem' | 'omaha';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'holdem', label: "Hold'em" },
  { id: 'omaha', label: 'Omaha' },
];

export function Learn() {
  const content = useContent();
  const store = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const hasGames = content.chapters.some((c) => c.game !== undefined);
  const chapters = content.chapters.filter(
    (c) => filter === 'all' || !c.game || c.game === 'both' || c.game === filter,
  );
  const byId = new Map(content.lessons.map((l) => [l.id, l]));
  return (
    <div class="page">
      <h1>Learn</h1>
      {hasGames && (
        <div class="segmented" role="group" aria-label="Filter by game">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              class="seg"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      {chapters.map((ch) => {
        const ls = ch.lessons.map((id) => byId.get(id)).filter((l) => l !== undefined);
        const done = ls.filter((l) => store.status(l.id) === 'done').length;
        return (
          <section key={ch.id} class="chapter" data-chapter={ch.id}>
            <header>
              <h2>{ch.title}</h2>
              <span class="muted">
                {done}/{ls.length} complete
              </span>
            </header>
            {ch.summary && <p class="muted">{ch.summary}</p>}
            <progress
              class="bar"
              max={ls.length || 1}
              value={done}
              aria-label={`${ch.title} progress`}
            />
            <ol class="lesson-list">
              {ls.map((l) => {
                const st = store.status(l.id);
                return (
                  <li key={l.id}>
                    <Link to={`/learn/${l.id}`} class={`lesson-row st-${st}`}>
                      <span class="mark" aria-hidden="true">
                        {MARK[st]}
                      </span>
                      <span class="lesson-main">
                        <strong>{l.title}</strong>
                        <span class="muted">{l.summary}</span>
                      </span>
                      <span class="muted nowrap">
                        {l.minutes} min<span class="sr"> , {WORD[st]}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
