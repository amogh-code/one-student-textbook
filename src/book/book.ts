import { Editor, type Subject } from '../engine/editor.ts';
import { rng, type Rng } from '../engine/rng.ts';
import { Asked } from '../engine/question.ts';
import { model } from './model.ts';
import { topics, type Question } from './topics.ts';

export type Copy = Editor<Question>;
const subjects = (): Subject<Question>[] => topics.map(t => {
  const all = t.versions.map(v => v());
  return { id: t.id, first: t.id === 'list' ? all.slice(0, 2) : all, later: all.length > 1 ? (t.id === 'list' ? all.slice(1) : all) : [] };
});
/** A whole book, or with `only` a single idea on its own. */
export const newCopy = (seed: number, only?: string): Copy => new Editor(model, subjects().filter(s => !only || s.id === only), seed);

/** A pretend reader with known habits, for the demo, the shelf and the tests. */
export interface Stranger { name: string; knows: string[]; holds: string[]; seed: number }
export const strangers: Stranger[] = [
  { name: 'Asha', knows: ['memory'], holds: ['against', 'put-back', 'twins', 'just-one', 'twice', 'stacks-up', 'whole-crowd', 'two-doors', 'trusts-bell', 'size-blind'], seed: 11 },
  { name: 'Dev', knows: ['count', 'next', 'both', 'either', 'list'], holds: ['due', 'backwards', 'two-doors', 'trusts-bell'], seed: 5 },
  { name: 'Mei', knows: ['count', 'next', 'list', 'memory', 'both', 'either', 'atleast', 'given', 'doors', 'bell', 'long'], holds: [], seed: 3 },
  { name: 'Tomas', knows: ['next', 'either'], holds: ['evens', 'streak', 'average', 'sums', 'every-time', 'two-doors', 'size-blind'], seed: 21 },
];
export function answerAs(s: Stranger, q: Question, r: Rng): string {
  const a = new Asked(model, q.program), bit = (list: { id: string }[], has: string[]) => list.reduce((m, x, i) => (has.includes(x.id) ? m | (1 << i) : m), 0);
  const known = bit(model.skills, s.knows), held = bit(model.ideas, s.holds);
  // A stranger is more consistent than a real person, so the demo is easy to follow.
  const mine = a.paths.filter(p => p.path.forks.some(f => f.taken && f.ideas[f.taken] && s.holds.includes(f.ideas[f.taken]!)));
  if (mine.length) return mine[0].answer;
  if (s.knows.includes(q.topic)) return a.right;
  const { chances } = a.reading(known, held); let u = r() * [...chances.values()].reduce((x, y) => x + y, 0);
  for (const [k, p] of chances) if ((u -= p) <= 0) return k;
  return a.right;
}
/** Read a whole copy as someone else. Returns every page they saw. */
export function readAs(s: Stranger): { copy: Copy; pages: { kind: string; topic: string }[] } {
  const copy = newCopy(s.seed), r = rng(s.seed * 97), pages: { kind: string; topic: string }[] = [], me = { ...s, holds: s.holds.slice(), knows: s.knows.slice() };
  while (copy.ahead.length) {
    const sheet = copy.turn(); pages.push(sheet);
    if (copy.now!.version && sheet.kind !== 'mirror') copy.hear(answerAs(me, copy.now!.version, r));
    else if (sheet.kind === 'mirror') { copy.mended(); me.holds = me.holds.filter(h => h !== copy.now!.idea); if (!me.knows.includes(sheet.topic)) me.knows.push(sheet.topic); }
  }
  return { copy, pages };
}
