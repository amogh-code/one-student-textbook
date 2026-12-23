import { rng, type Rng } from './rng.ts';
import type { Asked, Model } from './question.ts';

export interface Trace { ideas: string[]; share: number }
/** The numbers behind one change of mind, kept so the last page can show them. */
export interface Clue { kind: 'idea' | 'skill'; id: string; before: number; ifSo: number; ifNot: number; after: number }

/**
 * The book's picture of you: a crowd of imaginary readers. Each knows some things and holds some
 * wrong ideas. Every answer thins out the ones who would have answered differently (a particle filter).
 */
export class Readers {
  readonly n: number;
  readonly model: Model;
  known: Uint32Array; held: Uint32Array; strong: Uint8Array; w: Float64Array;
  private r: Rng;
  private si: Map<string, number>;
  private ii: Map<string, number>;

  constructor(model: Model, seed = 1, n = 4096) {
    this.model = model; this.n = n; this.r = rng(seed);
    this.si = new Map(model.skills.map((s, i) => [s.id, i]));
    this.ii = new Map(model.ideas.map((s, i) => [s.id, i]));
    this.known = new Uint32Array(n); this.held = new Uint32Array(n);
    this.strong = new Uint8Array(n); this.w = new Float64Array(n).fill(1 / n);
    for (let i = 0; i < n; i++) this.draw(i, this.r() < model.strong ? 1 : 0);
  }

  copy(): Readers {
    const c = Object.create(Readers.prototype) as Readers;
    Object.assign(c, this);
    c.known = this.known.slice(); c.held = this.held.slice(); c.strong = this.strong.slice(); c.w = this.w.slice();
    (c as any).r = rng(Math.floor(this.r() * 1e9));
    return c;
  }

  private draw(i: number, strong: number) {
    this.strong[i] = strong;
    let known = 0, held = 0;
    this.model.skills.forEach((s, k) => { if (this.r() < this.knowRate(k, known, strong)) known |= 1 << k; });
    this.model.ideas.forEach((m, k) => { if (this.r() < m.rate[(known >> this.si.get(m.skill)!) & 1]) held |= 1 << k; });
    this.known[i] = known; this.held[i] = held;
  }
  private knowRate(k: number, known: number, strong: number) {
    const s = this.model.skills[k];
    const ready = s.needs.every(n => known & (1 << this.si.get(n)!));
    return s.know[strong] * (ready ? 1 : 0.25);
  }

  /** Weighted share of the crowd for which `f` holds. */
  share(f: (known: number, held: number) => boolean): number {
    let a = 0; for (let i = 0; i < this.n; i++) if (f(this.known[i], this.held[i])) a += this.w[i]; return a;
  }
  knows(id: string) { const b = 1 << this.si.get(id)!; return this.share(k => !!(k & b)); }
  holds(id: string) { const b = 1 << this.ii.get(id)!; return this.share((_, h) => !!(h & b)); }
  /** Knows the skill and none of its wrong ideas gets in the way. */
  safe(id: string) {
    const b = 1 << this.si.get(id)!; let im = 0;
    this.model.ideas.forEach((m, k) => { if (m.skill === id) im |= 1 << k; });
    return this.share((k, h) => !!(k & b) && !(h & im));
  }

  /** The crowd boiled down to the few kinds of reader that matter for one question. */
  kinds(q: Asked): { known: number; held: number; w: number }[] {
    const m = new Map<number, { known: number; held: number; w: number }>();
    for (let i = 0; i < this.n; i++) {
      const known = this.known[i] & q.skillMask, held = this.held[i] & q.ideaMask, k = known * 131072 + held;
      const g = m.get(k); if (g) g.w += this.w[i]; else m.set(k, { known, held, w: this.w[i] });
    }
    return [...m.values()];
  }

  /** What answers the book expects, before you give one. */
  expects(q: Asked): Map<string, number> {
    const out = new Map<string, number>();
    for (const g of this.kinds(q)) for (const [a, p] of q.reading(g.known, g.held).chances) out.set(a, (out.get(a) ?? 0) + g.w * p);
    return out;
  }

  /** How much one answer is expected to tell the book, in bits. */
  tells(q: Asked): number {
    const kinds = this.kinds(q), total = new Map<string, number>(); let lost = 0, inside = 0;
    const h = (p: number) => (p > 0 ? -p * Math.log2(p) : 0);
    for (const g of kinds) {
      const r = q.reading(g.known, g.held); let e = h(r.lost);
      for (const [a, p] of r.chances) { total.set(a, (total.get(a) ?? 0) + g.w * p); e += h(p); }
      lost += g.w * r.lost; inside += g.w * e;
    }
    let e = h(lost); for (const p of total.values()) e += h(p);
    return Math.max(0, e - inside);
  }

  /** Which ideas could have produced this answer, best story first. */
  trace(q: Asked, answer: string): Trace[] {
    const kinds = this.kinds(q), by = new Map<string, number>(); let sum = 0;
    for (const { answer: a, path } of q.paths) {
      if (a !== answer) continue;
      const p = kinds.reduce((s, g) => s + g.w * q.chance(path, g.known, g.held), 0);
      const ideas = [...new Set(path.forks.map(f => f.ideas[f.taken]).filter((x): x is string => !!x))].sort().join('+');
      by.set(ideas, (by.get(ideas) ?? 0) + p); sum += p;
    }
    return [...by].map(([k, p]) => ({ ideas: k ? k.split('+') : [], share: p / (sum || 1) })).sort((a, b) => b.share - a.share);
  }

  /** Learn from an answer. Returns what it did to each belief it touched. */
  hear(q: Asked, answer: string): Clue[] {
    const like = new Float64Array(this.n); let total = 0;
    for (let i = 0; i < this.n; i++) { like[i] = q.likelihood(answer, this.known[i], this.held[i]); total += this.w[i] * like[i]; }
    const clue = (kind: 'idea' | 'skill', id: string, bit: number, arr: Uint32Array): Clue => {
      let yes = 0, yesLike = 0; for (let i = 0; i < this.n; i++) if (arr[i] & bit) { yes += this.w[i]; yesLike += this.w[i] * like[i]; }
      const no = 1 - yes;
      return { kind, id, before: yes, ifSo: yes ? yesLike / yes : 0, ifNot: no > 1e-9 ? (total - yesLike) / no : 0, after: total ? yesLike / total : yes };
    };
    const clues: Clue[] = [];
    this.model.ideas.forEach((m, k) => { if (q.ideaMask & (1 << k)) clues.push(clue('idea', m.id, 1 << k, this.held)); });
    this.model.skills.forEach((s, k) => { if (q.skillMask & (1 << k)) clues.push(clue('skill', s.id, 1 << k, this.known)); });
    if (total > 0) for (let i = 0; i < this.n; i++) this.w[i] = (this.w[i] * like[i]) / total;
    this.refresh();
    return clues.sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before));
  }

  /** A page was read. Some of the readers who didn't know this now do. */
  teach(skill: string, rate: number) {
    const k = this.si.get(skill)!, b = 1 << k, needs = this.model.skills[k].needs;
    for (let i = 0; i < this.n; i++) {
      if (this.known[i] & b) continue;
      const ready = needs.every(n => this.known[i] & (1 << this.si.get(n)!));
      if (this.r() < rate * (ready ? 1 : 0.3)) this.known[i] |= b;
    }
  }
  /** A page answered a wrong idea head on. */
  mend(idea: string, rate: number) {
    const b = 1 << this.ii.get(idea)!;
    for (let i = 0; i < this.n; i++) if (this.held[i] & b && this.r() < rate) this.held[i] &= ~b;
  }

  /** Copy the likely readers over the unlikely ones, and let a few change so no belief is ever final. */
  private refresh() {
    let s = 0; for (let i = 0; i < this.n; i++) s += this.w[i] ** 2;
    if (1 / s < this.n * 0.6) {
      const known = this.known.slice(), held = this.held.slice(), strong = this.strong.slice();
      let c = 0, j = 0; const u = this.r() / this.n;
      for (let i = 0; i < this.n; i++) {
        const t = u + i / this.n;
        while (c + this.w[j] < t && j < this.n - 1) c += this.w[j++];
        this.known[i] = known[j]; this.held[i] = held[j]; this.strong[i] = strong[j];
      }
      this.w.fill(1 / this.n);
    }
    for (let i = 0; i < this.n; i++) if (this.r() < 0.02) {
      const k = Math.floor(this.r() * this.model.ideas.length), m = this.model.ideas[k], b = 1 << k;
      if (this.r() < m.rate[(this.known[i] >> this.si.get(m.skill)!) & 1]) this.held[i] |= b; else this.held[i] &= ~b;
      const s2 = Math.floor(this.r() * this.model.skills.length);
      if (this.r() < 0.3) { if (this.r() < this.knowRate(s2, this.known[i], this.strong[i])) this.known[i] |= 1 << s2; else this.known[i] &= ~(1 << s2); }
    }
  }
}
