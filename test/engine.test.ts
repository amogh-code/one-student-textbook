import test from 'node:test';
import assert from 'node:assert/strict';
import { Readers } from '../src/engine/readers.ts';
import { Asked } from '../src/engine/question.ts';
import { frac, key } from '../src/engine/frac.ts';
import { model } from '../src/book/model.ts';
import { topics } from '../src/book/topics.ts';

const q = (id: string) => topics.flatMap(t => t.versions.map(v => v())).find(x => x.id === id)!, asked = (id: string) => new Asked(model, q(id).program);

test('fractions are the same however you write them', () => { assert.equal(key(frac(2, 4)), key(frac(1, 2))); assert.equal(key(frac(26, 100)), key(frac(13, 50))); });

test('an answer raises the idea that leads to it, exactly as Bayes says', () => {
  const r = new Readers(model, 4), a = asked('given-12-6-4-1'), answer = key(frac(1, 12)), kinds = r.kinds(a), k = model.ideas.findIndex(i => i.id === 'whole-crowd'), bit = 1 << k;
  let top = 0, all = 0; for (const g of kinds) { const l = a.likelihood(answer, g.known, g.held) * g.w; all += l; if (g.held & bit) top += l; }
  const before = r.holds('whole-crowd'), clue = r.hear(a, answer).find(c => c.id === 'whole-crowd')!; assert.ok(Math.abs(clue.after - top / all) < 1e-9); assert.ok(clue.after > before * 2);
});

test('the crowd stays a crowd: shares stay between 0 and 1 after many answers', () => {
  const r = new Readers(model, 9); for (const t of topics) for (const v of t.versions) { const a = new Asked(model, v().program), list = [...a.reading(0, 0).chances.keys()]; r.hear(a, list[list.length - 1]); r.teach(t.id, 0.3); }
  for (const s of model.skills) { const p = r.knows(s.id); assert.ok(p >= 0 && p <= 1.000001); } assert.ok(Math.abs(r.w.reduce((x, y) => x + y, 0) - 1) < 1e-6);
});

test('an answer nobody planned for does not break the book', () => { const r = new Readers(model, 2), a = asked('bag-3-5'); r.hear(a, key(frac(97, 98))); assert.ok(r.knows('count') < 0.7); });
