import { Asked, type Model } from './question.ts';
import { Readers, type Clue } from './readers.ts';
import type { Mind } from './mind.ts';

// Decides which pages this copy of the book needs. It knows nothing about the subject.

export type Sheet = { kind: 'ask' | 'mirror' | 'again' | 'you' | 'copies'; topic: string };
export interface Version { id: string; program: (m: Mind) => string }
export interface Subject<V extends Version> { id: string; first: V[]; later: V[] }
export interface Verdict { right: boolean; idea: string | null; sure: number; added: number; removed: number; skipped: string[] }
export interface Memory { topic: string; id: string; answer: string; right: boolean; idea: string | null; clue: Clue | null }

const LEARN = 0.3;  // of the readers who don't know, how many learn from one page. Measured on "both at once" in the 504.
const MEND = 0.6;   // how many drop a wrong idea after a page that faces it
const SURE = 0.77;  // more than 3 in 4 sure you have it already: the page is torn out

export class Editor<V extends Version> {
  readers: Readers;
  ahead: Sheet[] = [];
  memory: Memory[] = [];
  now: { sheet: Sheet; version?: V; asked?: Asked; idea?: string } | null = null;
  turned = 0;
  readonly subjects: Subject<V>[];
  private model: Model;
  private used = new Set<string>();
  private compiled = new Map<string, Asked>();
  private tries = 0;

  constructor(model: Model, subjects: Subject<V>[], seed = 1) {
    this.model = model; this.subjects = subjects; this.readers = new Readers(model, seed);
    this.ahead = this.plan(0);
  }

  private ask(v: V) { let a = this.compiled.get(v.id); if (!a) this.compiled.set(v.id, (a = new Asked(this.model, v.program))); return a; }

  /** The pages from topic `from` to the end, for the readers you might still be. */
  private plan(from: number): Sheet[] {
    const out: Sheet[] = [];
    for (const s of this.subjects.slice(from)) {
      if (this.readers.safe(s.id) > SURE) continue;
      out.push({ kind: 'ask', topic: s.id });
      const a = this.ask(s.first[0]), right = this.readers.expects(a).get(a.right) ?? 0;
      if (right < 0.55) out.push({ kind: 'mirror', topic: s.id });
    }
    out.push({ kind: 'you', topic: 'you' }, { kind: 'copies', topic: 'you' });
    return out;
  }

  /** The version whose answer will tell the book most about you. */
  private best(list: V[]): V {
    const fresh = list.filter(v => !this.used.has(v.id)), from = fresh.length ? fresh : list;
    return from.map(v => ({ v, bits: this.readers.tells(this.ask(v)) })).sort((a, b) => b.bits - a.bits)[0].v;
  }

  /** Turn to the next page. */
  turn(): Sheet {
    const sheet = this.ahead.shift()!; this.turned++;
    if (sheet.kind === 'ask' || sheet.kind === 'again') {
      const s = this.subjects.find(x => x.id === sheet.topic)!;
      const version = this.best(sheet.kind === 'ask' ? s.first : s.later);
      this.used.add(version.id); this.tries = sheet.kind === 'ask' ? 1 : this.tries + 1;
      this.now = { sheet, version, asked: this.ask(version) };
    } else if (sheet.kind === 'mirror') this.now = { ...this.now!, sheet, idea: this.memory.at(-1)?.idea ?? undefined };
    else this.now = { sheet };
    return sheet;
  }

  /** You answered. Work out why, then re-cut the rest of the book. */
  hear(answer: string): Verdict {
    const { sheet, asked, version } = this.now!, q = asked!, right = answer === q.right, before = this.ahead.slice();
    const story = this.readers.trace(q, answer)[0], idea = right ? null : story?.ideas[0] ?? null;
    const clues = this.readers.hear(q, answer), topic = sheet.topic;
    const clue = (idea && clues.find(c => c.id === idea)) || clues.find(c => c.kind === 'skill' && c.id === topic) || null;
    this.memory.push({ topic, id: version!.id, answer, right, idea, clue });
    this.readers.teach(topic, LEARN);
    const at = this.subjects.findIndex(s => s.id === topic), here: Sheet[] = [];
    if (!right) { here.push({ kind: 'mirror', topic }); if (this.tries < 2 && this.subjects[at].later.length) here.push({ kind: 'again', topic }); }
    const rest = this.plan(at + 1);
    const old = new Set(before.filter(s => s.kind === 'ask').map(s => s.topic)), fresh = new Set(rest.filter(s => s.kind === 'ask').map(s => s.topic));
    this.ahead = [...here, ...rest];
    const count = (list: Sheet[], s: Sheet) => list.filter(x => x.kind === s.kind && x.topic === s.topic).length;
    return {
      right, idea, sure: story?.share ?? 0,
      added: this.ahead.filter(s => !count(before, s)).length, removed: before.filter(s => !count(this.ahead, s)).length,
      skipped: [...old].filter(t => !fresh.has(t)),
    };
  }

  /** You read the page that faces the idea. */
  mended() { const i = this.now?.idea; if (i) this.readers.mend(i, MEND); this.readers.teach(this.now!.sheet.topic, LEARN); }

  /** The moment the book learned most about you. */
  turningPoint(): Memory | null {
    const score = (m: Memory) => (m.clue ? Math.abs(m.clue.after - m.clue.before) + (m.clue.kind === 'idea' ? 0.3 : 0) : -1);
    return this.memory.slice().sort((a, b) => score(b) - score(a))[0] ?? null;
  }
}
