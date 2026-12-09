import { Say } from '../../sim/ui/announcer';
import { useState } from 'preact/hooks';
import { InstallButton } from '../components/InstallButton';
import { Link } from '../components/Link';
import { UPDATE_MESSAGE, checkForUpdates } from '../update';
import type { UpdateCheck } from '../update';

export function About(props: { check?: () => Promise<UpdateCheck> }) {
  const check = props.check ?? checkForUpdates;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div class="page">
      <Link to="/more" class="back">
        {'←'} More
      </Link>
      <h1>About</h1>
      <dl class="facts">
        <div>
          <dt>Version</dt>
          <dd data-testid="version">{__APP_VERSION__}</dd>
        </div>
        <div>
          <dt>Build</dt>
          <dd data-testid="build-sha">{__BUILD_SHA__}</dd>
        </div>
      </dl>
      <button
        type="button"
        class="btn"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          setMsg('Checking...');
          void check()
            .catch((): UpdateCheck => 'failed')
            .then((r) => {
              setMsg(UPDATE_MESSAGE[r]);
              setBusy(false);
            });
        }}
      >
        Check for updates
      </button>
      <p class="muted" data-testid="update-status">
        <Say text={msg} dedupeKey="about" />
        {msg}
      </p>
      <p class="muted">
        pokey is MIT licensed. It is an education tool: no real money, ever, and no rake. The odds
        and charts are for no-limit Hold&apos;em and pot-limit Omaha as taught here; simulated
        figures say so. Poker for real money is gambling: please play responsibly. If gambling is
        causing you or someone you know harm, call 1-800-GAMBLER (US) or find your national
        problem-gambling helpline.
      </p>
      <p class="muted">
        pokey is one of the{' '}
        <a href="https://creynia.com/" class="inline-link">
          Know the Odds
        </a>{' '}
        apps.
      </p>
      <p class="muted">
        Rules, figures and strategies come from published sources, credited on the{' '}
        <Link to="/sources">Sources</Link> screen.
      </p>
      <InstallButton />
    </div>
  );
}
