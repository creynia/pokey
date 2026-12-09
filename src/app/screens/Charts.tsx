import '../styles/study.css';
import { CHART_GROUP_ORDER, CHART_GROUP_TITLES, CHART_META } from '../../sim/charts/meta';
import { CHART_INDEX } from '../../sim/charts/lazy';
import type { ChartIndexEntry } from '../../sim/charts/lazy';
import { GAMES } from '../../sim/engine/games';
import { GAME_ID_VALUES } from '../settingValues';
import { PracticeTabs } from '../components/PracticeTabs';
import { useProvidedContent } from '../context';
import { useRouteContent } from '../lazy';
import { href } from '../router';

/** Sample entries stay in the registry for the compiler tests; the index never lists them. */
export const isListed = (c: ChartIndexEntry) => !c.id.startsWith('sample-');

/** `#/practice/charts`: every chart grouped by topic; `?game=` filters. */
export function Charts() {
  // routes.tsx is a baton and passes no query, so the screen reads its own.
  const query = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const content = useRouteContent(useProvidedContent(), true);
  const g = query.get('game');
  const game = GAME_ID_VALUES.find((x) => x === g);
  const list = CHART_INDEX.filter(isListed).filter((c) => !game || c.games.includes(game));
  return (
    <div class="page study">
      <PracticeTabs active="charts" />
      <h1>Charts</h1>
      <p class="muted">Every number is exact, or labelled as simulated with its sample size.</p>
      <div class="segmented" role="group" aria-label="Game filter">
        <a href={href('/practice/charts')} class="seg" aria-current={!game ? 'page' : undefined}>
          All games
        </a>
        {GAME_ID_VALUES.map((x) => (
          <a
            key={x}
            class="seg"
            href={href(`/practice/charts?game=${x}`)}
            aria-current={game === x ? 'page' : undefined}
          >
            {GAMES[x].short}
          </a>
        ))}
      </div>
      {CHART_GROUP_ORDER.map((group) => {
        const items = list.filter((c) => c.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`cg-${group}`}>
            <h2 id={`cg-${group}`}>{CHART_GROUP_TITLES[group]}</h2>
            <ul class="plain-list chart-list">
              {items.map((c) => {
                const copy = content?.charts[c.id];
                const meta = CHART_META[c.id];
                return (
                  <li key={c.id}>
                    <a
                      href={href(`/practice/charts/${c.id}${game ? `?game=${game}` : ''}`)}
                      class="card tile"
                      data-chart={c.id}
                    >
                      <strong>{copy?.title ?? meta?.title ?? c.id}</strong>
                      <span class="muted">{copy?.summary ?? meta?.summary}</span>
                      <span class="chart-games">
                        {c.games.map((x) => GAMES[x].short).join(' · ')}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
