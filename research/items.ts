import { frac, key, type Frac } from '../src/engine/frac.ts';
import type { Mind } from '../src/engine/mind.ts';
import { both, chance, flip, oneOf } from '../src/book/ways.ts';

// The 24 problems, written with the same moves as the book's own questions.
const pc = (x: number): Frac => frac(x, 100);
type Program = (m: Mind) => Frac;
const marble = (want: number, all: number, kinds: number, other: number): Program => m => chance(m, want, all, kinds, other);
const notCoin = (p: number, q: number): Program => m => flip(m, pc(p), pc(q));
const orCoin = (p: number, q: number): Program => m => oneOf(m, pc(p), pc(q));
const pupil = (p: number, q: number): Program => m => both(m, pc(p), pc(q));
const notSuit: Program = m => flip(m, chance(m, 8, 32, 4, 4));
const notMarble = (n: number, all: number, kinds: number, other: number): Program => m => flip(m, chance(m, n, all, kinds, other));
const orMarble = (a: number, b: number, all: number, kinds: number): Program => m => oneOf(m, chance(m, a, all, kinds, b), chance(m, b, all, kinds, a));
const twoCards: Program = m => m.choose('count', frac(2, 32), { idea: 'against', to: frac(2, 30) }, { to: frac(1, 32) }, { to: frac(4, 32) });
const notBoth = (p: number, q: number): Program => m => both(m, flip(m, pc(p)), pc(q));
const small = (size: number, a: number, b: number): Program => m => both(m, frac(size, 20), oneOf(m, frac(a, 20), frac(b, 20)));

export interface Item { id: string; program: Program }
const set = (part: number, list: Program[]): Item[] => list.map((program, i) => ({ id: `${part}${String(i + 1).padStart(2, '0')}`, program }));

/** `lab`: problem 110 had 0.30 red in the lab and 0.70 red online. */
export const before = (lab: boolean) => set(1, [
  marble(12, 30, 3, 10), notCoin(35, 25), orCoin(20, 35), pupil(40, 80), notSuit, notMarble(4, 20, 3, 14), orMarble(2, 5, 10, 3),
  marble(3, 6, 2, 2), twoCards, notBoth(lab ? 30 : 70, 40), notBoth(40, 20), small(12, 6, 10)]);
export const after = () => set(2, [
  marble(6, 30, 3, 10), notCoin(25, 60), orCoin(35, 45), pupil(70, 10), notSuit, notMarble(6, 20, 3, 10), orMarble(5, 3, 10, 3),
  marble(3, 6, 2, 2), twoCards, notBoth(40, 20), notBoth(30, 40), small(5, 8, 4)]);

export const asText = (p: Program) => (m: Mind) => key(p(m));
