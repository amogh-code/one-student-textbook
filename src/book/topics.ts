import { frac, key } from '../engine/frac.ts';
import type { Mind } from '../engine/mind.ts';
import { both, chance } from './ways.ts';
import { grid, split, type Piece, type Pose, type Spot, type Tone } from './scene.ts';

/** One line on the back wall, and where the pieces go while it is showing. */
export interface Beat { say: string; note?: string; pose: Pose }
export interface Question {
  topic: string; id: string;
  say: string; note?: string;
  cards?: { key: string; label: string }[]; // tap one; without cards you dial "this many out of that many"
  pieces: Piece[]; ask: Pose; loose?: 'bag' | 'coins' | 'wheels' | 'people' | 'doors' | 'dice';
  program: (m: Mind) => string;
  right: Beat;
  /** Every wrong idea is the right answer to another question. First that question, then this one. */
  mirror: Record<string, [Beat, Beat]>;
}
export interface Topic { id: string; paper: string; name: string; versions: (() => Question)[] }

const out = (n: number, d: number) => `${n}\u00a0out\u00a0of\u00a0${d}`; // never broken across two lines
const flat = (s: { x: number; z: number }, tone?: Tone): Spot => ({ ...s, up: 0, tone });
const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n: number) => NUM[n] ?? String(n);
const Word = (n: number) => word(n)[0].toUpperCase() + word(n).slice(1);

// ---------- count ----------
const bag = (a: number, b: number) => (): Question => {
  const n = a + b, pieces: Piece[] = [...Array.from({ length: n }, (_, i): Piece => ({ kind: 'marble', tone: i < a ? 1 : 0 })), { kind: 'bag' }];
  const isBag = (i: number) => i === n, cols = n > 8 ? 5 : Math.ceil(n / 2), g = grid(n, cols, 1.85, 2.1), big = 1.35;
  const all: Pose = (i, p) => (isBag(i) ? { x: 0, z: 1, gone: true } : { ...g(i), up: p.tone === 1 ? 1 : 0, size: big });
  const facing: Pose = i => isBag(i) ? { x: 0, z: 1, gone: true } : i < a
    ? { x: -3.7 + (i % 2) * 1.5, z: 1.7 + Math.floor(i / 2) * 1.8, up: 1, size: 1.2 } : { x: 0.7 + ((i - a) % 3) * 1.5, z: 1.7 + Math.floor((i - a) / 3) * 1.8, up: 1, size: 1.2 };
  return {
    topic: 'count', id: `bag-${a}-${b}`, loose: 'bag', pieces,
    say: 'How often will it be blue?', note: `${a} blue, ${b} white.`,
    ask: i => (isBag(i) ? { x: 0, z: 2.6, up: 1 } : { x: ((i % 3) - 1) * 0.5, z: 2.6, y: 0.4, gone: true }),
    program: m => key(chance(m, a, n)),
    right: { say: `${out(a, n)}. Yes.`, note: 'Blue, out of everything.', pose: all },
    mirror: {
      against: [
        { say: `${out(a, b)} is blue against white.`, note: 'True. Bookies call it the odds.', pose: facing },
        { say: `But your hand can land on any of the ${word(n)}.`, note: `${out(a, n)}.`, pose: all }],
      evens: [
        { say: `${out(1, 2)} is right for this bag.`, note: 'One blue, one white.', pose: i => isBag(i) ? { x: 0, z: 1, gone: true } : i === 0 ? { x: -1.4, z: 3, up: 1, size: 2 } : i === a ? { x: 1.4, z: 3, up: 1, size: 2 } : { ...g(i), gone: true } },
        { say: `Yours has ${word(n)} in it.`, note: `${out(a, n)}.`, pose: all }],
    },
  };
};

// ---------- next ----------
const next = (a: number, b: number) => (): Question => {
  const n = a + b, pieces: Piece[] = Array.from({ length: n }, (_, i): Piece => ({ kind: 'marble', tone: i < a ? 1 : 0 }));
  const g = grid(n - 1, Math.ceil((n - 1) / 2), 1.8, 2, 0.7, 3.5), whole = grid(n, Math.ceil(n / 2), 1.8, 2, 0.4, 3.5), big = 1.3;
  const kept: Spot = { x: -4.1, z: 0.9, up: 1, size: 0.9 };
  const rest = (up: boolean): Pose => (i, p) => (i === 0 ? kept : { ...g(i - 1), up: up && p.tone === 1 ? 1 : 0, size: big });
  return {
    topic: 'next', id: `next-${a}-${b}`, pieces,
    say: 'You keep the blue one. Is the next one blue?', note: `There were ${a} blue and ${b} white.`,
    ask: (i) => (i === 0 ? { x: 0, z: 2.6, up: 1, size: 2.4 } : { ...g(i - 1), gone: true }),
    program: m => key(m.choose('next', frac(a - 1, n - 1), { idea: 'put-back', to: frac(a, n) }, { idea: 'half-gone', to: frac(a - 1, n) }, { idea: 'against', to: frac(a - 1, b) }, { to: frac(a, n - 1) })),
    right: { say: `${out(a - 1, n - 1)}. Yes.`, note: 'The bag remembers what you took.', pose: rest(true) },
    mirror: {
      'put-back': [
        { say: `${out(a, n)} is right if you put it back.`, pose: (i, p) => ({ ...whole(i), up: p.tone === 1 ? 1 : 0, size: big }) },
        { say: 'You kept it.', note: `${out(a - 1, n - 1)}.`, pose: rest(true) }],
      'half-gone': [
        { say: `${Word(a - 1)} blue left. Yes.`, pose: (i, p) => (i === 0 ? kept : { ...whole(i), up: p.tone === 1 ? 1 : 0, size: big }) },
        { say: `But only ${word(n - 1)} marbles left too.`, note: `${out(a - 1, n - 1)}.`, pose: rest(true) }],
      against: [
        { say: `${out(a - 1, b)} is blue against white.`, note: 'True, but the blues are in the bag too.', pose: (i) => i === 0 ? kept : i < a ? { x: -2.6 + (i - 1) * 1.6, z: 2.2, up: 1, size: 1.25 } : { x: -2.6 + ((i - a) % 5) * 1.6, z: 4.6, up: 1, size: 1.25 } },
        { say: `${out(a - 1, n - 1)}.`, note: 'Blue, out of everything left.', pose: rest(true) }],
    },
  };
};

// ---------- list: two or three coins ----------
const coins = (n: 2 | 3, k: number) => (): Question => {
  const rows = 2 ** n, pieces: Piece[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) pieces.push({ kind: 'coin', face: ((r >> (n - 1 - c)) & 1) as 0 | 1 });
  const heads = (r: number) => n - [...Array(n).keys()].reduce((s, c) => s + ((r >> c) & 1), 0), good = Array.from({ length: rows }, (_, r) => heads(r) === k);
  const hits = good.filter(Boolean).length, wide = n === 2 ? 2 : 4, row = grid(rows, wide, n === 2 ? 4.6 : 2.55, n === 2 ? 2.6 : 2.4, 0, 3.4);
  const place = (up: (r: number) => boolean): Pose => i => { const r = Math.floor(i / n), c = i % n, s = row(r); const w = n === 2 ? 1.75 : 0.76; return { x: s.x + (c - (n - 1) / 2) * w, z: s.z, up: up(r) ? 1 : 0, size: n === 2 ? 1.3 : 0.64, tone: up(r) ? 1 : 0 }; };
  const kinds = [...Array(n + 1).keys()];
  const byHeads: Pose = i => { const r = Math.floor(i / n), c = i % n, h = heads(r), first = kinds.map(x => [...Array(rows).keys()].find(q => heads(q) === x)!); const w = n === 2 ? 1.3 : 0.7;
    return { x: (h - n / 2) * (n === 2 ? 3.2 : 2.5) + (c - (n - 1) / 2) * w, z: 3, up: h === k ? 1 : 0, size: n === 2 ? 1.05 : 0.6, tone: h === k ? 1 : 0, gone: first[h] !== r }; };
  const say = n === 2 ? 'Two coins. One of each?' : `Three coins. ${k === 1 ? 'Just one head' : 'Just two heads'}?`;
  return {
    topic: 'list', id: `coins-${n}-${k}`, pieces, loose: 'coins', say, note: 'Toss them. How often?',
    ask: i => (i < n ? { x: (i - (n - 1) / 2) * (n === 2 ? 3.6 : 3), z: 3.1, up: 0, size: n === 2 ? 2.6 : 2.2 } : { x: 0, z: 3, gone: true }),
    program: m => key(m.choose('list', frac(hits, rows), { idea: 'twins', to: frac(1, n + 1) }, ...(n === 3 ? [{ idea: 'evens', to: frac(1, 2) }] : []), { to: frac(1, rows) })),
    right: { say: `${out(hits, rows)}. Yes.`, note: 'Every way it can land.', pose: place(r => good[r]) },
    mirror: {
      twins: [
        { say: `${Word(n + 1)} things you can see.`, note: n === 2 ? 'So 1 out of 3. Two coins fooled the great d’Alembert too.' : `So 1 out of ${n + 1}.`, pose: byHeads },
        { say: n === 2 ? 'One of them can happen two ways.' : `One of them can happen ${word(hits)} ways.`, note: `${out(hits, rows)}.`, pose: place(r => good[r]) }],
      ...(n === 3 && { evens: [
        { say: `${out(1, 2)} is right for one coin.`, pose: i => (i < 2 ? { x: (i ? 1 : -1) * 1.5, z: 3, up: i ? 0 : 1, face: (i as 0 | 1), size: 1.7, tone: i ? 0 : 1 } : { x: 0, z: 3, gone: true }) },
        { say: `Three coins can land ${word(rows)} ways.`, note: `${out(hits, rows)}.`, pose: place(r => good[r]) }] as [Beat, Beat] }),
    },
  };
};

// ---------- list again: two dice ----------
const dice = (sum: number) => (): Question => {
  const pieces: Piece[] = Array.from({ length: 36 }, (_, i): Piece => ({ kind: 'tile', pips: [Math.floor(i / 6) + 1, (i % 6) + 1] }));
  pieces.push({ kind: 'die', pips: [3, 1] }, { kind: 'die', pips: [5, 1] });
  const tot = (i: number) => Math.floor(i / 6) + (i % 6) + 2, hits = 6 - Math.abs(sum - 7), odd = Math.ceil(hits / 2), g = grid(36, 6, 0.95, 0.95, 0, 3.4);
  const city: Pose = i => (i > 35 ? { x: i === 36 ? -4.2 : 4.2, z: 1, up: 0, size: 0.6 } : { ...g(i), up: tot(i) === sum ? 1 : 0, tone: tot(i) === sum ? 1 : 0 });
  const stack = Array(13).fill(0), at = Array.from({ length: 36 }, (_, i) => stack[tot(i)]++);
  const sky = (even: boolean): Pose => i => i > 35 ? { x: i === 36 ? -4.4 : 4.4, z: 0.7, up: 0, size: 0.5 } : { x: (tot(i) - 7) * 0.85, z: 5.6 - at[i] * 0.88, up: tot(i) === sum ? 0.55 : 0, tone: tot(i) === sum ? 1 : 0, gone: even && at[i] > 0, size: 0.9 };
  return {
    topic: 'list', id: `dice-${sum}`, pieces, loose: 'dice', say: `Two dice. How often do they make ${sum}?`,
    ask: i => (i > 35 ? { x: i === 36 ? -1.8 : 1.8, z: 3, up: 0, size: 2 } : { ...g(i), gone: true }),
    program: m => key(m.choose('list', frac(hits, 36), { idea: 'sums', to: frac(1, 11) }, { idea: 'twins', to: frac(odd, 21) }, { idea: 'evens', to: frac(1, 6) }, { to: frac(odd, 36) })),
    right: { say: `${out(hits, 36)}. Yes.`, note: 'Every way two dice can land.', pose: city },
    mirror: {
      sums: [
        { say: 'Eleven totals, 2 to 12.', note: 'So 1 out of 11, if they came up evenly.', pose: sky(true) },
        { say: 'They don’t. Some totals have more ways.', note: `${sum} has ${hits} out of 36.`, pose: sky(false) }],
      twins: [
        { say: 'A 5 and a 6. Or a 6 and a 5.', note: 'You counted those as one.', pose: i => (i > 35 ? { x: i === 36 ? -1.6 : 1.6, z: 3, up: 0, size: 1.6 } : { ...g(i), gone: true }) },
        { say: 'Two dice, so that’s two ways.', note: `${out(hits, 36)}.`, pose: city }],
      evens: [
        { say: `${out(1, 6)} is right for one die.`, pose: i => (i > 35 ? { x: 0, z: 3, up: 0, size: 2, gone: i === 37 } : { ...g(i), gone: true }) },
        { say: 'Two dice can land 36 ways.', note: `${out(hits, 36)}.`, pose: city }],
    },
  };
};

// ---------- memory ----------
const run = (len: number) => (): Question => {
  const pieces: Piece[] = Array.from({ length: (len + 1) * 2 }, (_, i): Piece => ({ kind: 'coin', face: i === (len + 1) * 2 - 1 ? 1 : 0 }));
  const w = Math.min(1.5, 9 / (len + 1)), size = w / 1.5;
  const row = (r: number, c: number) => ({ x: (c - len / 2) * w, z: r === 0 ? 2 : 4.6 });
  const two: Pose = i => { const r = Math.floor(i / (len + 1)), c = i % (len + 1); return { ...row(r, c), up: c === len ? 1 : 0, tone: c === len ? 1 : 0, size: c === len ? size * 1.25 : size }; };
  const line: Pose = i => (i < len ? { x: (i - len / 2) * w, z: 3.2, up: 1, size } : i === len ? { x: (len / 2) * w, z: 3.2, up: 0, size, tone: 3 } : { x: 0, z: 3, gone: true });
  return {
    topic: 'memory', id: `run-${len}`, pieces, say: `${Word(len)} heads in a row. And next?`,
    cards: [{ key: 'tails', label: 'Tails is due' }, { key: 'same', label: 'Still even' }, { key: 'heads', label: 'Heads is hot' }],
    ask: line,
    program: m => m.choose('memory', 'same', { idea: 'due', to: 'tails' }, { idea: 'streak', to: 'heads' }),
    right: { say: 'Still even. Yes.', note: 'Two ways to go on. One each.', pose: two },
    mirror: {
      due: [
        { say: 'Tails would be due in a bag of coins.', note: 'Each heads you take out leaves more tails.', pose: i => (i < len ? { x: -4.2 + i * 0.55, z: 0.9, up: 1, size: 0.55 } : { x: ((i - len) - (len + 1) / 2) * 1.35, z: 3.6, up: 0, face: i % 4 === 0 ? 0 : 1, size: 0.85, tone: i % 4 === 0 ? 0 : 1 }) },
        { say: 'A coin has no bag. It forgets.', note: 'Two ways to go on. One each.', pose: two }],
      streak: [
        { say: 'Heads would be hot on a bent coin.', pose: i => (i < len ? { x: (i - (len - 1) / 2) * w, z: 3.2, up: 0.55, size, tone: 1 } : { x: 0, z: 3, gone: true }) },
        { say: 'This one is fair.', note: 'Two ways to go on. One each.', pose: two }],
    },
  };
};

// ---------- both, and at least once: two wheels ----------
const cells = (a: number, b: number, sx = 1.25) => { const s = Math.min(sx, 7.4 / b, 4.6 / a); return { s, at: (r: number, c: number) => ({ x: (c - (b - 1) / 2) * s, z: 3.5 + (r - (a - 1) / 2) * s }) }; };
const wheels = (i: number, a: number, b: number, n: number): Spot => ({ x: i === n ? -2.5 : 2.5, z: 3.1, up: 0, size: 1 });

const spins = (i1: number, a: number, i2: number, b: number) => (): Question => {
  const n = a * b, pieces: Piece[] = [...Array.from({ length: n }, (): Piece => ({ kind: 'tile' })), { kind: 'wheel', of: [i1, a] }, { kind: 'wheel', of: [i2, b] }];
  const { s, at } = cells(a, b), r = (i: number) => Math.floor(i / b), c = (i: number) => i % b, p = frac(i1, a), q = frac(i2, b);
  const pose = (test: (r: number, c: number) => Tone, up = (t: Tone) => (t === 1 ? 1 : 0)): Pose => i => { if (i >= n) return { x: i === n ? -4.3 : 4.3, z: 0.95, up: 0, size: 0.36 }; const t = test(r(i), c(i)); return { ...at(r(i), c(i)), size: s, up: up(t), tone: t }; };
  const win: Pose = pose((y, x) => (y < i1 && x < i2 ? 1 : 0));
  const hits = i1 * i2;
  return {
    topic: 'both', id: `spins-${i1}-${a}-${i2}-${b}`, pieces, loose: 'wheels', say: 'Spin both. Win both?', note: `This one wins ${out(i1, a)}. That one, ${out(i2, b)}.`,
    ask: i => (i < n ? { ...at(r(i), c(i)), gone: true } : wheels(i, a, b, n)),
    program: m => key(both(m, p, q)),
    right: { say: `${out(hits, n)}. Yes.`, note: 'Only where the two wins cross.', pose: win },
    mirror: {
      average: [
        { say: 'Halfway between the two.', note: 'Right if you spin one wheel, picked by a coin.', pose: i => (i < n ? { ...at(r(i), c(i)), gone: true } : { ...wheels(i, a, b, n), up: i === n ? 0.5 : 0, tone: i === n ? 0 : 3 }) },
        { say: 'You need both.', note: `${out(hits, n)}. Harder than either one.`, pose: win }],
      'just-one': [
        { say: 'Right for one wheel on its own.', pose: pose((y, x) => (i1 / a < i2 / b ? (y < i1 ? 1 : 0) : (x < i2 ? 1 : 0))) },
        { say: 'The other wheel has to win too.', note: `${out(hits, n)}.`, pose: win }],
      'adds-up': [
        { say: 'Adding is for “either one”.', note: 'It makes winning easier.', pose: pose((y, x) => (y < i1 || x < i2 ? 1 : 0)) },
        { say: '“Both” makes it harder.', note: `${out(hits, n)}.`, pose: win }],
    },
  };
};

const twice = (a: number) => (): Question => {
  const n = a * a, pieces: Piece[] = [...Array.from({ length: n }, (): Piece => ({ kind: 'tile' })), { kind: 'wheel', of: [1, a] }, { kind: 'wheel', of: [1, a] }];
  const { s, at } = cells(a, a), r = (i: number) => Math.floor(i / a), c = (i: number) => i % a, hits = 2 * a - 1;
  const pose = (test: (r: number, c: number) => Tone): Pose => i => { if (i >= n) return { x: i === n ? -4.3 : 4.3, z: 0.95, up: 0, size: 0.36 }; const t = test(r(i), c(i)); return { ...at(r(i), c(i)), size: s, up: t === 1 || t === 2 ? 1 : 0, tone: t }; };
  const ell = pose((y, x) => (y === 0 || x === 0 ? 1 : 0));
  return {
    topic: 'atleast', id: `twice-${a}`, pieces, loose: 'wheels', say: 'Two spins. At least one win?', note: `Each wins 1 out of ${a}.`,
    ask: i => (i < n ? { ...at(r(i), c(i)), gone: true } : wheels(i, a, a, n)),
    program: m => key(m.choose('atleast', frac(hits, n), { idea: 'stacks-up', to: frac(2, a) }, { idea: 'every-time', to: frac(1, n) }, { idea: 'just-one', to: frac(1, a) }, { to: frac((a - 1) ** 2, n) })),
    right: { say: `${out(hits, n)}. Yes.`, note: 'The corner only counts once.', pose: ell },
    mirror: {
      'stacks-up': [
        { say: `${out(2, a)}: one row plus one column.`, note: 'Right for two prizes on one wheel.', pose: pose((y, x) => (y === 0 && x === 0 ? 2 : y === 0 || x === 0 ? 1 : 0)) },
        { say: 'You counted the corner twice.', note: `${out(hits, n)}. Winning both times is still one good day.`, pose: ell }],
      'every-time': [
        { say: 'Right for winning both times.', pose: pose((y, x) => (y === 0 && x === 0 ? 1 : 0)) },
        { say: 'One win is enough.', note: `${out(hits, n)}.`, pose: ell }],
      'just-one': [
        { say: 'Right for a single spin.', pose: pose((y) => (y === 0 ? 1 : 0)) },
        { say: 'The second spin adds a column.', note: `${out(hits, n)}.`, pose: ell }],
    },
  };
};

// ---------- people ----------
const folk = (n: number, h: number, u: number, bo: number): Piece[] => Array.from({ length: n }, (_, i): Piece => ({ kind: 'person', hat: i < h, brolly: i >= h - bo && i < h + u - bo }));
const crowd = (n: number) => grid(n, n > 10 ? 6 : 5, n > 10 ? 1.55 : 1.85, 2.6, -0.2, 3.7);

const either = (n: number, h: number, u: number, bo: number) => (): Question => {
  const pieces = folk(n, h, u, bo), g = crowd(n), hits = h + u - bo;
  const stand = (t: (p: Piece) => boolean): Pose => (i, p) => ({ ...g(i), up: t(p) ? 1 : 0, tone: t(p) ? 1 : 0 });
  const any = stand(p => !!p.hat || !!p.brolly);
  return {
    topic: 'either', id: `either-${n}-${h}-${u}-${bo}`, pieces, loose: 'people', say: 'A hat or an umbrella?', note: `${n} people. ${h} hats, ${u} umbrellas. ${Word(bo)} ${bo === 1 ? 'person has' : 'people have'} both.`,
    ask: i => flat(g(i), 3),
    program: m => key(m.choose('either', frac(hits, n), { idea: 'twice', to: frac(h + u, n) }, { idea: 'only-both', to: frac(bo, n) }, { idea: 'just-one', to: frac(Math.max(h, u), n) }, { to: frac(hits - bo, n) })),
    right: { say: `${out(hits, n)}. Yes.`, note: 'Nobody stands up twice.', pose: any },
    mirror: {
      twice: [
        { say: `${h + u} hats and umbrellas. True.`, note: `But ${word(bo)} ${bo === 1 ? 'person holds' : 'people hold'} two of them.`, pose: (i, p) => ({ ...g(i), up: p.hat && p.brolly ? 1 : 0.35, tone: p.hat && p.brolly ? 2 : p.hat || p.brolly ? 1 : 0, gone: !(p.hat || p.brolly) }) },
        { say: 'You’re counting people.', note: `${out(hits, n)}.`, pose: any }],
      'only-both': [
        { say: `${Word(bo)} ${bo === 1 ? 'has' : 'have'} a hat and an umbrella.`, pose: stand(p => !!p.hat && !!p.brolly) },
        { say: 'One of them is enough.', note: `${out(hits, n)}.`, pose: any }],
      'just-one': [
        { say: h >= u ? 'That’s everyone with a hat.' : 'That’s everyone with an umbrella.', pose: stand(p => (h >= u ? !!p.hat : !!p.brolly)) },
        { say: h >= u ? 'Umbrellas count too.' : 'Hats count too.', note: `${out(hits, n)}.`, pose: any }],
    },
  };
};

const given = (n: number, h: number, u: number, bo: number) => (): Question => {
  const pieces: Piece[] = [...folk(n, h, u, bo), { kind: 'person', brolly: true, low: true }], g = crowd(n);
  const hide = (f: Pose): Pose => (i, p) => (i === n ? { x: 0, z: 2.7, gone: true } : f(i, p));
  const front = split(n, i => !!pieces[i].brolly), a = grid(u, u, Math.min(1.9, 8 / u), 1, 0, 3.2);
  const only: Pose = hide((i, p) => (p.brolly ? { ...a(front.order[i]), up: 1, tone: p.hat ? 1 : 0, size: 1.35 } : { ...g(i), up: 0, tone: 3, gone: true }));
  const hats = split(n, i => !!pieces[i].hat), b = grid(h, h, Math.min(1.8, 8.6 / h), 1, 0, 3.2);
  return {
    topic: 'given', id: `given-${n}-${h}-${u}-${bo}`, pieces, loose: 'people', say: 'This one has an umbrella. A hat too?', note: `${n} people. ${h} hats, ${u} umbrellas. ${Word(bo)} with both.`,
    ask: i => (i === n ? { x: 0, z: 2.8, up: 1, size: 2.1, tone: 0 } : { ...flat(g(i), 3), gone: true }),
    program: m => key(m.choose('given', frac(bo, u), { idea: 'whole-crowd', to: frac(bo, n) }, { idea: 'not-listening', to: frac(h, n) }, { idea: 'backwards', to: frac(bo, h) }, { to: frac(u, n) })),
    right: { say: `${out(bo, u)}. Yes.`, note: 'Only the umbrellas are left standing.', pose: only },
    mirror: {
      'whole-crowd': [
        { say: `${out(bo, n)} is right for anyone in the crowd.`, pose: hide((i, p) => ({ ...g(i), up: p.hat && p.brolly ? 1 : 0, tone: p.hat && p.brolly ? 1 : 0 })) },
        { say: 'But you saw the umbrella. Send the rest home.', note: `${out(bo, u)}.`, pose: only }],
      'not-listening': [
        { say: `${out(h, n)} was right before you saw the umbrella.`, pose: hide((i, p) => ({ ...g(i), up: p.hat ? 1 : 0, tone: p.hat ? 1 : 0 })) },
        { say: 'Now only the umbrellas count.', note: `${out(bo, u)}.`, pose: only }],
      backwards: [
        { say: `${out(bo, h)}: of the hats, who has an umbrella?`, note: 'Right, the other way round.', pose: hide((i, p) => (p.hat ? { ...b(hats.order[i]), up: 1, tone: p.brolly ? 1 : 0, size: 1.2 } : { ...g(i), gone: true })) },
        { say: 'Of the umbrellas, who has a hat?', note: `${out(bo, u)}.`, pose: only }],
    },
  };
};

// ---------- three doors ----------
const doors = (): Question => {
  const pieces: Piece[] = Array.from({ length: 9 }, (_, i): Piece => ({ kind: 'door', prize: Math.floor(i / 3) === i % 3 ? 'car' : 'goat' }));
  const at = (r: number, c: number, size = 0.72) => ({ x: (c - 1) * 2.3, z: 1.3 + r * 2.1, size });
  // Row r: the car is behind door r. You always picked door 0. The host opens a goat you didn't pick.
  const host = (r: number) => (r === 0 ? 2 : r === 1 ? 2 : 1);
  const rows: Pose = i => { const r = Math.floor(i / 3), c = i % 3, swap = c !== 0 && c !== host(r); return { ...at(r, c), up: 1, open: true, tone: swap ? 1 : c === 0 ? 0 : 3 }; };
  return {
    topic: 'doors', id: 'doors', pieces, loose: 'doors', say: 'You picked door\u00a01. The host opens a goat. Swap?', note: 'He knows where the car is.',
    cards: [{ key: 'swap', label: 'Swap' }, { key: 'even', label: 'Makes no difference' }, { key: 'stay', label: 'Stay' }],
    ask: i => (i < 3 ? { x: (i - 1) * 3.1, z: 3, up: 1, size: 1.4, open: i === 2, tone: i === 0 ? 1 : 0 } : { x: 0, z: 3, gone: true }),
    program: m => m.choose('doors', 'swap', { idea: 'two-doors', to: 'even' }, { to: 'stay' }),
    right: { say: `Swap. It wins ${out(2, 3)}.`, note: 'Car behind 1, 2 or 3. Swapping wins twice.', pose: rows },
    mirror: {
      'two-doors': [
        { say: 'Two doors. Right, if you’d just walked in.', pose: i => (i < 2 ? { x: (i ? 1 : -1) * 1.9, z: 3, up: 1, size: 1.5, tone: 0 } : { x: 0, z: 3, gone: true }) },
        { say: 'But the host avoided the car for you.', note: 'Car behind 1, 2 or 3. Swapping wins twice.', pose: rows }],
    },
  };
};

// ---------- the bell ----------
const bell = (ill: number, good: number) => (): Question => {
  const N = 100, well = N - ill, ring = (ill * good) / 10, wrong = (well * (10 - good)) / 10, tot = ring + wrong;
  const pieces: Piece[] = [...Array.from({ length: N }, (): Piece => ({ kind: 'person' })), { kind: 'bell' }];
  const g = grid(N, 20, 0.47, 1.05, 0, 3.6), rings = (i: number) => i < ring || (i >= ill && i < ill + wrong);
  const sp = split(N, rings), a = grid(tot, Math.min(13, tot), Math.min(0.72, 8.6 / Math.min(13, tot)), 1.7, 0, 3.5);
  const away: Spot = { x: -4.65, z: 0.05, up: 1, size: 0.42 };
  const rung: Pose = i => (i === N ? away : rings(i) ? { ...a(sp.order[i]), up: 1, tone: i < ill ? 1 : 0, size: 0.72 } : { ...g(i), gone: true });
  const crowdAll = (t: (i: number) => boolean): Pose => i => (i === N ? away : { ...g(i), up: t(i) ? 1 : 0, tone: i < ill ? 1 : 0, size: 0.46 });
  return {
    topic: 'bell', id: `bell-${ill}-${good}`, pieces, say: 'The bell rings for you. Are you ill?', note: `${ill} in 100 people are. The bell is right ${good} times in 10.`,
    ask: i => (i === N ? { x: 0, z: 2.6, up: 1, size: 1.6 } : { ...g(i), gone: true }),
    program: m => key(m.choose('bell', frac(ring, tot), { idea: 'trusts-bell', to: frac(good, 10) }, { idea: 'before-bell', to: frac(ill, N) }, { idea: 'whole-crowd', to: frac(ring, N) }, { idea: 'evens', to: frac(1, 2) }, { to: frac(10 - good, 10) })),
    right: { say: `${out(ring, tot)}. Yes.`, note: 'Most people who hear the bell are fine.', pose: rung },
    mirror: {
      'trusts-bell': [
        { say: `${out(good, 10)}: of the ill, how many hear it?`, note: 'At one teaching hospital, 27 of 60 made this same swap.', pose: i => (i === N ? away : i < ill ? { ...grid(ill, 10, 0.85, 1.6, 0, 3)(i), up: i < ring ? 1 : 0, tone: 1, size: 0.8 } : { ...g(i), gone: true }) },
        { say: 'Of those who hear it, how many are ill?', note: `${out(ring, tot)}. So many healthy people, so many false rings.`, pose: rung }],
      'before-bell': [
        { say: `${out(ill, N)} was right before the bell.`, pose: crowdAll(i => i < ill) },
        { say: 'Now only the ones it rang for count.', note: `${out(ring, tot)}.`, pose: rung }],
      'whole-crowd': [
        { say: `${out(ring, N)} are ill and hear it.`, pose: crowdAll(i => i < ring) },
        { say: 'But you’re one of those who heard it.', note: `${out(ring, tot)}.`, pose: rung }],
      evens: [
        { say: 'Ill or not isn’t a coin toss.', pose: crowdAll(i => i < ill) },
        { say: 'Count who the bell rings for.', note: `${out(ring, tot)}.`, pose: rung }],
    },
  };
};

// ---------- the long run ----------
const long = (): Question => {
  const pieces: Piece[] = [...Array.from({ length: 110 }, (_, i): Piece => ({ kind: 'coin', face: i < 10 ? (i < 7 ? 0 : 1) : ((i * 7) % 100 < 53 ? 0 : 1) }))];
  const s = grid(10, 5, 0.72, 0.8, -2.9, 3.4), b = grid(100, 10, 0.44, 0.5, 2.1, 3.4);
  const show: Pose = (i, p) => (i < 10 ? { ...s(i), up: p.face ? 0 : 1, size: 0.55, tone: p.face ? 0 : 1 } : { ...b(i - 10), up: p.face ? 0 : 0.8, size: 0.32, tone: p.face ? 0 : 1 });
  return {
    topic: 'long', id: 'long', pieces, say: 'Which is likelier to land 70% heads, or more?',
    cards: [{ key: 'ten', label: '10 coins' }, { key: 'same', label: 'Both the same' }, { key: 'hundred', label: '100 coins' }],
    ask: i => (i < 10 ? { ...s(i), up: 0, size: 0.6, face: 0 } : { ...b(i - 10), up: 0, size: 0.34, face: 0 }),
    program: m => m.choose('long', 'ten', { idea: 'size-blind', to: 'same' }, { idea: 'more-is-more', to: 'hundred' }),
    right: { say: 'Ten coins. Yes.', note: 'Ten do it 17 times in 100. A hundred, 4 times in 100,000.', pose: show },
    mirror: {
      'size-blind': [
        { say: 'Both land half heads, on average.', note: 'True.', pose: (i) => (i < 10 ? { ...s(i), up: i % 2 ? 0 : 1, face: (i % 2) as 0 | 1, size: 0.55, tone: i % 2 ? 0 : 1 } : { ...b(i - 10), up: i % 2 ? 0 : 0.8, face: (i % 2) as 0 | 1, size: 0.32, tone: i % 2 ? 0 : 1 }) },
        { say: 'But ten can wander. A hundred can’t.', note: 'Ten do it 17 times in 100. A hundred, 4 times in 100,000.', pose: show }],
      'more-is-more': [
        { say: 'A hundred coins give more heads.', note: 'True.', pose: show },
        { say: 'But almost never 70 in every 100.', note: 'Ten do it 17 times in 100. A hundred, 4 times in 100,000.', pose: show }],
    },
  };
};

export const topics: Topic[] = [
  { id: 'count', name: 'The bag', paper: '#FF8FB8', versions: [bag(3, 5), bag(3, 4), bag(2, 5), bag(4, 6), bag(5, 3), bag(2, 7)] },
  { id: 'next', name: 'The next one', paper: '#FFC93C', versions: [next(3, 5), next(4, 5), next(3, 4), next(4, 3)] },
  { id: 'list', name: 'Every way', paper: '#6FD3C1', versions: [coins(2, 1), coins(3, 1), coins(3, 2), dice(7), dice(9), dice(4), dice(5)] },
  { id: 'memory', name: 'The forgetful coin', paper: '#B79BFF', versions: [run(5), run(4), run(6)] },
  { id: 'both', name: 'Both', paper: '#FF9AA2', versions: [spins(1, 2, 1, 3), spins(1, 2, 2, 5), spins(2, 3, 2, 4), spins(1, 3, 3, 4), spins(2, 3, 3, 5)] },
  { id: 'either', name: 'Either', paper: '#9ED65C', versions: [either(10, 5, 4, 2), either(12, 6, 5, 2), either(10, 4, 5, 1), either(12, 7, 4, 3)] },
  { id: 'atleast', name: 'At least once', paper: '#7CC4FF', versions: [twice(3), twice(4), twice(5), twice(6)] },
  { id: 'given', name: 'Send the rest home', paper: '#FFD9A0', versions: [given(10, 5, 4, 2), given(12, 6, 4, 1), given(12, 5, 4, 3), given(10, 6, 5, 2)] },
  { id: 'doors', name: 'Three doors', paper: '#F6A6E6', versions: [doors] },
  { id: 'bell', name: 'The bell', paper: '#8FD9F2', versions: [bell(10, 8), bell(5, 8), bell(20, 9), bell(10, 7)] },
  { id: 'long', name: 'The long run', paper: '#FFE25A', versions: [long] },
];

