import type { Memory } from '../engine/editor.ts';
import { grid, type Piece, type Pose } from './scene.ts';
import type { Beat } from './topics.ts';
import { topics } from './topics.ts';

// The last pages turn the book's own method into a scene. The numbers are the ones it really used on you.
const does: Record<string, string> = {
  against: 'compare the two colours', evens: 'call it fifty-fifty', 'put-back': 'forget the bag changed', 'half-gone': 'count half the change',
  twins: 'see one way, not two', sums: 'count totals, not ways', due: 'say tails is due', streak: 'say heads is hot',
  average: 'meet in the middle', 'just-one': 'look at only one wheel', 'adds-up': 'add the two', twice: 'count someone twice', 'only-both': 'wait for both',
  'stacks-up': 'add the two spins', 'every-time': 'want a win every time', 'whole-crowd': 'keep the whole crowd', 'not-listening': 'skip the clue', backwards: 'turn the question round',
  'two-doors': 'see two equal doors', 'trusts-bell': 'trust the bell', 'before-bell': 'forget the bell', 'size-blind': 'miss the size', 'more-is-more': 'think more is more',
};

export function youPage(m: Memory, said: string): { pieces: Piece[]; beats: Beat[]; counts: [number, number, number] } {
  const c = m.clue!, idea = c.kind === 'idea', topic = topics.find(t => t.id === m.topic)!;
  const A = Math.min(97, Math.max(3, Math.round(100 * c.before))), B = Math.max(1, Math.round(A * c.ifSo)), C = Math.round((100 - A) * c.ifNot);
  const g = grid(100, 20, 0.47, 1.05, 0, 3.6), pieces: Piece[] = Array.from({ length: 100 }, () => ({ kind: 'person' }));
  // Spread the inked ones through the crowd, and keep each group in a fixed order.
  const order = Array.from({ length: 100 }, (_, i) => (i * 37 + 11) % 100), rank = Array(100).fill(0); order.forEach((p, k) => (rank[p] = k));
  const ink = (i: number) => rank[i] < A, stays = (i: number) => (ink(i) ? rank[i] < B : rank[i] - A < C);
  const what = idea ? does[c.id] : `know “${topic.name}”`, size = 0.5;
  const all: Pose = i => ({ ...g(i), up: 1, tone: ink(i) ? 1 : 0, size });
  const some: Pose = i => ({ ...g(i), up: stays(i) ? 1 : 0, tone: ink(i) ? 1 : 0, size });
  const left = Array.from({ length: 100 }, (_, i) => i).filter(stays), n = left.length, cols = Math.min(12, n), h = grid(n, cols, Math.min(1.1, 9 / cols), 1.8, 0, 3.6);
  const close: Pose = i => (stays(i) ? { ...h(left.indexOf(i)), up: 1, tone: ink(i) ? 1 : 0, size: 0.8 } : { ...g(i), size, gone: true });
  return {
    pieces, counts: [A, B, C],
    beats: [
      { say: 'How did the book know?', note: idea ? `100 readers at “${topic.name}”. ${A} of them ${what}.` : `Picture 100 readers. ${A} of them ${what}.`, pose: all },
      { say: `You said ${said}.`, note: 'Everyone who wouldn’t say that, lie down.', pose: some },
      { say: `${B} of the ${n} still standing ${what}.`, note: idea ? 'So the book bet you did too.' : 'So the book bet you did too, and moved on.', pose: close },
      { say: 'That’s the bell page again.', note: 'It’s called Bayes’ theorem. This book ran on it all along.', pose: close },
    ],
  };
}

/** Every copy as a strip of coloured pages. Yours is the one in front. */
export function copiesPage(mine: string[], others: { name: string; pages: string[] }[]): { pieces: Piece[]; beat: Beat } {
  const rows = [...others.map(o => o.pages), mine], pieces: Piece[] = [], at: { r: number; c: number; n: number }[] = [];
  rows.forEach((pages, r) => pages.forEach((id, c) => { pieces.push({ kind: 'tile', paper: topics.find(t => t.id === id)?.paper ?? '#ffffff' }); at.push({ r, c, n: pages.length }); }));
  const twin = others.find(o => o.pages.join() === mine.join()), names = others.map(o => o.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const last = rows.length - 1, gap = Math.min(0.44, 9.2 / Math.max(...rows.map(r => r.length)));
  return {
    pieces,
    beat: {
      say: `Your copy came out at ${mine.length} pages.`, note: twin ? `The same pages as ${twin.name}, one of four pretend readers.` : `Behind it, pretend readers: ${names}. Yours matches none.`,
      pose: i => { const { r, c, n } = at[i], me = r === last; return { x: (c - (n - 1) / 2) * gap, z: me ? 5.5 : 1.2 + r * 0.9, size: gap * 0.92, up: me ? 5 : 1.6 }; },
    },
  };
}
