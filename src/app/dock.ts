import { Spring, calm } from './spring.ts';

export class Stop extends Error {}
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** A paper wheel of numbers. Drag it, scroll it, press the arrows or just type. */
class Dial {
  root = el('div', 'dial'); input = el('input'); strip = el('div', 'strip'); value: number | null = null; pos = new Spring(0, 170, 16); raf = 0; last = 0; change: () => void = () => {};
  constructor(label: string) {
    const i = this.input; i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 3; i.autocomplete = 'off'; i.setAttribute('aria-label', label); this.strip.setAttribute('aria-hidden', 'true');
    const up = el('button', 'more', '▲'), down = el('button', 'less', '▼'); up.type = down.type = 'button'; up.tabIndex = down.tabIndex = -1; up.setAttribute('aria-label', `${label}: one more`); down.setAttribute('aria-label', `${label}: one less`);
    const face = el('div', 'face'); face.append(this.strip, i); this.root.append(up, face, down);
    const hold = (b: HTMLElement, d: number) => { let t = 0; const stop = () => clearTimeout(t); b.addEventListener('pointerdown', e => { e.preventDefault(); this.by(d); let gap = 380; const again = () => { this.by(d); gap = Math.max(45, gap * 0.8); t = window.setTimeout(again, gap); }; t = window.setTimeout(again, gap); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, stop); };
    hold(up, 1); hold(down, -1);
    i.addEventListener('input', () => { const n = parseInt(i.value.replace(/\D/g, ''), 10); this.set(Number.isFinite(n) ? Math.min(100, n) : null, true); });
    i.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { this.by(1); e.preventDefault(); } if (e.key === 'ArrowDown') { this.by(-1); e.preventDefault(); } });
    i.addEventListener('focus', () => i.select());
    face.addEventListener('wheel', e => { e.preventDefault(); this.by(e.deltaY > 0 ? -1 : 1); }, { passive: false });
    let y = 0, from = 0, on = false, v = 0, t = 0, ly = 0;
    face.addEventListener('pointerdown', e => { on = true; y = ly = e.clientY; from = this.value ?? 0; v = 0; t = e.timeStamp; });
    addEventListener('pointermove', e => { if (!on || Math.abs(e.clientY - y) < 8) return; i.blur(); this.set(from + Math.round((y - e.clientY) / 17)); const dt = e.timeStamp - t; if (dt > 0) v = 0.6 * v + 0.4 * ((ly - e.clientY) / dt); ly = e.clientY; t = e.timeStamp; });
    const end = () => { if (on && Math.abs(v) > 0.5 && Math.abs(ly - y) > 20) this.set((this.value ?? 0) + Math.round(v * 5)); on = false; }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
    this.draw();
  }
  by(d: number) { this.set((this.value ?? (d > 0 ? 0 : 2)) + d); }
  set(n: number | null, typing = false) {
    if (n !== null) n = Math.min(100, Math.max(0, n)); this.value = n; if (!typing) this.input.value = n === null ? '' : String(n);
    this.pos.go(n ?? 0); if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } this.change();
  }
  private tick = (now: number) => { const dt = Math.min(0.04, (now - this.last) / 1000); this.last = now; let on = false; for (let i = 0; i < 4; i++) on = this.pos.step(dt / 4); this.draw(); this.raf = on ? requestAnimationFrame(this.tick) : 0; };
  private draw() {
    const mid = Math.round(this.pos.x), kids = this.strip.children; while (kids.length < 5) this.strip.append(el('span'));
    for (let k = 0; k < 5; k++) { const n = mid + 2 - k, s = kids[k] as HTMLElement, off = n - this.pos.x; s.textContent = this.value === null ? (k === 2 ? '?' : '') : n < 0 || n > 100 ? '' : String(n); s.style.transform = `translateY(${-off * 62}%) rotateX(${off * 48}deg) scale(${1 - Math.min(0.5, Math.abs(off) * 0.32)})`; s.style.opacity = String(Math.max(0, 1 - Math.abs(off) * 0.72)); }
  }
}

export class Dock {
  root: HTMLElement; private stop: ((e: Stop) => void) | null = null; auto = false;
  constructor(root: HTMLElement) { this.root = root; }
  /** Give up whatever is being asked. */
  cancel() { const s = this.stop; this.stop = null; s?.(new Stop()); this.root.replaceChildren(); }
  clear() { this.root.replaceChildren(); }
  hold<X>(p: (ok: (x: X) => void) => void): Promise<X> { return new Promise((ok, no) => { this.stop = no; p(x => { this.stop = null; ok(x); }); }); }
  rest(ms: number) { return this.hold<void>(ok => { setTimeout(ok, calm.on ? Math.min(ms, 500) : ms); }); }

  private button(text: string, cls: string, go: () => void) { const b = el('button', 'strip-btn ' + cls, text); b.type = 'button'; b.setAttribute('data-touch', ''); b.addEventListener('click', go); return b; }

  /** "This many out of that many." Resolves with [n, d]. */
  dials(auto?: [number, number]): Promise<[number, number]> {
    return this.hold(ok => {
      const f = el('form', 'dials'), a = new Dial('This many'), b = new Dial('Out of this many'), go = el('button', 'strip-btn main', 'That’s my answer'); go.type = 'submit'; go.disabled = true; go.setAttribute('data-touch', '');
      const row = el('div', 'row'); row.append(a.root, el('span', 'outof', 'out of'), b.root); f.append(row, go);
      a.change = b.change = () => { go.disabled = a.value === null || !b.value; };
      f.addEventListener('submit', e => { e.preventDefault(); if (a.value === null || !b.value) return; ok([a.value, b.value]); });
      this.root.replaceChildren(f);
      if (auto) { f.inert = true; void (async () => { await wait(1500); a.set(auto[0]); await wait(650); b.set(auto[1]); await wait(1100); if (f.isConnected) { go.classList.add('press'); await wait(220); if (f.isConnected) ok(auto); } })(); }
    });
  }
  cards(list: { key: string; label: string }[], auto?: string): Promise<string> {
    return this.hold(ok => {
      const row = el('div', 'cards'), bs = list.map(c => this.button(c.label, 'card', () => ok(c.key))); row.append(...bs); this.root.replaceChildren(row);
      if (auto) { row.inert = true; void (async () => { await wait(2300); const b = bs[list.findIndex(c => c.key === auto)]; if (!b.isConnected) return; b.classList.add('press'); await wait(300); if (b.isConnected) ok(auto); })(); }
    });
  }
  /** For the keyboard and screen readers: the same as tapping the bag. */
  reach(go: () => void) { this.root.replaceChildren(this.button('Reach into the bag', 'main hush', go)); }
  press: (() => void) | null = null;
  next(label: string, read = 0): Promise<void> {
    return this.hold(ok => {
      const done = () => { this.press = null; ok(); }, b = this.button(label, 'main', done); this.root.replaceChildren(b); this.press = done;
      if (read) { this.press = null; b.inert = true; void (async () => { await wait(read); if (!b.isConnected) return; b.classList.add('press'); await wait(220); if (b.isConnected) ok(); })(); } else if (matchMedia('(hover: hover)').matches) b.focus({ preventScroll: true });
    });
  }
  choose(list: [string, string][]): Promise<string> { return this.hold(ok => { const row = el('div', 'cards'); row.append(...list.map(([k, l], i) => this.button(l, i ? 'card' : 'main', () => ok(k)))); this.root.replaceChildren(row); }); }
}
