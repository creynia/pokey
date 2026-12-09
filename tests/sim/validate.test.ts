import { describe, expect, it } from 'vitest';
import { validateScene } from '../../src/sim/scene';

const base = () => ({
  id: 't',
  version: 1,
  game: 'nlhe',
  seats: [
    { seat: 0, kind: 'hero' },
    { seat: 3, kind: 'bot', style: 'tag' },
  ],
  steps: [{ id: 's', text: 'x', completeWhen: { acknowledged: true } }],
});
const errs = (s: unknown): string[] => {
  const r = validateScene(s);
  return r.ok ? [] : r.errors;
};

describe('validateScene (strict)', () => {
  it('accepts a minimal scene', () => {
    expect(errs(base())).toEqual([]);
  });
  it('rejects unknown keys with a path', () => {
    const s = base() as Record<string, unknown>;
    (s.steps as Record<string, unknown>[])[0]!.bogus = 1;
    expect(errs(s).join('\n')).toContain('steps[0].bogus: unknown key');
    expect(errs({ ...base(), nope: 1 }).join()).toContain('scene.nope');
  });
  it('rejects bad ids, seats and cards', () => {
    expect(errs({ ...base(), game: 'razz' }).join()).toContain('game');
    expect(errs({ ...base(), seats: [{ seat: 0, kind: 'hero' }] }).join()).toContain('seats');
    expect(
      errs({
        ...base(),
        seats: [
          { seat: 0, kind: 'bot' },
          { seat: 1, kind: 'bot' },
        ],
      }).join(),
    ).toContain('exactly one hero');
    expect(
      errs({
        ...base(),
        seats: [
          { seat: 0, kind: 'hero' },
          { seat: 0, kind: 'bot' },
        ],
      }).join(),
    ).toContain('twice');
    expect(
      errs({
        ...base(),
        seats: [
          { seat: 0, kind: 'hero' },
          { seat: 1, kind: 'bot', style: 'fish' },
        ],
      }).join(),
    ).toContain('style');
    expect(errs({ ...base(), deals: [{ hole: { 0: ['As', 'As'] } }] }).join()).toContain(
      'duplicate card',
    );
    expect(errs({ ...base(), deals: [{ hole: { 0: ['As', 'Kd', 'Qd'] } }] }).join()).toContain(
      '2 hole cards',
    );
    expect(errs({ ...base(), deals: [{ hole: { 0: ['Zs', 'Kd'] } }] }).join()).toContain(
      'malformed',
    );
    expect(
      errs({ ...base(), deals: [{ board: ['As', 'Kd', 'Qd', 'Jd', 'Td', '9d'] }] }).join(),
    ).toContain('1 to 5');
  });
  it('rejects money off the chip unit', () => {
    const s = {
      ...base(),
      seats: [
        { seat: 0, kind: 'hero', stack: 10003 },
        { seat: 3, kind: 'bot' },
      ],
    };
    expect(errs(s).join()).toContain('multiple of 5');
  });
  it('rejects an illegal prelude and impossible turn order', () => {
    const s = { ...base(), prelude: [{ seat: 3, type: 'check' }] };
    expect(errs(s).join()).toContain('prelude[0]');
  });
  it('rejects steps that can never finish', () => {
    const s = base();
    s.steps = [
      {
        id: 's',
        text: 'x',
        allowedActions: ['fold'],
        expect: [{ type: 'raise' }],
        completeWhen: { action: { type: 'raise' } },
      },
    ] as never;
    expect(errs(s).join()).toContain('expect');
    const t = base();
    t.steps = [
      {
        id: 's',
        text: 'x',
        expect: [{ type: 'call' }],
        completeWhen: { action: { type: 'raise' } },
      },
    ] as never;
    expect(errs(t).join()).toContain('can never satisfy');
  });
  it('needs advice for tiers and refuses non pot-limit sizes in PLO', () => {
    const s = { ...base(), adviceMode: 'never' };
    s.steps = [
      {
        id: 's',
        text: 'x',
        expect: [{ type: 'call', tierAtLeast: 'close' }],
        completeWhen: { action: { type: 'call' } },
      },
    ] as never;
    expect(errs(s).join()).toContain('adviceMode');
    const p = { ...base(), game: 'plo4' };
    p.steps = [
      { id: 's', text: 'x', allowedSizes: ['two-thirds'], completeWhen: { acknowledged: true } },
    ] as never;
    expect(errs(p).join()).toContain('pot-limit');
  });
  it('rejects unknown condition kinds and duplicate step ids', () => {
    const s = base();
    s.steps = [{ id: 's', text: 'x', completeWhen: { vibes: true } }] as never;
    expect(errs(s).join()).toContain('completeWhen');
    const d = base();
    d.steps = [d.steps[0]!, d.steps[0]!];
    expect(errs(d).join()).toContain('duplicate step id');
  });
});
