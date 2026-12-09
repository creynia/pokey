import { CHARTS } from '../../sim/charts';
import { Link } from '../components/Link';
import { PracticeTabs } from '../components/PracticeTabs';

/** `#/practice/charts`: WP0 placeholder (the study WP groups the registry by topic). */
export function Charts() {
  return (
    <div class="page">
      <PracticeTabs active="charts" />
      <h1>Charts</h1>
      <p class="muted">Odds and range charts are coming soon.</p>
      <ul class="plain-list">
        {CHARTS.map((c) => (
          <li key={c.id}>
            <Link to={`/practice/charts/${c.id}`} class="card tile">
              {c.id}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
