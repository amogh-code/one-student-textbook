// Thousands of made-up readers whose real reasons are known, because we picked them.
// Does the book name the right reason? How different do the books come out?
import { newCopy } from '../src/book/book.ts';
import { model } from '../src/book/model.ts';
import { Asked } from '../src/engine/question.ts';
import { rng } from '../src/engine/rng.ts';

const people = 600, r = rng(2024), asked = new Map<string, Asked>();
let wrong = 0, named = 0, hit = 0, slips = 0, calledSlip = 0, pages = 0; const books = new Map<string, number>(), sizes: number[] = [];
for (let k = 0; k < people; k++) {
  const strong = r() < model.strong ? 1 : 0; let known = 0, held = 0; // drawn the way the book imagines a stranger
  model.skills.forEach((s, i) => { const ready = s.needs.every(n => known & (1 << model.skills.findIndex(x => x.id === n))); if (r() < s.know[strong] * (ready ? 1 : 0.25)) known |= 1 << i; });
  model.ideas.forEach((m, i) => { if (r() < m.rate[(known >> model.skills.findIndex(s => s.id === m.skill)) & 1]) held |= 1 << i; });
  const c = newCopy(k + 1), log: string[] = [];
  while (c.ahead.length) {
    const s = c.turn(); log.push(s.kind + s.topic); if (s.kind === 'mirror') { c.mended(); continue; } if (!c.now!.version) continue;
    const q = c.now!.version; let a = asked.get(q.id); if (!a) asked.set(q.id, (a = new Asked(model, q.program)));
    let u = r(), path = a.paths[0]; for (const p of a.paths) if ((u -= a.chance(p.path, known, held)) <= 0) { path = p; break; }
    const why = path.path.forks.map(f => (f.taken ? f.ideas[f.taken] : null)).find(Boolean) ?? null, v = c.hear(path.answer);
    if (path.answer === a.right) continue; wrong++; if (!why) { slips++; if (!v.idea) calledSlip++; } else { named++; if (v.idea === why) hit++; }
  }
  pages += log.length; sizes.push(log.length); const b = log.join(); books.set(b, (books.get(b) ?? 0) + 1);
}
sizes.sort((a, b) => a - b); const pc = (a: number, b: number) => `${Math.round((100 * a) / b)}%`;
console.log(`${people} readers, ${wrong} wrong answers`);
console.log(`a wrong idea was behind ${named}; the book named the right one ${pc(hit, named)} of the time`);
console.log(`a plain slip was behind ${slips}; the book said it couldn't tell ${pc(calledSlip, slips)} of the time`);
console.log(`${books.size} different books; the most common one went to ${Math.max(...books.values())} readers; ${sizes[0]} to ${sizes.at(-1)} pages, middle ${sizes[people / 2]}`);
