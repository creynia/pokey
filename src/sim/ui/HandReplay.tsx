// Replay of one stored hand (the container around ReplayView): steps through the real engine's
// replay, shows the verdicts that were shown live, "What if" reopens the advice for that state,
// and copies the hand as text.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { exportText, replaySteps } from '../engine';
import type { HandRecord } from '../engine/types';
import type { Advice, OptionKey } from '../math/types';
import { adviceRequestFor } from '../scene/driver';
import type { EvClient } from '../worker/protocol';
import { createEvClient } from '../worker/client';
import { announce } from './announcer';
import { AdviceSheet } from './AdviceSheet';
import { bestOption } from './advice/format';
import type { AdviceContext } from './advice/format';
import { replayFrames, seatInfoOf, heroOf } from './replayFrames';
import { ReplayView } from './ReplayView';
import { useLayout } from './TableFrame';
import { totalPot, legalActions } from '../engine';

let shared: EvClient | null = null;

export interface HandReplayProps {
  record: HandRecord;
  ev?: EvClient;
  fourColor?: boolean;
  title?: string;
  onClose?: () => void;
}

export function HandReplay({ record, ev, fourColor, title, onClose }: HandReplayProps) {
  const frames = useMemo(() => replayFrames(record), [record]);
  const states = useMemo(() => replaySteps(record).states, [record]);
  const layout = useLayout('auto');
  const [index, setIndex] = useState(0);
  const [what, setWhat] = useState<{ frame: number; advice: Advice | null; error: boolean } | null>(
    null,
  );
  const [sel, setSel] = useState<OptionKey>({ type: 'call' });
  const live = useRef(0);

  useEffect(() => {
    setIndex(0);
    setWhat(null);
  }, [record]);

  const openWhatIf = (frame: number): void => {
    const hand = states[frame];
    if (!hand || hand.round.toAct === null) return;
    const hero = heroOf(record);
    const seq = ++live.current;
    setWhat({ frame, advice: null, error: false });
    const cfg = record.config.seats;
    const req = adviceRequestFor(
      hand,
      hero,
      (s) => cfg.find((x) => x.seat === s)?.style ?? null,
      record.seed,
    );
    const client = (ev ??= shared ??= createEvClient());
    client
      .run('advice', req, {
        key: 'whatif',
        onProgress: (_p, partial) => {
          if (live.current === seq && partial)
            setWhat({ frame, advice: partial as Advice, error: false });
        },
      })
      .then(
        (res) => {
          if (live.current !== seq) return;
          setWhat({ frame, advice: res, error: false });
          setSel(bestOption(res)?.option ?? res.best);
        },
        (err: unknown) => {
          if (err instanceof Error && err.name === 'AbortError') return;
          if (live.current === seq) setWhat({ frame, advice: null, error: true });
        },
      );
  };

  const copy = (): void => {
    const text = exportText(record);
    const done = (): void => announce('Hand copied as text.');
    try {
      void navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } catch {
      fallbackCopy(text, done);
    }
  };

  const ctx = (): AdviceContext | null => {
    if (!what) return null;
    const hand = states[what.frame]!;
    const hero = heroOf(record);
    const names = seatInfoOf(record);
    const me = hand.players.find((p) => p.seat === hero)!;
    const l = legalActions(hand, hero);
    return {
      game: hand.game,
      bb: hand.blindAmounts.bb,
      pot: totalPot(hand.players),
      toCall: l.call,
      heroCommitted: me.committedStreet,
      canCheck: l.canCheck,
      opponents: hand.players
        .filter((p) => p.seat !== hero && p.status !== 'folded')
        .map((p) => ({
          seat: p.seat,
          name: names[p.seat]?.name ?? '',
          style: names[p.seat]?.style,
        })),
    };
  };
  const c = ctx();
  return (
    <>
      <ReplayView
        title={title ?? `Hand #${record.handNo}`}
        frames={frames}
        index={index}
        onIndex={setIndex}
        layout={layout}
        fourColor={fourColor}
        bb={record.config.stakes.bb}
        onWhatIf={openWhatIf}
        onCopy={copy}
        onClose={onClose}
      />
      {what && c ? (
        <AdviceSheet
          advice={what.advice}
          error={what.error}
          context={c}
          selected={sel}
          mode="inspect"
          onSelect={setSel}
          onCancel={() => setWhat(null)}
          variant="sheet"
        />
      ) : null}
    </>
  );
}

function fallbackCopy(text: string, done: () => void): void {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    done();
  } finally {
    ta.remove();
  }
}
