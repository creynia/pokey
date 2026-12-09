import { describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION } from './protocol';
import type { FromWorker, ToWorker } from './protocol';
import { canonicalJson } from './client';
import type { Advice, EquityResult, Estimate, Fraction } from '../math/types';

const f = (num: bigint, den: bigint): Fraction => ({ num, den });
const est = (value: number): Estimate => ({ value, exact: f(1n, 2n), se: 0, n: 0 });

// Every payload type must survive structuredClone (bigint, typed arrays, no class instances).
describe('protocol payloads survive structuredClone', () => {
  it('EquityResult with bigint fractions and a typed array', () => {
    const res: EquityResult = {
      equity: est(0.5),
      hi: est(0.5),
      lo: null,
      scoop: null,
      lowPossible: null,
      perHolding: new Float64Array([0.1, 0.2]),
      method: 'exact',
    };
    const clone = structuredClone(res);
    expect(clone).toEqual(res);
    expect(clone.perHolding).toBeInstanceOf(Float64Array);
  });

  it('Advice partial (done: false) survives a round trip inside a progress message', () => {
    const advice: Pick<Advice, 'done' | 'best'> = { done: false, best: { type: 'call' } };
    const m: FromWorker = { t: 'progress', id: 1, p: { done: 1, total: 2 }, partial: advice };
    expect(structuredClone(m)).toEqual(m);
  });

  it('messages', () => {
    const msgs: (ToWorker | FromWorker)[] = [
      { t: 'ping' },
      { t: 'run', id: 1, kind: 'equity', req: { hero: [1, 2] } },
      { t: 'cancel', id: 1 },
      { t: 'pong', version: PROTOCOL_VERSION },
      { t: 'progress', id: 1, p: { done: 1, total: 2 } },
      { t: 'done', id: 1, res: { num: 1n, den: 2n } },
      { t: 'error', id: 1, message: 'x' },
    ];
    for (const m of msgs) expect(structuredClone(m)).toEqual(m);
  });

  it('canonicalJson is bigint-safe and key-order independent', () => {
    expect(canonicalJson({ b: 1n, a: [1, 2] })).toBe(canonicalJson({ a: [1, 2], b: 1n }));
    expect(canonicalJson({ a: 1n })).not.toBe(canonicalJson({ a: 2n }));
  });
});
