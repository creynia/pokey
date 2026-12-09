import type { HandRecordId } from './types';

/** R10: a history id is `${seed}-${handNo}`. */
export function handRecordId(seed: number, handNo: number): HandRecordId {
  return `${seed}-${handNo}`;
}
/** Parses an id from a URL; null when malformed. */
export function parseHandRecordId(id: string): { seed: number; handNo: number } | null {
  const m = /^(-?\d+)-(\d+)$/.exec(id);
  return m ? { seed: Number(m[1]), handNo: Number(m[2]) } : null;
}
