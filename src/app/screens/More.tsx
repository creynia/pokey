import { Link } from '../components/Link';
import { InstallButton } from '../components/InstallButton';
import { OfflineLink } from '../components/OfflineLink';

export function More() {
  return (
    <div class="page">
      <h1>More</h1>
      <div class="grid">
        <Link to="/practice/charts/hand-rankings" class="card tile">
          <strong>Hand rankings</strong>
          <span class="muted">Best to worst, with how often each shows up</span>
        </Link>
        <Link to="/play/history" class="card tile">
          <strong>Hand history</strong>
          <span class="muted">Your last 50 hands, with replay</span>
        </Link>
        <Link to="/glossary" class="card tile">
          <strong>Glossary</strong>
          <span class="muted">Poker words, explained</span>
        </Link>
        <Link to="/sources" class="card tile">
          <strong>Sources</strong>
          <span class="muted">Where the rules, figures and strategies come from</span>
        </Link>
        <Link to="/settings" class="card tile">
          <strong>Settings</strong>
          <span class="muted">Table, cards, theme, your progress</span>
        </Link>
        <Link to="/about" class="card tile">
          <strong>About</strong>
          <span class="muted">Version and updates</span>
        </Link>
      </div>
      <OfflineLink />
      <InstallButton />
    </div>
  );
}
