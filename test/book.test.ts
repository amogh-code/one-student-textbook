import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newCopy, readAs, answerAs, strangers } from '../src/book/book.ts';
import { reopen } from '../src/app/keep.ts';
import { model } from '../src/book/model.ts';
import { topics, type Beat, type Question } from '../src/book/topics.ts';
import { youPage, copiesPage } from '../src/book/you.ts';
import { Asked } from '../src/engine/question.ts';
import { Readers } from '../src/engine/readers.ts';
import { frac, key } from '../src/engine/frac.ts';
import { rng } from '../src/engine/rng.ts';

const all = topics.flatMap(t => t.versions.map(v => v()));
const N = (id: string) => id.split('-').slice(1).map(Number);
const show = (q: Question) => new Asked(model, q.program);

test('every right answer matches a count done from scratch', () => {
  // Nothing here uses the book's own formulas: it lists every outcome and counts.
  const count = (list: boolean[]) => key(frac(list.filter(Boolean).length, list.length));
  const cross = <A, B>(a: A[], b: B[]) => a.flatMap(x => b.map(y => [x, y] as const)), to = (n: number) => Array.from({ length: n }, (_, i) => i);
  for (const q of all) {
    const [a, b, c, d] = N(q.id), right = show(q).right; let want = '';
    if (q.id.startsWith('bag')) want = count(to(a + b).map(i => i < a));
    if (q.id.startsWith('next')) want = count(cross(to(a + b), to(a + b)).filter(([x, y]) => x !== y && x < a).map(([, y]) => y < a));
    if (q.id.startsWith('coins')) want = count(to(2 ** a).map(r => r.toString(2).split('').filter(x => x === '1').length === b));
    if (q.id.startsWith('dice')) want = count(cross(to(6), to(6)).map(([x, y]) => x + y + 2 === a));
    if (q.id.startsWith('spins')) want = count(cross(to(b), to(d)).map(([x, y]) => x < a && y < c));
    if (q.id.startsWith('twice')) want = count(cross(to(a), to(a)).map(([x, y]) => x === 0 || y === 0));
    if (q.id.startsWith('either')) want = count(q.pieces.map(p => !!p.hat || !!p.brolly));
    if (q.id.startsWith('given')) want = count(q.pieces.filter(p => p.brolly && !p.low).map(p => !!p.hat));
    if (q.id.startsWith('bell')) { const sick = cross(to(100), to(10)).filter(([p, r]) => (p < a ? r < b : r >= b)); want = count(sick.map(([p]) => p < a)); }
    if (q.id === 'doors') { const win = (swap: boolean) => cross(to(3), to(3)).filter(([car, pick]) => (swap ? car !== pick : car === pick)).length; want = win(true) > win(false) ? 'swap' : 'stay'; }
    if (q.id === 'long') { const tail = (n: number) => { let p = 0; for (let k = Math.ceil(n * 0.7); k <= n; k++) { let c2 = 1; for (let i = 0; i < k; i++) c2 *= (n - i) / (k - i); p += c2 / 2 ** n; } return p; }; assert.equal(Math.round(tail(10) * 100), 17); assert.equal(Math.round(tail(100) * 1e5), 4); want = tail(10) > tail(100) ? 'ten' : 'hundred'; }
    if (q.id.startsWith('run')) want = 'same';
    assert.equal(right, want, q.id);
  }
});

test('the picture agrees with the answer: count what stands up', () => {
  for (const q of all.filter(q => !q.cards)) {
    const on = q.pieces.map((p, i) => ({ p, s: q.right.pose(i, p) })).filter(o => !o.s.gone && !['wheel', 'bag', 'bell', 'die'].includes(o.p.kind)), kept = q.topic === 'next' ? on.slice(1) : on;
    const group = q.topic === 'list' && q.id.startsWith('coins') ? N(q.id)[0] : 1, ink = kept.filter(o => (o.s.tone ?? o.p.tone ?? 0) === 1).length / group, total = kept.length / group;
    assert.equal(key(frac(ink, total)), show(q).right, `${q.id}: ${ink} of ${total}`); assert.ok(q.right.say.replace(/\u00a0/g, ' ').startsWith(`${ink} out of ${total}`), `${q.id}: says ${q.right.say}`);
  }
});

test('every wrong idea has a page that faces it, and no page is unreachable', () => {
  for (const q of all) {
    const ideas = new Set(show(q).paths.flatMap(p => p.path.forks.map(f => (f.taken ? f.ideas[f.taken] : null)).filter(Boolean) as string[]));
    for (const i of ideas) assert.ok(q.mirror[i], `${q.id} has no page for ${i}`); for (const i of Object.keys(q.mirror)) assert.ok(ideas.has(i), `${q.id}: nobody can reach ${i}`);
  }
});

test('nothing on a page is off the page, and the words are short', () => {
  const beat = (id: string, q: { pieces: Question['pieces'] }, b: Pick<Beat, 'say' | 'note' | 'pose'>) => {
    assert.ok(b.say.length <= 52, `${id}: "${b.say}"`); assert.ok((b.note ?? '').length <= 82, `${id}: "${b.note}"`); assert.ok(!/undefined|NaN|null/.test(b.say + (b.note ?? '')), id);
    q.pieces.forEach((p, i) => { const s = b.pose(i, p); if (s.gone) return; for (const v of [s.x, s.z, s.up ?? 0, s.size ?? 1]) assert.ok(Number.isFinite(v), `${id} piece ${i}`); assert.ok(Math.abs(s.x) <= 5.05 && s.z >= 0 && s.z <= 6.2, `${id} piece ${i} at ${s.x}, ${s.z}`); });
  };
  for (const q of all) { beat(q.id, q, { say: q.say, note: q.note, pose: q.ask }); beat(q.id, q, q.right); for (const [i, bs] of Object.entries(q.mirror)) bs.forEach(b => beat(`${q.id} ${i}`, q, b)); }
});

test('two hundred random readers all reach the last page of a sound book', () => {
  const sizes = new Set<number>(), books = new Set<string>();
  for (let k = 0; k < 200; k++) {
    const r = rng(k + 1), c = newCopy(k + 1), who = { name: '', seed: k, knows: model.skills.filter(() => r() < (k % 10) / 9).map(s => s.id), holds: model.ideas.filter(() => r() < 0.4).map(s => s.id) }, log: string[] = []; let n = 0;
    while (c.ahead.length) {
      assert.ok(++n < 60); const s = c.turn(); log.push(s.kind[0] + s.kind[1] + s.topic);
      if (s.kind === 'ask' || s.kind === 'again') { const q = c.now!.version!, wild = r() < 0.15, a = wild ? key(frac(Math.floor(r() * 101), 1 + Math.floor(r() * 100))) : answerAs(who, q, r), v = c.hear(q.cards && wild ? q.cards[0].key : a); if (v.idea) assert.ok(q.mirror[v.idea], `${q.id} ${v.idea}`); if (!v.right) assert.equal(c.ahead[0].kind, 'mirror'); }
      else if (s.kind === 'mirror') c.mended();
    }
    assert.deepEqual(log.slice(-2), ['yoyou', 'coyou']); const m = c.turningPoint()!; const y = youPage(m, m.answer), [A, B, C] = y.counts; assert.ok(A > 0 && B > 0 && B <= A && C >= 0 && A + C <= 100, `${y.counts}`);
    for (const b of y.beats) { assert.ok(b.say.length < 62 && !/undefined|NaN/.test(b.say + b.note), b.say); y.pieces.forEach((p, i) => { const s = b.pose(i, p); assert.ok(s.gone || Math.abs(s.x) < 5.1); }); }
    sizes.add(n); books.add(log.join(' '));
  }
  assert.ok(books.size > 100, `only ${books.size} different books`); assert.ok(sizes.size > 10);
});

test('the pretend readers get four different books, and the last page can show them', () => {
  const b = strangers.map(s => readAs(s).pages.map(p => p.topic)); assert.equal(new Set(b.map(x => x.join())).size, 4);
  const page = copiesPage(b[0], strangers.map((s, i) => ({ name: s.name, pages: b[i] }))); page.pieces.forEach((p, i) => assert.ok(Math.abs(page.beat.pose(i, p).x) < 5.1));
});

test('a book you come back to is the same book, at the same page', () => {
  for (const s of strangers) for (let run = 0; run < 12; run++) {
    const seed = s.seed * 31 + run, copy = newCopy(seed), r = rng(seed), answers: string[] = []; let at = 0;
    while (copy.ahead.length) {
      const sheet = copy.turn(); at++;
      if (sheet.kind === 'ask' || sheet.kind === 'again') { const a = answerAs(s, copy.now!.version!, r); answers.push(a); copy.hear(a); } else if (sheet.kind === 'mirror') copy.mended();
      const back = reopen({ v: 2, seed, at, done: true, answers, words: [] }); assert.ok(back);
      assert.deepEqual(back.copy.ahead, copy.ahead); assert.equal(back.copy.turned, copy.turned); assert.equal(back.copy.now?.version?.id, copy.now?.version?.id);
    }
  }
  assert.equal(reopen({ v: 2, seed: 5, at: 4, done: true, answers: [], words: [] }), null); // a save that doesn't add up is dropped
});

test('one idea opened alone asks about that idea and nothing else', () => {
  for (const t of topics) for (let seed = 1; seed <= 12; seed++) {
    const c = newCopy(seed, t.id); let n = 0;
    while (c.ahead.length) {
      assert.ok(++n < 12, t.id); const s = c.turn(); if (s.kind === 'you' || s.kind === 'copies') continue; assert.equal(s.topic, t.id);
      if (s.kind === 'mirror') { c.mended(); continue; }
      const q = c.now!.asked!, wrong = q.paths.map(p => p.answer).find(a => a !== q.right); c.hear(seed % 2 && wrong ? wrong : q.right);
    }
  }
});

test('the numbers printed on the site are the real ones', () => {
  const page = (f: string) => readFileSync(new URL(`../${f}.html`, import.meta.url), 'utf8');
  assert.match(page('product'), new RegExp(`${topics.length} ideas\\. Open any one`)); assert.equal([...page('product').matchAll(/play\.html\?page=(\w+)/g)].map(m => m[1]).join(), topics.map(t => t.id).join());
  assert.match(page('about'), new RegExp(`<b[^>]*>${topics.length}</b>`)); assert.equal(new Readers(model, 1).n.toLocaleString('en'), '4,096'); assert.match(page('made'), /The book keeps 4,096/); assert.match(page('made'), new RegExp(`knows ${model.ideas.length} wrong ideas`));
});
