import { newCopy, type Copy } from '../book/book.ts';

// Your place in the book, kept on this device only. A copy is fully decided by its seed and your answers,
// so that is all that needs keeping: the book is read again in a blink to get back to your page.
export interface Kept { v: 2; seed: number; at: number; done: boolean; answers: string[]; words: string[] }
const KEY = 'one-student-textbook';
export const keep = (k: Kept) => { try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* private window: the book just won't remember */ } };
export const forget = () => { try { localStorage.removeItem(KEY); } catch { /* same */ } };
export const kept = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null; return k && k.v === 2 && k.at > 0 && Array.isArray(k.answers) ? k : null; } catch { return null; } };

/** Turn back to the page a reader had reached. `heard` says whether that page was already finished. */
export function reopen(k: Kept): { copy: Copy; seen: string[] } | null {
  try {
    const copy = newCopy(k.seed), seen: string[] = []; let a = 0;
    for (let i = 1; i <= k.at; i++) {
      const s = copy.turn(), over = i < k.at || k.done; seen.push(s.topic); if (!over) break;
      if (s.kind === 'ask' || s.kind === 'again') { if (k.answers[a] === undefined) return null; copy.hear(k.answers[a++]); } else if (s.kind === 'mirror') copy.mended();
    }
    return { copy, seen };
  } catch { return null; }
}
