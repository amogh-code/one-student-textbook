// A question is written as a small program that can be solved in more than one way.
// At each fork there is the right way and the ways people really go. Running every
// path gives every answer a person could reach, and the ideas that lead there.

export interface Way<T> { to: T; idea?: string }
export interface Fork { skill: string; ideas: (string | null)[]; taken: number }
export interface Path<A> { answer: A; forks: Fork[] }

export class Mind {
  forks: Fork[] = [];
  private script: number[];
  constructor(script: number[] = []) { this.script = script; }

  /** The right way first, then the other ways. A way with no idea named is a plain slip. */
  choose<T>(skill: string, right: T, ...ways: Way<T>[]): T {
    const taken = this.script[this.forks.length] ?? 0;
    this.forks.push({ skill, ideas: [null, ...ways.map(w => w.idea ?? null)], taken });
    return taken === 0 ? right : ways[taken - 1].to;
  }
}

/** Every path through a program, by running it again for each combination of forks. */
export function paths<A>(program: (m: Mind) => A): Path<A>[] {
  const out: Path<A>[] = [];
  const todo: number[][] = [[]];
  while (todo.length) {
    const script = todo.pop()!;
    const m = new Mind(script);
    const answer = program(m);
    out.push({ answer, forks: m.forks });
    const took = m.forks.map(f => f.taken);
    for (let i = script.length; i < m.forks.length; i++)
      for (let j = 1; j < m.forks[i].ideas.length; j++) todo.push([...took.slice(0, i), j]);
  }
  return out;
}

/** How people behave at a fork. Fitted to real answers in research/real-answers.ts. */
export interface Habits { slip: number; guess: number; pull: number }

/** The chance of taking a branch, for someone who knows the skill or not and holds some of the ideas. */
export function branch(f: Fork, taken: number, knows: boolean, holds: (idea: string) => boolean, h: Habits): number {
  const held = f.ideas.filter(i => i && holds(i)).length;
  const others = f.ideas.length - 1;
  if (held) {
    // A held idea answers first, even in people who know better.
    if (taken && f.ideas[taken] && holds(f.ideas[taken]!)) return h.pull / held;
    return taken ? 0 : (1 - h.pull) * (knows ? 1 - h.slip : h.guess);
  }
  if (knows) return taken ? (h.slip * 0.5) / Math.max(1, others) : 1 - h.slip;
  return taken ? ((1 - h.guess) * 0.5) / Math.max(1, others) : h.guess;
}
