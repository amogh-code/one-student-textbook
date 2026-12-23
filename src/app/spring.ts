/** Everything on the page moves through one of these: it lags, overshoots a little and settles. */
export class Spring {
  x: number; to: number; v = 0; k: number; c: number; wait = 0;
  constructor(x: number, k = 120, c = 14) { this.x = this.to = x; this.k = k; this.c = c; }
  go(to: number, wait = 0) { if (to !== this.to) { this.to = to; this.wait = wait; } }
  set(x: number) { this.x = this.to = x; this.v = 0; this.wait = 0; }
  /** Returns true while it is still moving. */
  step(dt: number): boolean {
    if (this.wait > 0) { this.wait -= dt; return true; }
    if (calm.on) { this.x = this.to; this.v = 0; return false; }
    this.v += (this.k * (this.to - this.x) - this.c * this.v) * dt; this.x += this.v * dt;
    if (Math.abs(this.v) < 1e-3 && Math.abs(this.to - this.x) < 1e-3) { this.x = this.to; this.v = 0; return false; }
    return true;
  }
}
/** Reduced motion: everything goes straight to where it belongs. */
export const calm = { on: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches };
