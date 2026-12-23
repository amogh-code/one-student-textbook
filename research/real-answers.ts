// Does the book's way of reading wrong answers hold up on real people?
// 504 people typed answers to 12 probability problems, read an explanation, then typed 12 more.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rng } from '../src/engine/rng.ts';
import { unkey, val } from '../src/engine/frac.ts';
import { Asked, type Model } from '../src/engine/question.ts';
import { after, asText, before } from './items.ts';

const rows = readFileSync(new URL('./data/probability.csv', import.meta.url), 'utf8').trim().split('\n').map(l => l.split(','));
const head = rows.shift()!;
const col = (r: string[], c: string) => r[head.indexOf(c)];

const start = (): Model => ({
  strong: 0.5,
  skills: [
    { id: 'count', needs: [], know: [0.6, 0.95] }, { id: 'not', needs: [], know: [0.6, 0.95] },
    { id: 'either', needs: [], know: [0.5, 0.95] }, { id: 'both', needs: [], know: [0.3, 0.9] }],
  ideas: ['against:count', 'evens:count', 'forgot-not:not', 'average:both', 'adds-up:both', 'just-one:both', 'times-for-or:either']
    .map(s => ({ id: s.split(':')[0], skill: s.split(':')[1], rate: [0.2, 0.05] as [number, number] })),
  habits: { slip: 0.05, guess: 0.2, pull: 0.8 },
});

/** The value a typed answer names, given how many decimals were typed. */
function match(typed: string, keys: string[]): string | null {
  const v = Number(typed), dec = (typed.split('.')[1] ?? '').length, tol = Math.max(1e-6, 0.5 * 10 ** -Math.max(2, Math.min(dec, 5)));
  let best: string | null = null, gap = Infinity;
  for (const k of keys) { const g = Math.abs(val(unkey(k)) - v); if (g <= tol + 1e-9 && g < gap) { best = k; gap = g; } }
  return best;
}

interface Person { lab: boolean; first: (string | null)[]; second: (string | null)[] | null }
const people: Person[] = rows.map(r => {
  const lab = col(r, 'mode') === 'lab';
  const get = (part: number) => Array.from({ length: 12 }, (_, i) => {
    const t = col(r, `p${part}${String(i + 1).padStart(2, '0')}`); return t === '' || t === undefined ? null : t; });
  return { lab, first: get(1), second: col(r, 'b201') === '' ? null : get(2) };
});

const compile = (m: Model) => ({
  lab: before(true).map(i => new Asked(m, asText(i.program))),
  online: before(false).map(i => new Asked(m, asText(i.program))),
  second: after().map(i => new Asked(m, asText(i.program))),
});
type Compiled = ReturnType<typeof compile>;
const itemsFor = (c: Compiled, p: Person, part: 1 | 2) => (part === 2 ? c.second : p.lab ? c.lab : c.online);

// ---------- 1. How many real wrong answers does the book have a name for? ----------
function coverage(c: Compiled) {
  let wrong = 0, named = 0, chanceHits = 0, chanceTries = 0, tenfold = 0, answered = 0; const by = new Map<string, number>();
  for (const part of [1, 2] as const) for (const p of people) {
    const typed = part === 1 ? p.first : p.second; if (!typed) continue;
    const items = itemsFor(c, p, part);
    typed.forEach((t, i) => {
      if (t === null) return; answered++;
      const q = items[i], keys = [...new Set(q.paths.map(x => x.answer))], k = match(t, keys);
      if (k === q.right) return;
      wrong++;
      if (k) {
        named++;
        const path = q.paths.filter(x => x.answer === k).sort((a, b) => a.path.forks.filter(f => f.taken).length - b.path.forks.filter(f => f.taken).length)[0];
        const idea = path.path.forks.map(f => (f.taken ? f.ideas[f.taken] ?? 'another number' : null)).filter(Boolean).join(' + ');
        by.set(idea, (by.get(idea) ?? 0) + 1);
      } else if (Math.abs(Number(t) * 10 - val(unkey(q.right))) < 0.006 || Math.abs(Number(t) / 10 - val(unkey(q.right))) < 0.0006) tenfold++;
      // Coincidence check: would this wrong answer also have been "explained" on some other problem?
      items.forEach((o, j) => { if (j === i || o.right === q.right) return; chanceTries++; const kk = match(t, [...new Set(o.paths.map(x => x.answer))]); if (kk && kk !== o.right) chanceHits++; });
    });
  }
  return { answered, wrong, named, share: named / wrong, coincidence: chanceHits / chanceTries, tenfold, by: Object.fromEntries([...by].sort((a, b) => b[1] - a[1]).slice(0, 16)) };
}

// ---------- 2. Fit the reader model to people's first 12 answers ----------
const S = 4, I = 7, STATES = 1 << (S + I);
function likelihoods(items: Asked[], typed: (string | null)[], skip = -1): Float64Array {
  const L = new Float64Array(STATES).fill(1);
  typed.forEach((t, i) => {
    if (i === skip || t === null) return;
    const q = items[i], a = match(t, [...new Set(q.paths.map(x => x.answer))]) ?? 'other';
    for (let s = 0; s < STATES; s++) L[s] *= q.likelihood(a, s & 15, s >> S);
  });
  return L;
}
function prior(m: Model, level: number): Float64Array {
  const P = new Float64Array(STATES);
  for (let s = 0; s < STATES; s++) {
    let p = 1;
    m.skills.forEach((k, i) => { p *= s & (1 << i) ? k.know[level] : 1 - k.know[level]; });
    m.ideas.forEach((d, i) => { const r = d.rate[(s >> m.skills.findIndex(x => x.id === d.skill)) & 1]; p *= (s >> S) & (1 << i) ? r : 1 - r; });
    P[s] = p;
  }
  return P;
}
function fit(who: Person[], part: 1 | 2, rounds = 12, from = start()): { m: Model; ll: number } {
  let m = structuredClone(from), ll = -Infinity;
  const total = (mm: Model) => { const c = compile(mm), P = [prior(mm, 0), prior(mm, 1)]; let t = 0;
    for (const p of who) { const typed = part === 1 ? p.first : p.second!; const L = likelihoods(itemsFor(c, p, part), typed); let z = 0;
      for (let s = 0; s < STATES; s++) z += L[s] * ((1 - mm.strong) * P[0][s] + mm.strong * P[1][s]); t += Math.log(z); } return t; };
  for (let r = 0; r < rounds; r++) {
    // Expectation, then the best rates given it.
    const c = compile(m), P = [prior(m, 0), prior(m, 1)];
    const lev = [0, 0], know = m.skills.map(() => [0, 0]), hold = m.ideas.map(() => [[0, 0], [0, 0]]);
    for (const p of who) {
      const L = likelihoods(itemsFor(c, p, part), part === 1 ? p.first : p.second!), post = [0, 1].map(l => { const w = l ? m.strong : 1 - m.strong; const q = new Float64Array(STATES); for (let s = 0; s < STATES; s++) q[s] = L[s] * w * P[l][s]; return q; });
      let z = 0; for (const q of post) for (const x of q) z += x;
      post.forEach((q, l) => { for (let s = 0; s < STATES; s++) { const x = q[s] / z; if (x < 1e-9) continue; lev[l] += x;
        m.skills.forEach((_, i) => { if (s & (1 << i)) know[i][l] += x; });
        m.ideas.forEach((d, i) => { const k = (s >> m.skills.findIndex(y => y.id === d.skill)) & 1; hold[i][k][1] += x; if ((s >> S) & (1 << i)) hold[i][k][0] += x; }); } });
    }
    m.strong = lev[1] / (lev[0] + lev[1]);
    m.skills.forEach((k, i) => { k.know = [0, 1].map(l => Math.min(0.995, Math.max(0.005, (know[i][l] + 0.5) / (lev[l] + 1)))) as [number, number]; });
    m.ideas.forEach((d, i) => { d.rate = [0, 1].map(k => Math.max(0.002, (hold[i][k][0] + 0.2) / (hold[i][k][1] + 2))) as [number, number]; });
    if (r % 3 === 2) for (const h of ['slip', 'guess', 'pull'] as const) { // small steps on the habits
      let best = total(m); for (const f of [0.75, 1.33]) { const t = structuredClone(m); t.habits[h] = Math.min(0.97, t.habits[h] * f); const v = total(t); if (v > best) { best = v; m = t; } } ll = best;
    }
  }
  return { m, ll };
}

// ---------- 3. On people it has never seen, can it guess the next answer, wrong ones included? ----------
function crossCheck(part: 1 | 2) {
  const who = people.filter(p => (part === 1 ? true : p.second)), r = rng(7), fold = who.map(() => Math.floor(r() * 5));
  const out = { n: 0, book: 0, popular: 0, wrongN: 0, bookHit: 0, popHit: 0, brierBook: 0, brierPop: 0, bins: Array.from({ length: 10 }, () => [0, 0, 0]) };
  for (let f = 0; f < 5; f++) {
    const train = who.filter((_, i) => fold[i] !== f), { m } = fit(train, part, 9), c = compile(m), P = [prior(m, 0), prior(m, 1)];
    // What most people say on each problem.
    const pop = [true, false].map(lab => itemsFor(c, { lab } as Person, part).map((q, i) => { const keys = [...new Set(q.paths.map(x => x.answer))], n = new Map<string, number>(keys.map(k => [k, 0.5])); n.set('other', 0.5);
      for (const p of train) { if (part === 1 && i === 9 && p.lab !== lab) continue; const t = (part === 1 ? p.first : p.second!)[i]; if (t === null) continue; const k = match(t, keys) ?? 'other'; n.set(k, n.get(k)! + 1); }
      const z = [...n.values()].reduce((a, b) => a + b); return new Map([...n].map(([k, v]) => [k, v / z])); }));
    who.forEach((p, i) => {
      if (fold[i] !== f) return;
      const items = itemsFor(c, p, part), typed = part === 1 ? p.first : p.second!;
      typed.forEach((t, j) => {
        if (t === null) return;
        const L = likelihoods(items, typed, j), q = items[j], keys = [...new Set(q.paths.map(x => x.answer))], got = match(t, keys) ?? 'other';
        const guess = new Map<string, number>([...keys, 'other'].map(k => [k, 0])); let z = 0;
        for (let s = 0; s < STATES; s++) { const w = L[s] * ((1 - m.strong) * P[0][s] + m.strong * P[1][s]); if (!w) continue; z += w; const rd = q.reading(s & 15, s >> S); for (const [k, v] of rd.chances) guess.set(k, guess.get(k)! + w * v); guess.set('other', guess.get('other')! + w * rd.lost); }
        const pb = guess.get(got)! / z, pp = pop[p.lab ? 0 : 1][j].get(got)!, right = guess.get(q.right)! / z, rp = pop[p.lab ? 0 : 1][j].get(q.right)!, y = got === q.right ? 1 : 0;
        out.n++; out.book -= Math.log(pb); out.popular -= Math.log(pp); out.brierBook += (right - y) ** 2; out.brierPop += (rp - y) ** 2;
        const b = out.bins[Math.min(9, Math.floor(right * 10))]; b[0]++; b[1] += right; b[2] += y;
        if (!y && got !== 'other') { out.wrongN++; const top = (mm: Map<string, number>) => [...mm].filter(([k]) => k !== q.right && k !== 'other').sort((a, b) => b[1] - a[1])[0][0]; if (top(guess) === got) out.bookHit++; if (top(pop[p.lab ? 0 : 1][j]) === got) out.popHit++; }
      });
    });
  }
  return { answers: out.n, logLossBook: out.book / out.n, logLossPopular: out.popular / out.n, brierBook: out.brierBook / out.n, brierPopular: out.brierPop / out.n, namedWrong: out.wrongN, exactWrongBook: out.bookHit / out.wrongN, exactWrongPopular: out.popHit / out.wrongN,
    honest: out.bins.filter(b => b[0] > 20).map(b => ({ n: b[0], said: +(b[1] / b[0]).toFixed(3), was: +(b[2] / b[0]).toFixed(3) })) };
}

const here = fileURLToPath(import.meta.url), part = process.argv[2];
if (part) { // one half of the cross-check, run as its own process so both halves use a core each
  process.stdout.write(JSON.stringify(crossCheck(Number(part) as 1 | 2)));
} else {
  const half = (n: number) => new Promise<unknown>((done, fail) => execFile(process.execPath, [here, String(n)], (e, out) => (e ? fail(e) : done(JSON.parse(out)))));
  const halves = Promise.all([half(1), half(2)]);
  const cover = coverage(compile(start())), done = people.filter(p => p.second);
  const one = fit(people, 1), two = fit(done, 2, 12, one.m), again = fit(done, 1, 12, one.m);
  const rate = (m: Model, id: string) => { const k = m.skills.find(s => s.id === id)!.know; return (1 - m.strong) * k[0] + m.strong * k[1]; };
  const reading = Object.fromEntries(one.m.skills.map(s => { const a = rate(again.m, s.id), b = rate(two.m, s.id); return [s.id, { before: a, after: b, learned: (b - a) / (1 - a) }]; }));
  const [first, second] = await halves;
  const out = { people: people.length, finished: done.length, coverage: cover, model: one.m, reading, before: first, after: second };
  writeFileSync(new URL('./real-answers.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(JSON.stringify(out, null, 1));
}
