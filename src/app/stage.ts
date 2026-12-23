import * as T from 'three';
import { Spring, calm } from './spring.ts';
import { build, DARK, WHITE, type Build } from './paper.ts';
import { Batch } from './batch.ts';
import type { Piece, Pose, Spot } from '../book/scene.ts';

let tip = 0.1; // how far back standing pieces lean, so they face the reader
const LEAN = 0.16, THICK = 0.062, W = 10.6;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** One piece of card on the page, with a spring on everything it can do. */
class Thing {
  p: Piece; b: Build; root = new T.Group(); fold = new T.Group(); hole: T.Mesh | null = null;
  x: Spring; z: Spring; y: Spring; up: Spring; size: Spring; open: Spring; flip: Spring; wob = new Spring(0, 160, 7); lift = new Spring(0, 210, 12); gone = false;
  hue: { mat: T.MeshLambertMaterial; tint: [string, string, string, string] }[] = []; tone = -1; mix = 1; from: T.Color[] = []; goal: T.Color[] = [];
  spot: Spot; raw: Spot; vy = 0; air = 0; peek = 0; spin = 0; turned = 0; roll: { t: number; a: T.Quaternion; b: T.Quaternion; axis: T.Vector3 } | null = null;
  rested: (() => void) | null = null;

  constructor(p: Piece, s: Spot, holeMat: T.Material) {
    this.p = p; this.b = build(p); this.spot = this.raw = s; this.root.add(this.fold); this.fold.add(this.b.group);
    const heavy = p.kind === 'bag' || p.kind === 'wheel' || p.kind === 'door' || p.kind === 'bell', k = heavy ? 90 : 150, c = heavy ? 11 : 13;
    this.x = new Spring(s.x, k, c); this.z = new Spring(s.z, k, c); this.y = new Spring(s.y ?? 0, k, c);
    this.up = new Spring(0, k, heavy ? 8.5 : 10); this.size = new Spring(0, k, c + 4); this.open = new Spring(0, 70, 8); this.flip = new Spring(s.face ?? p.face ?? 0, 90, 11);
    if (this.b.hole) { this.hole = new T.Mesh(this.b.hole, holeMat); this.hole.rotation.x = -Math.PI / 2; this.hole.position.y = 0.012; this.hole.receiveShadow = true; this.root.add(this.hole); }
    for (const q of this.b.parts) if (q.tint) this.hue.push({ mat: q.mat, tint: q.tint });
    this.root.visible = false;
  }
  go(s: Spot, wait = 0) {
    this.spot = s; const gone = !!s.gone;
    if (!gone || this.size.x > 0.05) { this.x.go(s.x, wait); this.z.go(s.z, wait); this.y.go(s.y ?? 0, wait); } else { this.x.set(s.x); this.z.set(s.z); this.y.set(s.y ?? 0); }
    this.up.go(gone ? 0 : s.up ?? 0, gone ? 0 : wait + 0.12); this.size.go(gone ? 0 : (s.size ?? 1) * (this.p.size ?? 1), gone ? 0.08 : wait);
    this.open.go(s.open ? 1 : 0, wait + 0.5); this.flip.go((s.face ?? this.p.face ?? 0) + Math.round(this.flip.to / 2) * 2, wait);
    const tone = s.tone ?? this.p.tone ?? 0;
    if (tone !== this.tone) { this.from = this.hue.map(h => h.mat.color.clone()); this.goal = this.hue.map(h => new T.Color(h.tint[tone])); this.mix = this.tone < 0 ? 0.99 : -wait * 3; this.tone = tone; }
  }
  /** Tap it. */
  hop(v = 5) { if (this.air <= 0) { this.vy = v; this.air = 0.0001; } this.wob.v += (Math.random() < 0.5 ? -1 : 1) * 7; }

  step(dt: number): boolean {
    let on = false; for (const s of [this.x, this.z, this.y, this.up, this.size, this.open, this.flip, this.wob, this.lift]) on = s.step(dt) || on;
    if (this.air > 0 || this.vy) { this.vy -= 22 * dt; this.air += this.vy * dt; on = true; if (this.air <= 0) { this.air = 0; this.vy = this.vy < -2.4 ? -this.vy * 0.32 : 0; if (!this.vy) { this.rested?.(); this.rested = null; } } }
    if (this.peek > 0) { this.peek -= dt; on = true; if (this.peek <= 0) this.up.go(this.spot.up ?? 0); }
    if (this.b.wheel && Math.abs(this.spin) > 0) { this.turned += this.spin * dt; this.spin *= Math.exp(-1.0 * dt); if (Math.abs(this.spin) < 0.22) { this.spin = 0; this.wob.v += 2; } this.b.wheel.rotation.z = this.turned; on = true; }
    if (this.roll && this.b.cube) { const r = this.roll; r.t = Math.min(1, r.t + dt * 1.25); const e = 1 - (1 - r.t) ** 3; this.b.cube.quaternion.copy(r.a).slerp(r.b, e).premultiply(new T.Quaternion().setFromAxisAngle(r.axis, (1 - e) * 12)); if (r.t >= 1) this.roll = null; on = true; }
    if (this.mix < 1) { this.mix = Math.min(1, this.mix + dt * (calm.on ? 99 : 4)); const m = clamp(this.mix, 0, 1); this.hue.forEach((h, i) => h.mat.color.lerpColors(this.from[i], this.goal[i], m)); on = true; if (this.b.faces && m > 0.5) { const f = this.b.faces[this.tone === 1 ? 1 : 0], mat = this.hue[0].mat; if (mat.map !== f) mat.map = f; mat.color.set('#fff'); } }
    this.lay(); return on;
  }
  private lay() {
    const s = Math.max(0, this.size.x), up = this.up.x, b = this.b, r = this.root; r.visible = s > 0.02; if (!r.visible) return;
    r.position.set(this.x.x, this.y.x, this.z.x); r.scale.setScalar(s); const air = this.air + this.lift.x * 0.16;
    if (b.block) {
      const f = this.fold; f.position.y = air / s; f.rotation.z = this.wob.x * 0.12;
      if (!b.cube) f.scale.set(1, Math.max(0.05, 0.07 + up * 0.62), 1);
      return;
    }
    const hinge = (b.tall / 2) * 0.92, u = clamp(up, -0.05, 1.25), ang = -(1 - u) * (Math.PI / 2) - tip * clamp(u, 0, 1);
    this.fold.position.set(0, 0.02 + air / s, hinge); this.fold.rotation.set(Math.min(0.15, ang), 0, 0);
    b.group.rotation.z = this.wob.x * 0.16 + this.lift.x * 0.03;
    if (this.p.kind === 'coin') { b.mid.rotation.x = this.flip.x * Math.PI; }
    if (b.hinge) b.hinge.rotation.y = -this.open.x * 2.2 - Math.abs(this.wob.x) * 0.25;
    if (b.swing) b.swing.rotation.z = this.wob.x * 0.35;
    if (this.hole) { this.hole.position.z = hinge; this.hole.visible = up > 0.06; }
  }
}

interface Leaf { key: string; color: string; mesh: T.Mesh; y: Spring; z: Spring; x: Spring; out?: { v: T.Vector3; w: T.Vector3; t: number } }
interface Word { mesh: T.Mesh; pop: Spring; out: boolean; tilt: number; kind: 'say' | 'note' }

export interface Layout { top: number; bottom: number; left: number; right: number }

export class Stage {
  r: T.WebGLRenderer; scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 1, 120);
  book = new T.Group(); wall = new T.Group(); floor: T.Mesh; back: T.Mesh; things: Thing[] = []; old: Thing[] = []; batches: Batch[] = []; leaves: Leaf[] = []; words: Word[] = [];
  D = 6.4; zs = 1; W = 1; H = 1; inset: Layout = { top: 0, bottom: 0, left: 0, right: 0 };
  yaw = new Spring(0, 60, 9); nod = new Spring(0, 60, 9); sun: T.DirectionalLight; ground: T.Mesh; low = new Spring(0, 80, 14); foot = new Spring(0, 70, 15);
  holeMat = new T.MeshLambertMaterial({ color: '#888' });
  turning: { t: number; top: T.Mesh; under: T.Mesh; geo: T.BufferGeometry; done: () => void } | null = null;
  dots: T.Mesh[] = []; paper = '#ffffff'; onTap: (i: number, t: Thing) => boolean = () => false; onPage: () => void = () => {}; onSwipe: () => void = () => {};
  raf = 0; last = 0; dead = 0; manual = false; private grain: T.Texture; private fit = '';

  constructor(canvas: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.toneMapping = T.NoToneMapping;
    this.grain = grain();
    this.scene.add(new T.HemisphereLight('#ffffff', '#ffe9f0', 1.75));
    const sun = (this.sun = new T.DirectionalLight('#fffaf0', 1.75)); sun.position.set(-6.5, 13, 11); sun.target.position.set(0, 0.5, 2.6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 40 }); this.scene.add(sun, sun.target);
    this.ground = new T.Mesh(new T.PlaneGeometry(90, 90), new T.ShadowMaterial({ opacity: 0.22, color: '#17103a' })); this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true;
    this.floor = this.page(); this.back = this.page(); this.wall.add(this.back); this.wall.rotation.x = -LEAN;
    this.book.add(this.floor, this.wall, this.ground); this.scene.add(this.book);
    this.size(); this.touch(canvas);
  }

  private page() {
    const m = new T.Mesh(new T.BufferGeometry(), [new T.MeshLambertMaterial({ color: '#fff', map: this.grain }), new T.MeshLambertMaterial({ color: '#fff' })]);
    m.receiveShadow = true; m.castShadow = true; return m;
  }
  private shape(leaf = false) { // a leaf with rounded outer corners, hinged at z = 0
    const s = new T.Shape(), w = W / 2, d = this.D, r = 0.35;
    s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, d - r); s.absarc(w - r, d - r, r, 0, Math.PI / 2, false); s.lineTo(-w + r, d); s.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false); s.closePath();
    const g = new T.ExtrudeGeometry(s, { depth: leaf ? THICK * 0.8 : 0.05, bevelEnabled: false, curveSegments: 6 }), uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + w) / W, pos.getY(i) / d);
    return g;
  }
  /** Fit the whole book between the words on top and the controls below. */
  size(force = false) {
    const el = this.r.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, tall = w / h < 0.8, D = tall ? 8.4 : 6.4, key = [w, h, D, this.inset.top, this.inset.left, this.inset.right, this.foot.x.toFixed(1)].join();
    if (key === this.fit && !force) return; this.fit = key;
    if (w !== this.W || h !== this.H) { this.W = w; this.H = h; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); }
    tip = tall ? 0.42 : 0.12; if (D !== this.D || !this.floor.geometry.attributes.position) {
      this.D = D; this.zs = D / 6.4; const g = this.shape(); this.floor.geometry = g; this.floor.rotation.x = Math.PI / 2; this.floor.position.y = 0;
      this.back.geometry = this.shape(); this.back.position.z = -0.05;
      for (const l of this.leaves) l.mesh.geometry = this.shape(true); for (const t of this.things) this.aim(t, t.raw, 0);
    }
    const cam = this.cam, el2 = tall ? 0.88 : 0.62, dir = new T.Vector3(0, Math.sin(el2), Math.cos(el2)), look = new T.Vector3(0, 1.4, 2.4);
    const aw = w - this.inset.left - this.inset.right, ah = h - this.inset.top - this.foot.x; cam.aspect = w / h; cam.clearViewOffset();
    const deep = -1.3, hw = W / 2 + 0.1, pts = [[-hw, D * Math.cos(LEAN), -D * Math.sin(LEAN)], [hw, D * Math.cos(LEAN), -D * Math.sin(LEAN)], [-hw, 0, D], [hw, 0, D], [-hw, deep, D], [hw, deep, D]].map(p => new T.Vector3(...(p as [number, number, number])));
    let lo = 8, hi = 90, b = { x0: 0, x1: 0, y0: 0, y1: 0 };
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2; cam.position.copy(look).addScaledVector(dir, d); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      b = { x0: 9e9, x1: -9e9, y0: 9e9, y1: -9e9 };
      for (const p of pts) { const q = p.clone().project(cam), X = ((q.x + 1) / 2) * w, Y = ((1 - q.y) / 2) * h; b.x0 = Math.min(b.x0, X); b.x1 = Math.max(b.x1, X); b.y0 = Math.min(b.y0, Y); b.y1 = Math.max(b.y1, Y); }
      if (b.x1 - b.x0 > aw || b.y1 - b.y0 > ah) lo = d; else hi = d;
    }
    const dx = (b.x0 + b.x1) / 2 - (this.inset.left + aw / 2), dy = (b.y0 + b.y1) / 2 - (this.inset.top + ah / 2); cam.setViewOffset(w, h, dx, dy, w, h);
  }

  // ---------- the pages ----------
  tint(color: string) {
    this.paper = color; for (const m of [this.floor, this.back]) { const [a, b] = m.material as T.MeshLambertMaterial[]; a.color.set(color); b.color.set(color); }
    this.holeMat.color.set(color).multiplyScalar(0.62);
  }
  /** Bring the stack in line with the pages still to come. Pages fly out, new ones slide in. */
  stack(list: { key: string; color: string }[], show = true): { added: number; removed: number } {
    const pool = this.leaves.filter(l => !l.out), flying = this.leaves.filter(l => l.out), next: Leaf[] = []; let added = 0;
    list.forEach((s, i) => {
      const k = pool.findIndex(l => l.key === s.key), y = -(i + 1) * THICK - 0.05; let l: Leaf;
      if (k >= 0) l = pool.splice(k, 1)[0];
      else {
        added++; const mats = [new T.MeshLambertMaterial({ color: s.color }), new T.MeshLambertMaterial({ color: s.color })], mesh = new T.Mesh(this.shape(true), mats); mesh.rotation.x = Math.PI / 2; this.book.add(mesh);
        l = { key: s.key, color: s.color, mesh, y: new Spring(y, 120, 15), z: new Spring(show ? 9 : 0, 55, 11), x: new Spring(0, 60, 9) }; l.z.to = 0; l.z.wait = show ? 0.25 + added * 0.16 : 0;
      }
      l.y.go(y); next.push(l);
    });
    pool.forEach((l, i) => { if (!show) this.drop(l); else l.out = { v: new T.Vector3((i % 2 ? 1 : -1) * (7 + Math.random() * 5), 6 + Math.random() * 3, 19), w: new T.Vector3(2 + Math.random() * 3, Math.random() * 2 - 1, (Math.random() - 0.5) * 5), t: -i * 0.13 }; });
    this.leaves = [...next, ...flying, ...(show ? pool : [])]; this.low.go(-(list.length + 1) * THICK - 0.06); if (!show) this.low.set(this.low.to); this.wake(); return { added, removed: pool.length };
  }
  private drop(l: Leaf) { this.book.remove(l.mesh); l.mesh.geometry.dispose(); }

  /** Swing the front leaf up to become the back wall. Its underside carries the next page. */
  turn(color: string): Promise<void> {
    this.clear(); const old = this.paper;
    if (calm.on) { this.tint(color); this.wake(); return Promise.resolve(); }
    const N = 16, geo = new T.BufferGeometry(), pos = new Float32Array((N + 1) * 2 * 3), uv = new Float32Array((N + 1) * 2 * 2), idx: number[] = [];
    for (let i = 0; i <= N; i++) { uv.set([0, i / N, 1, i / N], i * 4); if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mk = (c: string, side: T.Side) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c, map: this.grain, side })); m.castShadow = side === T.FrontSide; m.receiveShadow = true; m.frustumCulled = false; this.book.add(m); return m; };
    const top = mk(old, T.FrontSide), under = mk(color, T.BackSide), back = this.back.material as T.MeshLambertMaterial[], keep = old;
    this.tint(color); back[0].color.set(keep); back[1].color.set(keep);
    return new Promise(done => { this.turning = { t: 0, top, under, geo, done: () => { back[0].color.set(color); back[1].color.set(color); this.book.remove(top, under); geo.dispose(); done(); } }; this.bend(0); this.wake(); });
  }
  private bend(t: number) {
    const k = this.turning!, e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, base = -e * (Math.PI / 2 + LEAN), curl = Math.sin(Math.PI * t) * 1.25, pos = k.geo.attributes.position as T.BufferAttribute, N = 16, d = this.D / N;
    let y = 0.02, z = 0; for (let i = 0; i <= N; i++) { pos.setXYZ(i * 2, -W / 2, y, z); pos.setXYZ(i * 2 + 1, W / 2, y, z); const a = base + curl * (i / N - 0.12); y -= Math.sin(a) * d; z += Math.cos(a) * d; }
    pos.needsUpdate = true; k.geo.computeVertexNormals();
  }

  // ---------- the pieces ----------
  clear() { this.over = null; for (const t of this.things) { t.go({ ...t.spot, gone: true }); this.old.push(t); } this.things = []; for (const d of this.dots) this.book.remove(d); this.dots = []; this.say(''); }
  set(pieces: Piece[], pose: Pose) {
    this.things = pieces.map((p, i) => { const t = new Thing(p, pose(i, p), this.holeMat); t.root.userData.i = i; t.x.set(t.spot.x); t.z.set(t.spot.z * this.zs); this.book.add(t.root); return t; });
    this.batches.push(new Batch(this.scene, this.things));
    this.pose(pose);
  }
  private aim(t: Thing, s: Spot, wait: number) { t.raw = s; t.go({ ...s, z: s.z * this.zs }, wait); }
  pose(pose: Pose) {
    const n = this.things.length, each = Math.min(0.05, 1.1 / n);
    this.things.forEach((t, i) => { const s = pose(i, t.p); this.aim(t, s, s.gone ? 0 : i * each); }); this.wake();
  }
  /** A small dot printed on the front of the page, one for each go. */
  dot(color: string) {
    const n = this.dots.length, m = new T.Mesh(new T.CircleGeometry(0.15, 20), new T.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    m.position.set(-4.4 + (n % 20) * 0.46, 0.014, this.D - 0.45); if (n >= 20) this.book.remove(this.dots[n - 20]); this.dots.push(m); this.book.add(m); this.wake();
  }

  // ---------- the words ----------
  say(text: string, note = '') {
    for (const w of this.words) if (!w.out) { w.out = true; w.pop.k = 260; w.pop.c = 26; w.pop.go(0); }
    if (!text) { this.wake(); return; }
    const wide = W - 1.0, high = this.D * (note ? 0.46 : 0.54), ws = text.split(' '), m = measure(); let fs = 2.1, lines: string[][] = [];
    for (; fs > 0.4; fs *= 0.95) {
      lines = [[]]; let x = 0, bad = false; m.font = '100px "Rammetto One"';
      for (const w of ws) { const l = (m.measureText(w).width / 100) * fs; if (l > wide) bad = true; if (x + l > wide) { lines.push([]); x = 0; } lines.at(-1)!.push(w); x += l + fs * 0.3; }
      if (!bad && lines.length * fs * 1.12 <= high && lines.length <= 3) break;
    }
    // even out the lines, so no word is left on its own
    for (let w = wide; w > wide * 0.4; w -= 0.2) { const t: string[][] = [[]]; let x = 0, bad = false; for (const k of ws) { const l = (m.measureText(k).width / 100) * fs; if (l > w) bad = true; if (x + l > w) { t.push([]); x = 0; } t.at(-1)!.push(k); x += l + fs * 0.3; } if (bad || t.length > lines.length) break; lines = t; }
    const top = this.D * 0.95; let y = top - fs * 0.62, k = 0; const gap = fs * 0.3;
    for (const line of lines) {
      const ls = line.map(w => (m.measureText(w).width / 100) * fs), tot = ls.reduce((a, b) => a + b, 0) + gap * (line.length - 1); let x = -tot / 2;
      line.forEach((w, i) => { this.word(w, fs, x + ls[i] / 2, y, 'say', 0.18 + k++ * 0.05); x += ls[i] + gap; }); y -= fs * 1.12;
    }
    if (note) this.word(note, this.zs > 1 ? 0.62 : 0.46, 0, y + fs * 0.56 - 0.12, 'note', 0.3 + k * 0.05);
    this.wake();
  }
  private word(text: string, fs: number, x: number, y: number, kind: 'say' | 'note', wait: number) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, px = Math.min(190, Math.max(60, (fs * this.H) / 6)), font = kind === 'say' ? `${px}px "Rammetto One"` : `700 ${px}px Andika`;
    g.font = font; const maxW = ((W - 1.3) / fs) * px, rows: string[] = [''];
    for (const w of text.split(' ')) { const t = rows.at(-1) ? rows.at(-1) + ' ' + w : w; if (kind === 'note' && g.measureText(t).width > maxW) rows.push(w); else rows[rows.length - 1] = t; }
    const pad = px * (kind === 'say' ? 0.12 : 0.42), lh = px * 1.28, tw = Math.max(...rows.map(r => g.measureText(r).width)), cw = Math.ceil(tw + pad * 2), ch = Math.ceil(kind === 'say' ? px * 1.5 : rows.length * lh + pad * 0.7); c.width = cw; c.height = ch;
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'note') { g.fillStyle = WHITE; g.fillRect(0, 0, cw, ch); g.fillStyle = DARK; rows.forEach((r, i) => g.fillText(r, cw / 2, ch / 2 + (i - (rows.length - 1) / 2) * lh + px * 0.04)); }
    else { g.fillStyle = DARK; g.fillText(text, cw / 2, ch / 2); }
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const wW = (cw / px) * fs, hH = (ch / px) * fs, geo = new T.PlaneGeometry(wW, hH).translate(0, hH / 2, 0), mat = new T.MeshLambertMaterial({ map, side: T.DoubleSide, ...(kind === 'say' ? { transparent: true, alphaTest: 0.04 } : {}) });
    const mesh = new T.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = kind === 'note'; if (kind === 'say') mesh.customDepthMaterial = new T.MeshDepthMaterial({ map, alphaTest: 0.5, side: T.DoubleSide }); mesh.position.set(x, kind === 'say' ? y - hH / 2 : y - hH, kind === 'say' ? 0.2 : 0.1); mesh.rotation.x = -1.5; mesh.visible = false; this.wall.add(mesh);
    const pop = new Spring(0, 170, 13); pop.go(1, wait); this.words.push({ mesh, pop, out: false, tilt: (Math.random() - 0.5) * (kind === 'say' ? 0.07 : 0.02), kind });
  }

  // ---------- touch ----------
  private ray = new T.Raycaster(); private over: Thing | null = null; private seek: PointerEvent | null = null;
  /** The piece under a point on the screen. */
  private at(e: { clientX: number; clientY: number }): number {
    this.scene.updateMatrixWorld(); const b = this.r.domElement.getBoundingClientRect(), ray = this.ray; ray.layers.enableAll();
    ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.cam);
    let o: T.Object3D | null = ray.intersectObjects(this.things.filter(t => t.root.visible).map(t => t.fold), true)[0]?.object ?? null;
    while (o && o.userData.i === undefined) o = o.parent; return o ? (o.userData.i as number) : -1;
  }
  private hover() { // with a mouse, pieces lift a little to meet it
    if (!this.seek) return; const i = this.at(this.seek), t = i < 0 ? null : this.things[i]; this.seek = null;
    if (t === this.over) return; this.over?.lift.go(0); this.over = t; t?.lift.go(1); this.r.domElement.style.cursor = t ? 'pointer' : '';
  }
  private touch(el: HTMLCanvasElement) {
    let sx = 0, sy = 0, on = false, moved = false, y0 = 0;
    el.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; on = true; moved = false; y0 = this.yaw.to; });
    addEventListener('pointermove', e => {
      if (!on) { if (e.pointerType === 'mouse' && e.target === el) { this.seek = e; this.yaw.go(((e.clientX / this.W) * 2 - 1) * 0.045); this.nod.go(((e.clientY / this.H) * 2 - 1) * 0.02); this.wake(); } return; }
      const dx = e.clientX - sx; if (Math.hypot(dx, e.clientY - sy) > 9) moved = true; if (moved) { this.yaw.go(clamp(y0 + dx / this.W * (e.pointerType === 'touch' ? 0.8 : 1.5), -0.55, 0.55)); this.wake(); }
    });
    el.addEventListener('pointerleave', () => { this.over?.lift.go(0); this.over = null; this.seek = null; this.wake(); });
    const up = (e: PointerEvent) => {
      if (!on) return; on = false; this.yaw.go(0); this.wake(); if (e.type === 'pointercancel') return;
      if (moved) { const dx = e.clientX - sx; if (e.pointerType === 'touch' && dx < -56 && -dx > Math.abs(e.clientY - sy) * 1.4) this.onSwipe(); return; }
      const i = this.at(e); if (i >= 0) { const t = this.things[i]; if (!this.onTap(i, t)) t.hop(); this.wake(); return; } this.onPage();
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------- time ----------
  wake() { this.dead = 0; if (!this.raf && !this.manual) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  private frame = (now: number) => {
    this.raf = 0; const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.hover(); const on = this.step(dt); this.draw(); this.pace(dt);
    this.dead = on ? 0 : this.dead + 1; if (this.dead < 4) this.raf = requestAnimationFrame(this.frame);
  };
  draw() {
    this.book.updateMatrixWorld(); this.batches = this.batches.filter(b => b.sync()); this.r.render(this.scene, this.cam);
  }
  /** If this device can't keep up, draw fewer pixels rather than fewer frames. */
  private slow = 0; private fast = 0; ratio = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2);
  private pace(dt: number) {
    if (dt >= 0.05) return; if (dt > 0.0205) this.slow++; else this.fast++;
    if (this.slow + this.fast < 50) return;
    if (this.slow > 25) {
      if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.35); this.r.setPixelRatio(this.ratio); this.r.setSize(this.W, this.H, false); }
      else if (this.sun.shadow.mapSize.x > 1024) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    }
    this.slow = this.fast = 0;
  }
  step(dt: number): boolean {
    let on = false; const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n; if (this.foot.to !== this.inset.bottom) this.foot.go(this.inset.bottom); this.size();
    for (let q = 0; q < n; q++) {
      on = this.yaw.step(h) || on; on = this.nod.step(h) || on; on = this.low.step(h) || on; on = this.foot.step(h) || on;
      for (const t of this.things) on = t.step(h) || on; for (const t of this.old) on = t.step(h) || on;
      for (const w of this.words) on = w.pop.step(h) || on;
      for (const l of this.leaves) { if (l.out) { l.out.t += h; on = true; if (l.out.t > 0) { const m = l.mesh, o = l.out; if (m.position.z < this.D * 0.93) m.position.z += o.v.z * h; else { o.v.y -= 20 * h; m.position.addScaledVector(o.v, h * 0.8); m.rotation.x += o.w.x * h * 0.5; m.rotation.y += o.w.y * h; m.rotation.z += o.w.z * h * 0.5; } } } else { on = l.y.step(h) || on; on = l.z.step(h) || on; } }
    }
    this.old = this.old.filter(t => { if (t.size.x < 0.03) { this.book.remove(t.root); t.gone = true; return false; } return true; });
    this.leaves = this.leaves.filter(l => { if (l.out && (l.out.t > 1.8 || calm.on)) { this.drop(l); return false; } if (!l.out) l.mesh.position.set(l.x.x, l.y.x + THICK * 0.8, Math.max(0, l.z.x)); return true; });
    this.words = this.words.filter(w => { const p = w.pop.x; w.mesh.visible = p > 0.02; w.mesh.rotation.x = (1 - p) * (w.out ? 1.5 : -1.5); w.mesh.rotation.z = w.tilt * p; w.mesh.scale.setScalar(clamp(p * 1.4, 0.01, 1)); if (w.out && p < 0.03) { this.wall.remove(w.mesh); w.mesh.geometry.dispose(); const m = w.mesh.material as T.MeshLambertMaterial; m.map?.dispose(); m.dispose(); return false; } return true; });
    if (this.turning) { const k = this.turning; k.t = Math.min(1, k.t + dt / 0.85); this.bend(k.t); on = true; if (k.t >= 1) { this.turning = null; k.done(); } }
    this.book.rotation.set(this.nod.x, this.yaw.x, 0); this.ground.position.y = this.low.x; return on;
  }
}

let mctx: CanvasRenderingContext2D | null = null; const measure = () => (mctx ??= document.createElement('canvas').getContext('2d')!);

/** Paper fibre, and a soft shadow running into the fold. */
function grain() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '40,20,60' : '255,255,255'},${0.02 + r() * 0.04})`; g.lineWidth = 0.5 + r(); g.beginPath(); const x = r() * 512, y = r() * 512, a = r() * 6.3, l = 4 + r() * 12; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const k = g.createLinearGradient(0, 512, 0, 400); k.addColorStop(0, 'rgba(40,10,60,.3)'); k.addColorStop(0.3, 'rgba(40,10,60,.1)'); k.addColorStop(1, 'rgba(40,10,60,0)'); g.fillStyle = k; g.fillRect(0, 0, 512, 512);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
export type { Thing };
