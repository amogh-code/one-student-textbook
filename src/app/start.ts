// Home. It is small on purpose: the book itself only loads when you press Start.
import { $, all, calm, narrow, place, press } from './site.ts';

const skip = $<HTMLAnchorElement>('#skip');
if (place) { $('.lead').textContent = `Welcome back. Your book is open at page ${place.at}.`; skip.textContent = 'Start a new copy'; skip.href = 'play.html?new'; }
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && (document.activeElement === document.body || !document.activeElement)) location.href = 'play.html'; });

// ---------- one guess ----------
const smile = '<circle cx="-15" cy="-10" r="5.5"/><circle cx="15" cy="-10" r="5.5"/><path d="M-22 9Q0 33 22 9" fill="none" stroke-width="7" stroke-linecap="round"/>', swirl = '<path d="M2 0C2 -7 -9 -7 -10 2 -11 14 8 17 15 5 23 -10 8 -25 -8 -22 -27 -18 -31 5 -20 18" fill="none" stroke-width="7" stroke-linecap="round"/>';
const side = (mark: string, cls: string) => `<svg class="${cls}" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="58" class="disc"/><circle r="48" class="rim"/><g class="ink">${mark}</g></svg>`;
const coin = (face: 0 | 1) => `<span class="coin${face ? ' tail' : ''}">${side(smile, 'a')}${side(swirl, 'b')}</span>`;
const toss = $('#toss'); toss.innerHTML = `<button type="button" class="pair2" aria-label="Toss the two coins">${coin(0)}${coin(1)}</button>`;
toss.addEventListener('click', e => { const b = (e.target as Element).closest('.pair2'); if (!b) return; b.querySelectorAll<HTMLElement>('.coin').forEach((c, i) => { const now = Number(c.dataset.half ?? (c.classList.contains('tail') ? 1 : 0)), to = now + 4 + (Math.random() < 0.5 ? 1 : 0); c.dataset.half = String(to); c.style.transitionDelay = `${i * 0.07}s`; c.style.transform = `rotateX(${to * 180}deg)`; c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }); });
const replies: Record<string, string> = { 2: 'Yes. Two of the four ways are one of each.', 3: 'Right for the three things you can see. But one of each can happen two ways, so it’s 1 out of 2.', 4: 'Right for two smiles. One of each can happen two ways, so it’s 1 out of 2.' };
all<HTMLButtonElement>('[data-guess]').forEach(b => b.addEventListener('click', () => {
  press(all('[data-guess]'), b); $('.two .reply').textContent = replies[b.dataset.guess!];
  if (!toss.classList.contains('four')) { toss.classList.add('four'); toss.innerHTML = ([[0, 0], [0, 1], [1, 0], [1, 1]] as [0 | 1, 0 | 1][]).map(([x, y], i) => `<span class="way${x !== y ? ' yes' : ''}" style="--i:${i}">${coin(x)}${coin(y)}</span>`).join(''); }
}));

// ---------- the three steps: point on a laptop, swipe on a phone ----------
const steps = all<HTMLLIElement>('#steps li'), film = (li: HTMLElement) => li.querySelector('video')!; let held = false, on = -1, visible = false;
const dress = () => steps.forEach(li => { const v = film(li), end = narrow.matches ? '-p' : ''; v.poster = `${v.dataset.src}${end}.webp`; v.width = narrow.matches ? 585 : 1180; v.height = narrow.matches ? 1050 : 740; v.removeAttribute('src'); v.load(); });
function show(i: number, again = false) {
  if (i === on && !again) return; on = i;
  steps.forEach((li, n) => { li.classList.toggle('on', n === i); li.querySelector('button')!.setAttribute('aria-pressed', String(n === i)); const v = film(li); if (n !== i) v.pause(); });
  if (!visible || calm.matches) return; const v = film(steps[i]); if (!v.src) v.src = `${v.dataset.src}${narrow.matches ? '-p' : ''}.mp4`; v.currentTime = 0; void v.play().catch(() => {});
}
steps.forEach((li, i) => {
  const b = li.querySelector('button')!; b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { held = true; show(i); } }); b.addEventListener('pointerleave', () => { held = false; });
  b.addEventListener('focus', () => show(i)); b.addEventListener('click', () => { show(i, true); if (narrow.matches) li.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); });
  film(li).addEventListener('ended', () => { if (on === i) show(held || narrow.matches ? i : (i + 1) % 3, true); });
});
const rail = $('#steps'); rail.addEventListener('scroll', () => { if (!narrow.matches) return; const mid = rail.getBoundingClientRect(), x = mid.left + mid.width / 2, near = steps.map(li => { const r = li.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - x); }); show(near.indexOf(Math.min(...near))); }, { passive: true });
dress(); narrow.addEventListener('change', () => { dress(); show(Math.max(0, on), true); });
new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) show(Math.max(0, on), true); else if (on >= 0) film(steps[on]).pause(); }, { threshold: 0.35 }).observe(rail);
