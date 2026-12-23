import { add, frac, less, mean, more, mul, not, type Frac } from '../engine/frac.ts';
import type { Mind } from '../engine/mind.ts';

// The moves people make with chances. The book's own questions and the 24 problems that
// 504 real people solved are both built from these, so the same ideas are tested on both.

/** This many of these, out of everything there is. */
export const chance = (m: Mind, want: number, all: number, kinds = 2, other = all - want): Frac =>
  m.choose('count', frac(want, all),
    { idea: 'against', to: want === all ? frac(want, all) : frac(want, all - want) },
    { idea: 'evens', to: frac(1, kinds) },
    { to: frac(other, all) });

/** The chance it doesn't happen. */
export const flip = (m: Mind, p: Frac, one?: Frac): Frac =>
  m.choose('not', not(p), { idea: 'forgot-not', to: p }, ...(one ? [{ to: one }] : []));

/** One or the other, when they can't both happen. */
export const oneOf = (m: Mind, p: Frac, q: Frac): Frac =>
  m.choose('either', add(p, q), { idea: 'average', to: mean(p, q) }, { idea: 'times-for-or', to: mul(p, q) }, { idea: 'just-one', to: more(p, q) }, { to: less(p, q) });

/** Both at once. */
export const both = (m: Mind, p: Frac, q: Frac): Frac =>
  m.choose('both', mul(p, q),
    { idea: 'average', to: mean(p, q) },
    { idea: 'adds-up', to: add(p, q) },
    { idea: 'just-one', to: less(p, q) },
    { to: more(p, q) },
    { to: mul(p, not(q)) });
