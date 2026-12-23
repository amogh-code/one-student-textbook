import type { Model } from '../engine/question.ts';

// What the book assumes about a stranger before the first answer.
// `habits` come from 504 real people (research/real-answers.json). The rates marked with a study come from it.
// The rest are starting guesses, and one or two answers are enough to move them.
export const model: Model = {
  strong: 0.5,
  habits: { slip: 0.09, guess: 0.2, pull: 0.45 },
  skills: [
    { id: 'count', needs: [], know: [0.6, 0.97] },
    { id: 'next', needs: ['count'], know: [0.45, 0.93] },
    { id: 'list', needs: ['count'], know: [0.15, 0.7] },
    { id: 'memory', needs: [], know: [0.5, 0.93] },
    { id: 'both', needs: ['count'], know: [0.2, 0.85] },
    { id: 'either', needs: ['count'], know: [0.4, 0.88] },
    { id: 'atleast', needs: ['both'], know: [0.08, 0.6] },
    { id: 'given', needs: ['count'], know: [0.25, 0.75] },
    { id: 'doors', needs: [], know: [0.1, 0.45] },
    { id: 'bell', needs: ['given'], know: [0.05, 0.35] },
    { id: 'long', needs: [], know: [0.15, 0.55] },
  ],
  ideas: [
    { id: 'against', skill: 'count', rate: [0.3, 0.04] },
    { id: 'evens', skill: 'count', rate: [0.25, 0.03] },
    { id: 'put-back', skill: 'next', rate: [0.3, 0.05] },
    { id: 'half-gone', skill: 'next', rate: [0.25, 0.05] },
    { id: 'twins', skill: 'list', rate: [0.6, 0.12] },   // Fischbein & Schnarch 1997: 70 to 78% call 5-6 and 6-6 equally likely
    { id: 'sums', skill: 'list', rate: [0.3, 0.05] },
    { id: 'due', skill: 'memory', rate: [0.35, 0.06] },  // same study: 35% at age 10 to 12, 0 to 10% by 17 and up
    { id: 'streak', skill: 'memory', rate: [0.2, 0.05] },
    { id: 'average', skill: 'both', rate: [0.21, 0.02] },   // fitted to the 504
    { id: 'just-one', skill: 'both', rate: [0.18, 0.02] },  // fitted to the 504
    { id: 'adds-up', skill: 'both', rate: [0.15, 0.02] },
    { id: 'twice', skill: 'either', rate: [0.4, 0.06] },
    { id: 'only-both', skill: 'either', rate: [0.15, 0.03] },
    { id: 'stacks-up', skill: 'atleast', rate: [0.5, 0.1] },
    { id: 'every-time', skill: 'atleast', rate: [0.2, 0.04] },
    { id: 'whole-crowd', skill: 'given', rate: [0.35, 0.08] },
    { id: 'not-listening', skill: 'given', rate: [0.2, 0.05] },
    { id: 'backwards', skill: 'given', rate: [0.33, 0.1] },  // Diaz & Batanero: 33% of 590 students swap the two
    { id: 'two-doors', skill: 'doors', rate: [0.8, 0.15] },
    { id: 'trusts-bell', skill: 'bell', rate: [0.5, 0.15] }, // Casscells 1978: 27 of 60 at a teaching hospital said 95%
    { id: 'before-bell', skill: 'bell', rate: [0.15, 0.05] },
    { id: 'size-blind', skill: 'long', rate: [0.56, 0.12] }, // Tversky & Kahneman 1974: 56% saw no difference
    { id: 'more-is-more', skill: 'long', rate: [0.25, 0.05] },
  ],
};
