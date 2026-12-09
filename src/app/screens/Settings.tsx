import { Say } from '../../sim/ui/announcer';
import { useEffect, useState } from 'preact/hooks';
import { Link } from '../components/Link';
import { useStore } from '../context';
import { decodeImportFull, isNewerCode, summarizeImport } from '../storage';
import type { ImportResult } from '../storage';
import { bankrollCents, money } from '../dashboard';
import { UPDATE_MESSAGE, checkForUpdates } from '../update';
import type { UpdateCheck } from '../update';
import type { Settings as SettingsData } from '../settings';
import { effectivePacing } from '../theme';
import { storageState, type StorageState } from '../persist';
import {
  BOT_PRESETS,
  BOT_STYLES,
  FLASH_SESSION_SIZES,
  GAME_ID_VALUES,
  PACINGS,
  STAKES_IDS,
} from '../settingValues';

const GAME_LABEL: Record<SettingsData['game'], string> = {
  nlhe: "No-Limit Hold'em",
  plo4: 'Pot-Limit Omaha',
  plo5: 'PLO5',
  plo8: 'PLO Hi-Lo (8 or better)',
  'plo5-8': 'Big O (5-card Hi-Lo)',
};
const STAKES_LABEL: Record<SettingsData['stakes'], string> = {
  '0.5/1': '$0.50 / $1',
  '1/2': '$1 / $2',
  '2/5': '$2 / $5',
};
const PRESET_LABEL: Record<SettingsData['botPreset'], string> = {
  mixed: 'Mixed (random styles per table)',
  tight: 'Tight',
  loose: 'Loose',
  custom: 'Custom (per seat)',
};
const PACING_LABEL: Record<SettingsData['pacing'], string> = {
  normal: 'Normal (about 0.6 s per bot action)',
  fast: 'Fast',
  instant: 'Instant',
};

const STYLE_LABEL: Record<SettingsData['bots'][number], string> = {
  rock: 'Rock',
  station: 'Calling Station',
  tag: 'TAG',
  lag: 'LAG',
  maniac: 'Maniac',
};

const ADVICE_OPTIONS: readonly Choice<SettingsData['adviceMode']>[] = [
  { value: 'before', label: 'Before I act', hint: 'Equity, pot odds and the verdict, first.' },
  { value: 'after', label: 'After I act', hint: 'Act blind, then see how the move compared.' },
  { value: 'never', label: 'Off', hint: 'No advice: just play.' },
];
const CONFIRM_OPTIONS: readonly Choice<SettingsData['confirmOn']>[] = [
  { value: 'all', label: 'Every move', hint: 'A second tap is always needed.' },
  { value: 'costly', label: 'Costly moves and blunders', hint: 'The default.' },
  { value: 'blunder', label: 'Blunders only', hint: 'Only the worst tier asks again.' },
  { value: 'never', label: 'Never', hint: 'One tap acts. Lessons may still ask.' },
];

interface Choice<T extends string> {
  value: T;
  label: string;
  hint: string;
}

/** A radio group: every option is one tap (D39). */
function Radios<T extends string>(props: {
  legend: string;
  name: string;
  value: T;
  options: readonly Choice<T>[];
  /** A line under the legend that applies to the whole group. */
  note?: string;
  disabled?: boolean;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset class="radios" disabled={props.disabled}>
      <legend>{props.legend}</legend>
      {props.note && (
        <p class="muted radios-note" id={`${props.name}-note`}>
          {props.note}
        </p>
      )}
      {props.options.map((o) => {
        const hintId = `${props.name}-${o.value}-hint`;
        return (
          <label key={o.value} class="radio">
            <input
              type="radio"
              name={props.name}
              value={o.value}
              checked={props.value === o.value}
              aria-describedby={hintId}
              disabled={props.disabled}
              onChange={() => props.onChange(o.value)}
            />
            <span>
              {o.label}
              <small id={hintId} class="muted">
                {o.hint}
              </small>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function Check(props: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="check">
      <input
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />
      {props.label}
    </label>
  );
}

export function Settings() {
  const store = useStore();
  const s = store.settings;
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState<false | 'progress' | 'all'>(false);
  const [pending, setPending] = useState<ImportResult | null>(null);
  const [withHistory, setWithHistory] = useState(false);
  const [confirmBank, setConfirmBank] = useState(false);
  const [updateMsg, setUpdateMsg] = useState('');
  const [checking, setChecking] = useState(false);
  const confirmImport = pending !== null;
  const stats = store.play.stats[s.game];
  const forcedInstant = effectivePacing(s) === 'instant' && s.pacing !== 'instant';
  const set = (p: Partial<SettingsData>) => store.updateSettings(p);
  // 'pending' keeps the line's height reserved until the check resolves (no layout shift).
  const [storage, setStorage] = useState<StorageState | 'pending'>('pending');
  useEffect(() => {
    void storageState().then(setStorage);
  }, []);
  return (
    <div class="page">
      <Link to="/more" class="back">
        {'←'} More
      </Link>
      <h1>Settings</h1>

      <section class="card form" aria-label="Table">
        <h2>Table</h2>
        <div class="field">
          <label for="sel-1">Game</label>
          <select
            id="sel-1"
            value={s.game}
            onChange={(e) => set({ game: e.currentTarget.value as SettingsData['game'] })}
          >
            {GAME_ID_VALUES.map((g) => (
              <option key={g} value={g}>
                {GAME_LABEL[g]}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="sel-2">Stakes</label>
          <select
            id="sel-2"
            value={s.stakes}
            onChange={(e) => set({ stakes: e.currentTarget.value as SettingsData['stakes'] })}
          >
            {STAKES_IDS.map((id) => (
              <option key={id} value={id}>
                {STAKES_LABEL[id]}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="sel-3">Bots</label>
          <select
            id="sel-3"
            value={s.botPreset}
            onChange={(e) => set({ botPreset: e.currentTarget.value as SettingsData['botPreset'] })}
          >
            {BOT_PRESETS.map((id) => (
              <option key={id} value={id}>
                {PRESET_LABEL[id]}
              </option>
            ))}
          </select>
        </div>
        {s.botPreset === 'custom' &&
          s.bots.map((b, i) => (
            <div key={i} class="field">
              <label for={`seat-${i}`}>Seat {i + 1} style</label>
              <select
                id={`seat-${i}`}
                value={b}
                onChange={(e) =>
                  set({
                    bots: s.bots.map((x, j) => (j === i ? (e.currentTarget.value as typeof b) : x)),
                  })
                }
              >
                {BOT_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {STYLE_LABEL[st]}
                  </option>
                ))}
              </select>
            </div>
          ))}
        <Radios
          legend="Show advice"
          name="advice-mode"
          value={s.adviceMode}
          options={ADVICE_OPTIONS}
          onChange={(v) => set({ adviceMode: v })}
        />
        <Radios
          legend="Ask me to confirm"
          name="confirm-on"
          value={s.confirmOn}
          options={CONFIRM_OPTIONS}
          onChange={(v) => set({ confirmOn: v })}
        />
        <div class="field">
          <label for="sel-5">Bot pace</label>
          <select
            id="sel-5"
            value={forcedInstant ? 'instant' : s.pacing}
            disabled={forcedInstant}
            onChange={(e) => set({ pacing: e.currentTarget.value as SettingsData['pacing'] })}
          >
            {PACINGS.map((p) => (
              <option key={p} value={p}>
                {p === 'instant' && forcedInstant ? 'Instant (reduced motion)' : PACING_LABEL[p]}
              </option>
            ))}
          </select>
        </div>
        <div class="bankroll" data-testid="bankroll">
          <p>
            <strong>Bankroll ({GAME_LABEL[s.game]}):</strong>{' '}
            <span data-testid="bankroll-amount">{money(bankrollCents(store.play, s.game))}</span>
          </p>
          <p class="muted">
            Rebuys: {stats?.rebuys ?? 0} · Bankroll resets: {stats?.resets ?? 0}. Your stack carries
            over between hands; rebuying takes a buy-in from this bankroll.
          </p>
          {confirmBank ? (
            <div class="row">
              <span>Reset to $1,000? The reset is counted in your stats.</span>
              <button
                type="button"
                class="btn btn-danger"
                onClick={() => {
                  store.resetBankroll(s.game);
                  setConfirmBank(false);
                  setMsg('Bankroll reset.');
                }}
              >
                Yes, reset
              </button>
              <button type="button" class="btn btn-ghost" onClick={() => setConfirmBank(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" class="btn btn-ghost" onClick={() => setConfirmBank(true)}>
              Reset bankroll
            </button>
          )}
        </div>
      </section>

      <section class="card form" aria-label="Cards">
        <h2>Cards</h2>
        <div class="field">
          <label for="sel-6">Cards per study session</label>
          <select
            id="sel-6"
            value={s.flashSessionSize}
            onChange={(e) =>
              set({
                flashSessionSize: Number(e.currentTarget.value) as SettingsData['flashSessionSize'],
              })
            }
          >
            {FLASH_SESSION_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <p>
          <Link to="/practice/cards" class="inline-link">
            Choose which decks are in &ldquo;Study all due&rdquo;
          </Link>
        </p>
      </section>

      <section class="card form" aria-label="Display">
        <h2>Display</h2>
        <div class="field">
          <label for="sel-7">Theme</label>
          <select
            id="sel-7"
            value={s.theme}
            onChange={(e) => set({ theme: e.currentTarget.value as SettingsData['theme'] })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
        <Check
          label="Reduce motion (bots act instantly; your device setting is honoured too)"
          checked={s.reduceMotion}
          onChange={(v) => set({ reduceMotion: v })}
        />
        <Check
          label="Four-colour deck"
          checked={s.fourColorDeck}
          onChange={(v) => set({ fourColorDeck: v })}
        />
        <Check label="Sounds" checked={s.sounds} onChange={(v) => set({ sounds: v })} />
      </section>

      <section class="card form" aria-label="Your data">
        <h2>Your data</h2>
        <p class="muted storage-line" data-testid="storage-state">
          {storage === 'persistent' && 'Storage: persistent'}
          {storage === 'best-effort' &&
            'Storage: may be cleared by the browser. Install the app to keep progress.'}
        </p>
        {!store.persistent && (
          <p class="warn">
            <Say
              text="Progress will not be saved in this copy. Use Export to keep it."
              politeness="assertive"
              dedupeKey="unsaved"
            />
            Progress will not be saved in this copy. Use Export to keep it.
          </p>
        )}
        <Check
          label="Include hand history in the export"
          checked={withHistory}
          onChange={setWithHistory}
        />
        <div class="row">
          <button
            type="button"
            class="btn"
            onClick={() => {
              setCode(store.exportCode({ history: withHistory }));
              setMsg('Copy this code somewhere safe. Paste it on another device to restore.');
            }}
          >
            Export
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            disabled={code.trim() === ''}
            onClick={() => {
              void copyText(code).then((ok) =>
                setMsg(ok ? 'Copied.' : 'Could not copy. Select the code and copy it by hand.'),
              );
            }}
          >
            Copy
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            disabled={code.trim() === ''}
            onClick={() => downloadText('pokey-progress.txt', code)}
          >
            Download .txt
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            disabled={code.trim() === '' || confirmImport}
            onClick={() => {
              const r = decodeImportFull(code);
              if (r) {
                setMsg('');
                setPending(r);
              } else
                setMsg(
                  isNewerCode(code)
                    ? 'This code is from a newer version of pokey. Update the app, then import it.'
                    : 'That code is not valid.',
                );
            }}
          >
            Import
          </button>
        </div>
        <textarea
          rows={3}
          readOnly={confirmImport}
          aria-label="Progress code"
          placeholder="Progress code"
          value={code}
          onInput={(e) => setCode(e.currentTarget.value)}
        />
        {pending && (
          <div class="row" data-testid="import-confirm">
            <span>
              This code holds {summarizeImport(pending)}. Replace your current progress with it?
            </span>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                setMsg(
                  !store.importCode(code)
                    ? 'That code is not valid.'
                    : store.persistent
                      ? 'Progress imported.'
                      : 'Progress imported, but it could not be saved in this copy. Export it again to keep it.',
                );
                setPending(null);
              }}
            >
              Yes, replace
            </button>
            <button type="button" class="btn btn-ghost" onClick={() => setPending(null)}>
              Cancel
            </button>
          </div>
        )}
        {msg && (
          <p data-testid="settings-msg">
            <Say text={msg} dedupeKey="settings" />
            {msg}
          </p>
        )}
        {confirmReset ? (
          <div class="row">
            <span>
              {confirmReset === 'all'
                ? 'Erase everything: lessons, flashcards, bankroll and stats, your saved table, hand history and settings?'
                : 'Erase lessons, flashcards, bankroll and stats, your saved table and hand history? Settings stay.'}
            </span>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                store.reset(confirmReset === 'all');
                setConfirmReset(false);
                setMsg(confirmReset === 'all' ? 'Everything reset.' : 'Progress reset.');
              }}
            >
              Yes, reset
            </button>
            <button type="button" class="btn btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <div class="row">
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => setConfirmReset('progress')}
            >
              Reset progress
            </button>
            <button type="button" class="btn btn-danger" onClick={() => setConfirmReset('all')}>
              Reset everything
            </button>
          </div>
        )}
      </section>

      <section class="card form" aria-label="About">
        <h2>About</h2>
        <p class="muted">
          Version <span data-testid="version">{__APP_VERSION__}</span>, build{' '}
          <span data-testid="build-sha">{__BUILD_SHA__}</span>.{' '}
          <Link to="/about" class="inline-link">
            More about pokey
          </Link>
        </p>
        <div class="row">
          <button
            type="button"
            class="btn btn-ghost"
            disabled={checking}
            onClick={() => {
              setChecking(true);
              setUpdateMsg('Checking...');
              void checkForUpdates()
                .catch((): UpdateCheck => 'failed')
                .then((r) => {
                  setUpdateMsg(UPDATE_MESSAGE[r]);
                  setChecking(false);
                });
            }}
          >
            Check for updates
          </button>
        </div>
        <p class="muted" data-testid="settings-update-status">
          <Say text={updateMsg} dedupeKey="settings-update" />
          {updateMsg}
        </p>
      </section>
    </div>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
