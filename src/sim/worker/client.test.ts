import { describe, expect, it } from 'vitest';
import { createEvClient } from './client';
import type { EquityRequest } from '../math/types';
import type { Transport } from './transport';
import { comboIndex } from '../math/combos';

// Ace-king vs a single combo on the turn: exact, so it yields progress and finishes at once.
const oppWeights = new Float64Array(1326);
oppWeights[comboIndex(0, 5)] = 1;
const req: EquityRequest = {
  game: 'nlhe',
  hero: [51, 46],
  board: [8, 13, 22, 30],
  opponents: [{ kind: 'holdem', weights: oppWeights }],
  seed: 1,
};

describe('EvClient (in-thread transport via the vitest alias)', () => {
  it('runs a job end to end', async () => {
    const client = createEvClient();
    const res = await client.run('equity', req);
    expect(res.equity.value).toBeGreaterThanOrEqual(0);
    expect(res.equity.value).toBeLessThanOrEqual(1);
    expect(client.mode).toBe('inthread');
    client.dispose();
  });

  it('rejects superseded runs with the same key as AbortError', async () => {
    const client = createEvClient({ mode: 'inthread' });
    const first = client.run('equity', req, { key: 'eq' });
    const second = client.run('equity', { ...req, seed: 2 }, { key: 'eq' });
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await expect(second).resolves.toHaveProperty('equity');
    client.dispose();
  });

  it('rejects on an aborted signal', async () => {
    const client = createEvClient({ mode: 'inthread' });
    const ac = new AbortController();
    ac.abort();
    await expect(client.run('equity', req, { signal: ac.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    client.dispose();
  });

  it('falls back to in-thread when the worker never answers the ping', async () => {
    const silent: Transport = {
      kind: 'worker',
      post: () => undefined,
      onMessage: () => undefined,
      onError: () => undefined,
      terminate: () => undefined,
    };
    const client = createEvClient({ createTransport: () => silent, pingTimeoutMs: 20 });
    await expect(client.run('equity', req)).resolves.toHaveProperty('equity');
    expect(client.mode).toBe('inthread');
    client.dispose();
  });

  it('falls back when the worker constructor throws', async () => {
    const client = createEvClient({
      createTransport: () => {
        throw new Error('no workers here');
      },
    });
    await expect(client.run('equity', req)).resolves.toHaveProperty('equity');
    expect(client.mode).toBe('inthread');
  });

  it('reports progress', async () => {
    const client = createEvClient({ mode: 'inthread' });
    const seen: number[] = [];
    await client.run('equity', req, { onProgress: (p) => seen.push(p.done) });
    expect(seen.length).toBeGreaterThan(0);
    client.dispose();
  });

  it('runs the chart job for a registered sample chart', async () => {
    const client = createEvClient({ mode: 'inthread' });
    const res = await client.run('chart', {
      id: 'sample-chart',
      game: 'nlhe',
      params: {},
    });
    expect(res).toHaveProperty('kind');
    client.dispose();
  });
});
