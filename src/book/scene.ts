// A page is a floor of paper pieces. Each piece can lie flat or stand up, and a "pose" says where every piece goes.
// The floor runs from x = -5 to 5, and from z = 0 at the back wall to z = 6.4 at the front edge.
export type Kind = 'marble' | 'coin' | 'tile' | 'person' | 'door' | 'wheel' | 'bag' | 'bell' | 'die';
export interface Piece { kind: Kind; tone?: Tone; face?: 0 | 1; hat?: boolean; brolly?: boolean; low?: boolean; pips?: [number, number]; of?: [number, number]; prize?: 'car' | 'goat'; size?: number; paper?: string }
/** 0 plain white, 1 the ink that counts, 2 a second colour, 3 pale (out of the picture). */
export type Tone = 0 | 1 | 2 | 3;
export interface Spot { x: number; z: number; up?: number; y?: number; tone?: Tone; face?: 0 | 1; size?: number; gone?: boolean; open?: boolean; turn?: number }
export type Pose = (i: number, p: Piece) => Spot;

/** Rows of pieces, centred, back to front. */
export function grid(n: number, cols: number, gapX: number, gapZ = gapX, cx = 0, cz = 3.3) {
  const rows = Math.ceil(n / cols);
  return (i: number) => {
    const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
    return { x: cx + ((i % cols) - (inRow - 1) / 2) * gapX, z: cz + (r - (rows - 1) / 2) * gapZ };
  };
}
/** Sort pieces into places: the ones that pass go to `yes`, the rest to `no`, each keeping its order. */
export function split(n: number, test: (i: number) => boolean) {
  const order: number[] = []; let a = 0, b = 0;
  for (let i = 0; i < n; i++) order.push(test(i) ? a++ : b++);
  return { order, yes: a, no: b };
}
