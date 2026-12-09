import { Say } from '../../sim';
import { useEffect, useState } from 'preact/hooks';
import { Link } from '../components/Link';
import { useStore } from '../context';
import { decodeImport } from '../storage';
import type { Settings as SettingsData } from '../settings';
import { effectivePacing } from '../theme';
import { storageState, type StorageState } from '../persist';
import {
  BOT_PRESETS,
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
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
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
        <label>
          Game
          <select
            value={s.game}
            onChange={(e) => set({ game: e.currentTarget.value as SettingsData['game'] })}
          >
            {GAME_ID_VALUES.map((g) => (
              <option key={g} value={g}>
                {GAME_LABEL[g]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stakes
          <select
            value={s.stakes}
            onChange={(e) => set({ stakes: e.currentTarget.value as SettingsData['stakes'] })}
          >
            {STAKES_IDS.map((id) => (
              <option key={id} value={id}>
                {STAKES_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Bots
          <select
            value={s.botPreset}
            onChange={(e) => set({ botPreset: e.currentTarget.value as SettingsData['botPreset'] })}
          >
            {BOT_PRESETS.map((id) => (
              <option key={id} value={id}>
                {PRESET_LABEL[id]}
              </option>
            ))}
          </select>
        </label>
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
        <label>
          Bot pace
          <select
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
        </label>
      </section>

      <section class="card form" aria-label="Cards">
        <h2>Cards</h2>
        <label>
          Cards per study session
          <select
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
        </label>
      </section>

      <section class="card form" aria-label="Display">
        <h2>Display</h2>
        <label>
          Theme
          <select
            value={s.theme}
            onChange={(e) => set({ theme: e.currentTarget.value as SettingsData['theme'] })}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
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
        <div class="row">
          <button
            type="button"
            class="btn"
            onClick={() => {
              setCode(store.exportCode());
              setMsg('Copy this code somewhere safe. Paste it on another device to restore.');
            }}
          >
            Export
          </button>
          <button
            type="button"
            class="btn btn-ghost"
            disabled={code.trim() === '' || confirmImport}
            onClick={() => {
              if (decodeImport(code)) {
                setMsg('');
                setConfirmImport(true);
              } else setMsg('That code is not valid.');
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
        {confirmImport && (
          <div class="row">
            <span>Replace your current progress?</span>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                setMsg(store.importCode(code) ? 'Progress imported.' : 'That code is not valid.');
                setConfirmImport(false);
              }}
            >
              Yes, replace
            </button>
            <button type="button" class="btn btn-ghost" onClick={() => setConfirmImport(false)}>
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
            <span>Erase all lesson, flashcard and play progress?</span>
            <button
              type="button"
              class="btn btn-danger"
              onClick={() => {
                store.reset();
                setConfirmReset(false);
                setMsg('Progress reset.');
              }}
            >
              Yes, reset
            </button>
            <button type="button" class="btn btn-ghost" onClick={() => setConfirmReset(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" class="btn btn-danger" onClick={() => setConfirmReset(true)}>
            Reset progress
          </button>
        )}
      </section>
    </div>
  );
}
