import { paths, branch, type Mind, type Path, type Habits } from './mind.ts';

/** What one imaginary reader is like: which skills they have, which wrong ideas they hold. */
export interface Model {
  skills: { id: string; needs: string[]; know: [number, number] }[]; // chance of knowing it: unsure reader, strong reader
  ideas: { id: string; skill: string; rate: [number, number] }[];    // chance of holding it: doesn't know the skill, knows it
  strong: number;                                                     // share of strong readers
  habits: Habits;
}

export interface Reading { chances: Map<string, number>; lost: number }

/** A question with every path run, ready to say how likely any reader is to give any answer. */
export class Asked {
  readonly paths: { answer: string; path: Path<string> }[];
  readonly right: string;
  readonly skillMask: number;
  readonly ideaMask: number;
  private seen = new Map<number, Reading>();
  private model: Model;
  private si: Map<string, number>;
  private ii: Map<string, number>;

  constructor(model: Model, program: (m: Mind) => string) {
    this.model = model;
    this.si = new Map(model.skills.map((s, i) => [s.id, i]));
    this.ii = new Map(model.ideas.map((s, i) => [s.id, i]));
    const all = paths(program);
    this.right = all[0].answer;
    this.paths = all.map(path => ({ answer: path.answer, path }));
    let sm = 0, im = 0;
    for (const p of all) for (const f of p.forks) {
      const s = this.si.get(f.skill); if (s === undefined) throw new Error(`unknown skill ${f.skill}`);
      sm |= 1 << s;
      for (const i of f.ideas) if (i) { const k = this.ii.get(i); if (k === undefined) throw new Error(`unknown idea ${i}`); im |= 1 << k; }
    }
    this.skillMask = sm; this.ideaMask = im;
  }

  chance(p: Path<string>, known: number, held: number): number {
    let q = 1;
    for (const f of p.forks)
      q *= branch(f, f.taken, !!(known & (1 << this.si.get(f.skill)!)), i => !!(held & (1 << this.ii.get(i)!)), this.model.habits);
    return q;
  }

  /** How this kind of reader would answer. `lost` is everything the book has no name for. */
  reading(known: number, held: number): Reading {
    const k = (known & this.skillMask) * 65536 * 2 + (held & this.ideaMask);
    let r = this.seen.get(k);
    if (!r) {
      const chances = new Map<string, number>(); let sum = 0;
      for (const { answer, path } of this.paths) {
        const q = this.chance(path, known, held); sum += q;
        chances.set(answer, (chances.get(answer) ?? 0) + q);
      }
      r = { chances, lost: Math.max(1e-4, 1 - sum) };
      this.seen.set(k, r);
    }
    return r;
  }

  likelihood(answer: string, known: number, held: number): number {
    const r = this.reading(known, held);
    // An answer no path reaches tells us only that the reader is somewhere off the map.
    return r.chances.get(answer) ?? r.lost * 0.1;
  }
}
