// Small mutable xoshiro128** for hot loops (the engine's functional RNG allocates per draw).
import { seedRng } from '../engine/rng';

export class Prng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;
  constructor(seed: number) {
    const s = seedRng(seed).s;
    this.a = s[0];
    this.b = s[1];
    this.c = s[2];
    this.d = s[3];
  }
  /** Restarts the stream (no allocation of a new generator). */
  reseed(seed: number): void {
    const s = seedRng(seed).s;
    this.a = s[0];
    this.b = s[1];
    this.c = s[2];
    this.d = s[3];
  }
  /** xoshiro128**, uniform u32. */
  u32(): number {
    const { a, b } = this;
    const x = Math.imul(b, 5);
    const r = Math.imul(((x << 7) | (x >>> 25)) >>> 0, 9) >>> 0;
    const t = b << 9;
    let c = this.c ^ a;
    let d = this.d ^ b;
    const nb = b ^ c;
    const na = a ^ d;
    c ^= t;
    d = (d << 11) | (d >>> 21);
    this.a = na >>> 0;
    this.b = nb >>> 0;
    this.c = c >>> 0;
    this.d = d >>> 0;
    return r;
  }
  /** Uniform in [0,1). */
  next(): number {
    return this.u32() / 4294967296;
  }
  below(n: number): number {
    // n <= 52: modulo bias of 2^32 % n / 2^32 < 1.3e-8, negligible against MC error
    return Math.floor(this.next() * n);
  }
}
