import { Spring, calm } from './spring.ts';

// The controls under the book. There are two sets, because a thumb and a keyboard want different things:
// on a laptop, paper dials you can type into; on a phone, a paper number pad.

export class Stop extends Error {}
export const touch = () => matchMedia('(pointer: coarse)').matches;
/** A tiny tick in the hand, on phones that can. */
export const buzz = (ms: number) => { if (touch() && !calm.on) try { navigator.vibrate?.(ms); } catch { /* not allowed, not needed */ } };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const button = (text: string, cls: string, go: () => void) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; };

/** A number on a paper roll. Drag it and it spins on. */
class Roll {
  face = el('div', 'face'); strip = el('div', 'strip'); value: number | null = null; pos = new Spring(0, 170, 16); raf = 0; last = 0; change: () => void = () => {}; grab: () => void = () => {};
  constructor() {
    this.strip.setAttribute('aria-hidden', 'true'); this.face.append(this.strip); const face = this.face; let y = 0, from = 0, on = false, v = 0, t = 0, ly = 0;
    face.addEventListener('wheel', e => { e.preventDefault(); this.by(e.deltaY > 0 ? -1 : 1); }, { passive: false });
    face.addEventListener('pointerdown', e => { on = true; y = ly = e.clientY; from = this.value ?? 0; v = 0; t = e.timeStamp; });
    addEventListener('pointermove', e => { if (!on || Math.abs(e.clientY - y) < 8) return; this.grab(); this.set(from + Math.round((y - e.clientY) / 17)); const dt = e.timeStamp - t; if (dt > 0) v = 0.6 * v + 0.4 * ((ly - e.clientY) / dt); ly = e.clientY; t = e.timeStamp; });
    const end = () => { if (on && Math.abs(v) > 0.5 && Math.abs(ly - y) > 20) this.set((this.value ?? 0) + Math.round(v * 5)); on = false; }; addEventListener('pointerup', end); addEventListener('pointercancel', end); this.draw();
  }
  by(d: number) { this.set((this.value ?? (d > 0 ? 0 : 2)) + d); }
  set(n: number | null) {
    if (n !== null) n = Math.min(100, Math.max(0, n)); if (n !== this.value) buzz(4); this.value = n;
    this.pos.go(n ?? 0); if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } this.change();
  }
  private tick = (now: number) => { const dt = Math.min(0.04, (now - this.last) / 1000); this.last = now; let on = false; for (let i = 0; i < 4; i++) on = this.pos.step(dt / 4); this.draw(); this.raf = on ? requestAnimationFrame(this.tick) : 0; };
  private draw() {
    const mid = Math.round(this.pos.x), kids = this.strip.children; while (kids.length < 5) this.strip.append(el('span'));
    for (let k = 0; k < 5; k++) { const n = mid + 2 - k, s = kids[k] as HTMLElement, off = n - this.pos.x; s.textContent = this.value === null ? (k === 2 ? '?' : '') : n < 0 || n > 100 ? '' : String(n); s.style.transform = `translateY(${-off * 62}%) rotateX(${off * 48}deg) scale(${1 - Math.min(0.5, Math.abs(off) * 0.32)})`; s.style.opacity = String(Math.max(0, 1 - Math.abs(off) * 0.72)); }
  }
}

interface Entry { root: HTMLElement; a: Roll; b: Roll; go: HTMLButtonElement; focus(): void }

/** Laptop: two dials. Type, scroll, drag, or press the arrows. */
function dials(done: () => void): Entry {
  const f = el('form', 'dials'), rolls = ['This many', 'Out of this many'].map(label => {
    const r = new Roll(), root = el('div', 'dial'), i = el('input'); i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 3; i.autocomplete = 'off'; i.setAttribute('aria-label', label);
    const hold = (text: string, cls: string, d: number) => { const b = el('button', cls, text); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', `${label}: one ${d > 0 ? 'more' : 'less'}`); let t = 0; const stop = () => clearTimeout(t); b.addEventListener('pointerdown', e => { e.preventDefault(); r.by(d); let gap = 380; const again = () => { r.by(d); gap = Math.max(45, gap * 0.8); t = window.setTimeout(again, gap); }; t = window.setTimeout(again, gap); }); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, stop); return b; };
    let typing = false; r.face.append(i); r.grab = () => i.blur(); root.append(hold('▲', 'more', 1), r.face, hold('▼', 'less', -1));
    i.addEventListener('input', () => { const n = parseInt(i.value.replace(/\D/g, ''), 10); typing = true; r.set(Number.isFinite(n) ? n : null); typing = false; i.value = i.value.replace(/\D/g, ''); });
    i.addEventListener('focus', () => i.select());
    return { r, i, root, show: () => { if (!typing) i.value = r.value === null ? '' : String(r.value); } };
  });
  const [a, b] = rolls, go = el('button', 'strip-btn main', 'That’s my answer'); go.type = 'submit'; go.disabled = true; go.setAttribute('data-touch', '');
  for (const x of rolls) x.r.change = () => { x.show(); go.disabled = a.r.value === null || !b.r.value; };
  a.i.addEventListener('keydown', e => { if (e.key === '/' || e.key === ' ' || e.key === 'ArrowRight' || (e.key === 'Enter' && !b.r.value)) { e.preventDefault(); b.i.focus(); } });
  b.i.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || (e.key === 'Backspace' && !b.i.value)) { e.preventDefault(); a.i.focus(); } if (e.key === '/' || e.key === ' ') e.preventDefault(); });
  for (const x of rolls) x.i.addEventListener('keydown', e => { if (e.key === 'ArrowUp') { x.r.by(1); e.preventDefault(); } if (e.key === 'ArrowDown') { x.r.by(-1); e.preventDefault(); } });
  const row = el('div', 'row'); row.append(a.root, el('span', 'outof', 'out of'), b.root); f.append(row, go); f.addEventListener('submit', e => { e.preventDefault(); if (!go.disabled) done(); });
  return { root: f, a: a.r, b: b.r, go, focus: () => a.i.focus({ preventScroll: true }) };
}

/** Phone: a number pad that sits under the thumb, so the keyboard never covers the book. */
function pad(done: () => void): Entry {
  const root = el('div', 'pad'), row = el('div', 'slots'), keys = el('div', 'keys'), a = new Roll(), b = new Roll(); let on = a, fresh = true;
  const slot = (r: Roll, label: string) => { const s = button('', 'slot', () => pick(r)); s.append(r.face); r.grab = () => { if (on !== r) pick(r); fresh = true; }; const name = () => s.setAttribute('aria-label', `${label}: ${r.value ?? 'empty'}`); name(); return { s, r, name }; };
  const slots = [slot(a, 'This many'), slot(b, 'Out of this many')], go = button('', 'strip-btn main go', () => { if (on === a && !b.value) pick(b); else if (a.value !== null && b.value) done(); });
  const paint = () => { for (const x of slots) { x.s.classList.toggle('on', x.r === on); x.name(); } const ready = a.value !== null && !!b.value; go.disabled = on === a && !b.value ? a.value === null : !ready; go.textContent = ready ? '✓' : '›'; go.setAttribute('aria-label', ready ? 'That’s my answer' : 'Next number'); };
  const pick = (r: Roll) => { on = r; fresh = true; paint(); };
  const digit = (d: number) => { buzz(8); const was = on.value; on.set(fresh || was === null ? d : was * 10 + d > 100 ? d : was * 10 + d); fresh = false; };
  for (let d = 1; d <= 10; d++) { const k = button(String(d % 10), `key k${d % 10}`, () => digit(d % 10)); k.setAttribute('data-touch', ''); keys.append(k); }
  const back = button('⌫', 'key back', () => { buzz(8); on.set(on.value === null || on.value < 10 ? null : Math.floor(on.value / 10)); fresh = false; }); back.setAttribute('aria-label', 'Rub out'); keys.append(back);
  a.change = b.change = paint; row.append(slots[0].s, el('span', 'outof', 'out of'), slots[1].s, go); root.append(row, keys); paint(); return { root, a, b, go, focus: () => {} };
}

export class Dock {
  root: HTMLElement; private stop: ((e: Stop) => void) | null = null; resized: () => void = () => {}; press: (() => void) | null = null; private picks: HTMLButtonElement[] = [];
  constructor(root: HTMLElement) { this.root = root; }
  private put(...kids: HTMLElement[]) { this.press = null; this.picks = []; this.root.replaceChildren(...kids); this.resized(); }
  /** Give up whatever is being asked. */
  cancel() { const s = this.stop; this.stop = null; s?.(new Stop()); this.put(); }
  clear() { this.put(); }
  hold<X>(p: (ok: (x: X) => void) => void): Promise<X> { return new Promise((ok, no) => { this.stop = no; p(x => { this.stop = null; ok(x); }); }); }
  rest(ms: number) { return this.hold<void>(ok => { setTimeout(ok, calm.on ? Math.min(ms, 500) : ms); }); }
  private strip(text: string, cls: string, go: () => void) { const b = button(text, 'strip-btn ' + cls, go); b.setAttribute('data-touch', ''); return b; }

  /** "This many out of that many." Resolves with [n, d]. */
  dials(auto?: [number, number], hint = ''): Promise<[number, number]> {
    return this.hold(ok => {
      const e: Entry = (touch() ? pad : dials)(() => ok([e.a.value!, e.b.value!])); this.put(e.root); if (hint && !touch()) this.root.append(el('p', 'hint', hint));
      if (!auto) { if (!touch()) e.focus(); return; }
      e.root.inert = true; void (async () => { await wait(1500); e.a.set(auto[0]); await wait(650); e.b.set(auto[1]); await wait(1100); if (e.root.isConnected) { e.go.classList.add('press'); await wait(220); if (e.root.isConnected) ok(auto); } })();
    });
  }
  cards(list: { key: string; label: string }[], auto?: string): Promise<string> {
    return this.hold(ok => {
      const row = el('div', 'cards'), bs = list.map((c, i) => { const b = this.strip(c.label, 'card', () => { buzz(8); ok(c.key); }); b.prepend(el('kbd', '', String(i + 1))); return b; }); row.append(...bs); this.put(row); this.picks = auto ? [] : bs;
      if (auto) { row.inert = true; void (async () => { await wait(2300); const b = bs[list.findIndex(c => c.key === auto)]; if (!b.isConnected) return; b.classList.add('press'); await wait(300); if (b.isConnected) ok(auto); })(); }
    });
  }
  /** For the keyboard and screen readers: the same as tapping the bag. */
  reach(go: () => void) { this.put(this.strip('Reach into the bag', 'main hush', go)); }
  next(label: string, read = 0): Promise<void> {
    return this.hold(ok => {
      const done = () => { this.press = null; buzz(12); ok(); }, b = this.strip(label, 'main wide', done); this.put(b); this.press = done;
      if (read) { this.press = null; b.inert = true; void (async () => { await wait(read); if (!b.isConnected) return; b.classList.add('press'); await wait(220); if (b.isConnected) ok(); })(); } else if (!touch()) b.focus({ preventScroll: true });
    });
  }
  choose(list: [string, string][]): Promise<string> { return this.hold(ok => { const row = el('div', 'cards'); row.append(...list.map(([k, l], i) => this.strip(l, i ? 'card' : 'main', () => ok(k)))); this.put(row); }); }
  /** Keys that work wherever you are on the page. Returns true if it used one. */
  key(k: string): boolean {
    if (/^[1-9]$/.test(k) && this.picks[+k - 1]) { this.picks[+k - 1].click(); return true; }
    if ((k === 'ArrowRight' || k === 'Enter') && this.press) { this.press(); return true; }
    return false;
  }
}
