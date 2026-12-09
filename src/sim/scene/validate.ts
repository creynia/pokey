// WP0: a SHAPE check only. The integration WP replaces it with the strict walker of
// simulator.md §6.2 (unknown keys, replayed prelude/script, chip-unit money, ...).
import { GAME_IDS } from '../engine/types';
import type { GameId } from '../engine/types';
import type { SceneConfig } from './types';

export type SceneValidation = { ok: true; scene: SceneConfig } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function validateScene(json: unknown): SceneValidation {
  const errors: string[] = [];
  if (!isObj(json)) return { ok: false, errors: ['scene: expected an object'] };
  if (typeof json.id !== 'string' || json.id === '') errors.push('id: expected a non-empty string');
  if (json.version !== 1) errors.push('version: expected 1');
  if (typeof json.game !== 'string' || !GAME_IDS.includes(json.game as GameId)) {
    errors.push(`game: expected one of ${GAME_IDS.join(', ')}`);
  }
  if (!Array.isArray(json.seats) || json.seats.length < 2 || json.seats.length > 6) {
    errors.push('seats: expected 2..6 seats');
  } else {
    const heroes = json.seats.filter((s) => isObj(s) && s.kind === 'hero').length;
    if (heroes !== 1) errors.push('seats: expected exactly one hero');
  }
  if (json.steps !== undefined && !Array.isArray(json.steps)) errors.push('steps: expected a list');
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, scene: json as unknown as SceneConfig };
}
