// Exact fractions. Everything in the book is "this many out of that many", so small integers are enough.
export interface Frac { n: number; d: number }

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

export const frac = (n: number, d = 1): Frac => {
  if (!d) throw new Error('nothing out of nothing');
  return d < 0 ? { n: -n, d: -d } : { n, d };
};
export const low = (f: Frac): Frac => { const g = gcd(f.n, f.d) || 1; return { n: f.n / g, d: f.d / g }; };
export const same = (a: Frac, b: Frac) => a.n * b.d === b.n * a.d;
export const val = (f: Frac) => f.n / f.d;
export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const not = (a: Frac) => frac(a.d - a.n, a.d);
export const mean = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, 2 * a.d * b.d);
export const less = (a: Frac, b: Frac) => (a.n * b.d <= b.n * a.d ? a : b);
export const more = (a: Frac, b: Frac) => (a.n * b.d >= b.n * a.d ? a : b);
/** One text key per value, so 6 out of 16 and 3 out of 8 count as one answer. */
export const key = (f: Frac) => { const l = low(f); return `${l.n}/${l.d}`; };
export const unkey = (k: string): Frac => { const [n, d] = k.split('/').map(Number); return frac(n, d); };
