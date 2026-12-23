import * as T from 'three';
import type { Kind, Piece } from '../book/scene.ts';

// Cut-out shapes. Everything is a flat piece of card with its foot at y = 0, facing +z.
export const INK = '#1b2bd6', SECOND = '#e5007d', DARK = '#17103a', WHITE = '#fffdf8';
const depth = 0.05;
const card = (s: T.Shape | T.Shape[], d = depth) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 });
const at = (g: T.BufferGeometry, x: number, y: number, z = 0) => g.translate(x, y, z);
const disc = (r: number, x = 0, y = 0) => { const s = new T.Shape(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
const poly = (pts: [number, number][]) => { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const box = (x: number, y: number, w: number, h: number, r = 0.08) => {
  const s = new T.Shape(); r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return s;
};
const pie = (r: number, a: number, b: number) => { const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(Math.cos(a) * r, Math.sin(a) * r); s.absarc(0, 0, r, a, b, false); s.closePath(); return s; };
const stroke = (pts: T.Vector2[], w: number) => { // a ribbon along a line
  const L: [number, number][] = [], R: [number, number][] = [];
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(); L.push([p.x - d.y * w, p.y + d.x * w]); R.unshift([p.x + d.y * w, p.y - d.x * w]); });
  return poly([...L, ...R]);
};

const person = (() => { const s = new T.Shape(); s.moveTo(-0.38, 0); s.lineTo(0.38, 0); s.bezierCurveTo(0.42, 0.5, 0.34, 0.8, 0.16, 0.86); s.absarc(0, 1.13, 0.3, -1.0, Math.PI + 1.0, false); s.bezierCurveTo(-0.34, 0.8, -0.42, 0.5, -0.38, 0); return s; })();
const hat = poly([[-0.42, 1.28], [0.42, 1.28], [0.42, 1.37], [0.25, 1.37], [0.22, 1.78], [-0.22, 1.78], [-0.25, 1.37], [-0.42, 1.37]]);
const brolly = (() => { const s = new T.Shape(); s.moveTo(-0.62, 0); s.absarc(0, 0, 0.62, Math.PI, 0, true); for (let i = 2; i >= -2; i--) s.absarc(i * 0.248, 0, 0.124, 0, Math.PI, false); return s; })();
const bag = (() => { const s = new T.Shape(); s.moveTo(-1.0, 0); s.lineTo(1.0, 0); s.bezierCurveTo(1.55, 0.7, 1.25, 1.55, 0.62, 1.98); s.lineTo(0.95, 2.45); s.lineTo(0.55, 2.36); s.lineTo(0.3, 2.56); s.lineTo(0, 2.38); s.lineTo(-0.3, 2.56); s.lineTo(-0.55, 2.36); s.lineTo(-0.95, 2.45); s.lineTo(-0.62, 1.98); s.bezierCurveTo(-1.25, 1.55, -1.55, 0.7, -1.0, 0); return s; })();
const bell = (() => { const s = new T.Shape(); s.moveTo(-1.05, 0.35); s.bezierCurveTo(-0.7, 0.62, -0.8, 1.5, -0.55, 1.85); s.bezierCurveTo(-0.35, 2.12, 0.35, 2.12, 0.55, 1.85); s.bezierCurveTo(0.8, 1.5, 0.7, 0.62, 1.05, 0.35); s.closePath(); return s; })();
const goat = [poly([[-0.42, 0], [-0.3, 0], [-0.26, 0.32], [0.18, 0.32], [0.22, 0], [0.34, 0], [0.36, 0.5], [0.52, 0.78], [0.66, 0.72], [0.66, 0.86], [0.44, 1.02], [0.36, 1.2], [0.3, 1.0], [0.14, 1.16], [0.24, 0.92], [0.14, 0.64], [-0.4, 0.66], [-0.5, 0.78], [-0.52, 0.6]])];
const car = [poly([[-0.72, 0.16], [0.72, 0.16], [0.74, 0.44], [0.5, 0.52], [0.3, 0.82], [-0.32, 0.82], [-0.5, 0.52], [-0.74, 0.46]])];
const spiral = Array.from({ length: 34 }, (_, i) => { const t = i / 33, a = 0.4 + t * 9.2, r = 0.05 + t * 0.23; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
const smile = Array.from({ length: 12 }, (_, i) => { const a = Math.PI * (1.15 + 0.7 * (i / 11)); return new T.Vector2(Math.cos(a) * 0.22, 0.03 + Math.sin(a) * 0.22); });

// Small marks: one draw each, and no shadow of their own.
const THIN = new Set(['glint', 'face', 'tail', 'eyes2', 'bagpatch', 'bellband', 'tyres']);
/** A box whose top is part 0 and whose sides are part 1. */
const block = () => {
  const g = new T.BoxGeometry(0.94, 1, 0.94).translate(0, 0.5, 0), i = [...g.index!.array], top = i.splice(12, 6);
  g.setIndex([...top, ...i]); g.clearGroups(); g.addGroup(0, 6, 0); g.addGroup(6, 30, 1); return g;
};
const cache = new Map<string, T.BufferGeometry>();
const once = (k: string, f: () => T.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };

/** Tones for each piece: what a `tone` means depends on what it is. */
const tones: Record<string, [string, string, string, string]> = {
  body: [WHITE, INK, SECOND, '#ffffff'], coin: [WHITE, INK, SECOND, '#ffffff'],
};

export interface Part { mesh: T.Mesh; mat: T.MeshLambertMaterial; tint?: [string, string, string, string] }
export interface Build { group: T.Group; mid: T.Group; tall: number; wide: number; parts: Part[]; hole: T.BufferGeometry | null; block?: boolean; hinge?: T.Group; wheel?: T.Group; cube?: T.Group; swing?: T.Group; faces?: T.Texture[] }

export const edge = new T.MeshLambertMaterial({ color: '#efe9df' });
edge.userData.shared = true;
export function build(p: Piece): Build {
  const group = new T.Group(), mid = new T.Group(); group.add(mid);
  const parts: Part[] = [];
  const put = (key: string, f: () => T.BufferGeometry, color: string | [string, string, string, string], z = 0, parent: T.Object3D = mid) => {
    const tint = Array.isArray(color) ? color : undefined, mat = new T.MeshLambertMaterial({ color: tint ? tint[p.tone ?? 0] : color as string });
    const geo = once(key, f), thin = THIN.has(key), mesh = new T.Mesh(geo, thin ? mat : [mat, edge]); mesh.position.z = z; mesh.castShadow = !thin; mesh.receiveShadow = true; parent.add(mesh); parts.push({ mesh, mat, tint }); return mesh;
  };
  const flat = (key: string, s: () => T.Shape | T.Shape[]) => once('flat-' + key, () => new T.ShapeGeometry(s(), 20));
  const res = (tall: number, wide: number, hole: T.BufferGeometry | null, more: Partial<Build> = {}): Build => ({ group, mid, tall, wide, parts, hole, ...more });

  switch (p.kind as Kind) {
    case 'marble': {
      mid.position.y = 0.55;
      put('marble', () => card(disc(0.55), 0.09), [WHITE, INK, SECOND, '#fff']);
      put('glint', () => card(pie(0.4, 1.75, 2.75), 0.02), p.tone === 1 ? '#8d97ff' : '#d9d2ea', 0.09);
      return res(1.1, 1.1, flat('marble', () => disc(0.55, 0, 0.55)));
    }
    case 'coin': {
      mid.position.y = 0.6;
      put('coin', () => at(card(disc(0.6), 0.1), 0, 0, -0.05), tones.coin);
      const ring = () => { const s = disc(0.52); s.holes.push(disc(0.46)); return s; };
      const mark: [string, string, string, string] = [DARK, WHITE, WHITE, DARK];
      put('face', () => card([ring(), disc(0.055, -0.15, 0.1), disc(0.055, 0.15, 0.1), stroke(smile, 0.035)], 0.02), mark, 0.05);
      const back = new T.Group(); back.rotation.x = Math.PI; mid.add(back);
      put('tail', () => card([ring(), stroke(spiral, 0.035)], 0.02), mark, 0.05, back);
      return res(1.2, 1.2, flat('coin', () => disc(0.6, 0, 0.6)));
    }
    case 'person': {
      put('person', () => card(person), tones.body);
      const face: [string, string, string, string] = [DARK, WHITE, WHITE, '#b9b2cc'];
      put('eyes2', () => card([disc(0.04, -0.1, 1.12), disc(0.04, 0.1, 1.12)], 0.015), face, depth);
      if (p.hat) put('hat', () => card(hat), DARK, 0.055);
      if (p.low) { put('pole2', () => card(box(-0.03, 0.3, 0.06, 1.0, 0.02)), DARK, 0.1); put('brolly2', () => at(card(brolly).scale(1.45, 1.45, 1), 0, 0.98), '#e5007d', 0.14); }
      else if (p.brolly) { put('pole', () => at(card(box(-0.03, 0.35, 0.06, 1.35, 0.02)), 0.5, 0), DARK, 0.1); put('brolly', () => at(card(brolly), 0.5, 1.6), '#e5007d', 0.12); }
      return res(1.5, 0.8, flat('person', () => person));
    }
    case 'tile': {
      // a block that grows out of the page
      const mat = new T.MeshLambertMaterial({ color: p.paper ?? WHITE }), side = new T.MeshLambertMaterial({ color: p.paper ?? '#e9e2d6' });
      const mesh = new T.Mesh(once('block', block), [mat, side]);
      mesh.castShadow = mesh.receiveShadow = true; mid.add(mesh);
      const own: [string, string, string, string] = p.paper ? [p.paper, p.paper, p.paper, p.paper] : [WHITE, INK, SECOND, '#ffffff'];
      parts.push({ mesh, mat, tint: own }, { mesh, mat: side, tint: p.paper ? own : ['#e9e2d6', '#0f1ba0', '#a80060', '#ffffff'] });
      const faces = p.pips ? [dots(p.pips, WHITE, DARK), dots(p.pips, WHITE, INK)] : undefined; if (faces) mat.map = faces[0];
      return res(1, 1, null, { block: true, faces });
    }
    case 'die': {
      const cube = new T.Group(); cube.position.y = 0.5; mid.add(cube);
      const mats = [3, 4, 1, 6, 2, 5].map(n => new T.MeshLambertMaterial({ map: dots([n], WHITE, DARK) }));
      const mesh = new T.Mesh(once('die', () => new T.BoxGeometry(1, 1, 1)), mats); mesh.castShadow = mesh.receiveShadow = true; cube.add(mesh);
      return res(1, 1, null, { block: true, cube });
    }
    case 'wheel': {
      const [w, n] = p.of!, R = 2.1, wheel = new T.Group(); mid.position.y = R; mid.add(wheel);
      const step = (Math.PI * 2) / n, a0 = Math.PI / 2 - (w * step) / 2;
      const base = put('wheel', () => card(disc(R), 0.12), WHITE, 0, wheel); base.position.z = 0;
      for (let i = 0; i < n; i++) put(`pie-${n}-${i}-${w}`, () => card(pie(R - 0.12, a0 + i * step + 0.02, a0 + (i + 1) * step - 0.02), 0.03), i < w ? INK : i % 2 ? '#f3e9dc' : '#fffdf8', 0.12, wheel);
      put('hub', () => card(disc(0.2), 0.08), DARK, 0.15, mid);
      put('point', () => card(poly([[-0.24, R + 0.32], [0.24, R + 0.32], [0, R - 0.34]]), 0.06), '#e5007d', 0.2, mid);
      return res(R * 2, R * 2, flat('wheel', () => disc(R, 0, R)), { wheel });
    }
    case 'bag': {
      put('bag', () => card(bag, 0.1), INK);
      put('bagband', () => card(box(-0.74, 1.86, 1.48, 0.2, 0.1), 0.05), '#ffc93c', 0.1);
      put('bagpatch', () => card([disc(0.17, -0.62, 0.7), disc(0.17, 0.66, 1.2), disc(0.17, 0.3, 0.42), disc(0.17, -0.18, 1.35), disc(0.17, 0.05, 0.85)], 0.02), '#5b68ff', 0.1);
      return res(2.5, 2.6, null);
    }
    case 'bell': {
      const swing = new T.Group(); swing.position.y = 2.2; mid.add(swing);
      const inner = new T.Group(); inner.position.y = -2.2; swing.add(inner);
      put('clapper', () => card(disc(0.24, 0, 0.22), 0.06), DARK, -0.05, inner);
      put('bell', () => card(bell, 0.12), '#ffc93c', 0, inner);
      put('bellband', () => card(box(-0.86, 0.55, 1.72, 0.12, 0.06), 0.03), DARK, 0.12, inner);
      put('bellloop', () => { const s = disc(0.24, 0, 2.2); s.holes.push(disc(0.13, 0, 2.2)); return card(s, 0.08); }, DARK, 0, inner);
      return res(2.4, 2.1, null, { swing });
    }
    case 'door': {
      const W = 1.6, H = 2.3, frame = () => { const s = box(-W / 2 - 0.12, 0, W + 0.24, H + 0.14, 0.06); s.holes.push(box(-W / 2, 0.02, W, H - 0.02, 0.02)); return card(s, 0.1); };
      put('dback', () => card(box(-W / 2, 0, W, H, 0.02), 0.02), DARK, -0.03);
      put('dframe', frame, [WHITE, INK, SECOND, '#ffffff']);
      if (p.prize === 'car') { put('car', () => at(card(car, 0.04), 0, 0.1), '#ffc93c', 0.01); put('tyres', () => card([disc(0.17, -0.42, 0.24), disc(0.17, 0.42, 0.24)], 0.03), WHITE, 0.05); }
      else { put('goat', () => at(card(goat, 0.04), -0.04, 0.05).scale(1, 1.05, 1), WHITE, 0.01); }
      const hinge = new T.Group(); hinge.position.set(-W / 2, 0, 0.05); mid.add(hinge);
      put('dleaf', () => at(card(box(0, 0.02, W, H - 0.04, 0.02), 0.05), 0, 0), ['#ff7a9c', INK, SECOND, '#e8dff5'], 0, hinge);
      put('dknob', () => card(disc(0.09, W - 0.22, 1.05), 0.06), '#ffc93c', 0.05, hinge);
      return res(H, W, flat('door', () => box(-W / 2 - 0.12, 0, W + 0.24, H + 0.14, 0.06)), { hinge });
    }
  }
}

const made = new Map<string, T.CanvasTexture>();
/** Dice spots: one face, or two side by side for a pair. */
function dots(n: number[], bg: string, fg: string): T.CanvasTexture {
  const key = n.join() + fg, had = made.get(key); if (had) return had;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
  const alt = fg === INK; x.fillStyle = bg; x.fillRect(0, 0, S, S);
  const P: Record<number, [number, number][]> = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  const face = (v: number, cx: number, cy: number, s: number, card?: string) => {
    if (card) { x.fillStyle = card; x.beginPath(); x.roundRect(cx - s / 2, cy - s / 2, s, s, s * 0.18); x.fill(); }
    x.fillStyle = card ? WHITE : fg; for (const [i, j] of P[v]) { x.beginPath(); x.arc(cx + (i - 1) * s * 0.27, cy + (j - 1) * s * 0.27, s * 0.1, 0, 7); x.fill(); }
  };
  if (alt) { x.fillStyle = INK; x.fillRect(0, 0, S, S); }
  if (n.length === 1) face(n[0], S / 2, S / 2, S * 0.98); else { face(n[0], S * 0.3, S * 0.34, S * 0.46, alt ? '#4c5aff' : DARK); face(n[1], S * 0.7, S * 0.66, S * 0.46, alt ? '#e5007d' : '#e5007d'); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; made.set(key, t); return t;
}
