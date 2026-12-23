// The start page. It is small on purpose: the book itself only loads when you press Start.
import { kept } from './keep.ts';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!, all = <E extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 820px)');

// ---------- start, or carry on ----------
const k = kept(), starts = [$<HTMLAnchorElement>('#start'), $<HTMLAnchorElement>('#start2'), $<HTMLAnchorElement>('#go')], skip = $<HTMLAnchorElement>('#skip');
if (k) { starts.forEach(a => { a.textContent = 'Carry on'; }); $('.lead').textContent = `Welcome back. Your book is open at page ${k.at}.`; skip.textContent = 'Start a new copy'; skip.href = 'play.html?new'; }
addEventListener('keydown', e => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && (document.activeElement === document.body || !document.activeElement)) location.href = 'play.html'; });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // the place you left may have moved
const seen = new Set<Element>(), io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); $('#go').hidden = seen.size > 0; }); io.observe(starts[0]); io.observe(starts[1]);

// ---------- one guess ----------
const smile = '<circle cx="-15" cy="-10" r="5.5"/><circle cx="15" cy="-10" r="5.5"/><path d="M-22 9Q0 33 22 9" fill="none" stroke-width="7" stroke-linecap="round"/>', swirl = '<path d="M2 0C2 -7 -9 -7 -10 2 -11 14 8 17 15 5 23 -10 8 -25 -8 -22 -27 -18 -31 5 -20 18" fill="none" stroke-width="7" stroke-linecap="round"/>';
const side = (mark: string, cls: string) => `<svg class="${cls}" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="58" class="disc"/><circle r="48" class="rim"/><g class="ink">${mark}</g></svg>`;
const coin = (face: 0 | 1) => `<span class="coin${face ? ' tail' : ''}">${side(smile, 'a')}${side(swirl, 'b')}</span>`;
const toss = $('#toss'); toss.innerHTML = `<button type="button" class="pair2" aria-label="Toss the two coins">${coin(0)}${coin(1)}</button>`;
toss.addEventListener('click', e => { const b = (e.target as Element).closest('.pair2'); if (!b) return; b.querySelectorAll<HTMLElement>('.coin').forEach((c, i) => { const now = Number(c.dataset.half ?? (c.classList.contains('tail') ? 1 : 0)), to = now + 4 + (Math.random() < 0.5 ? 1 : 0); c.dataset.half = String(to); c.style.transitionDelay = `${i * 0.07}s`; c.style.transform = `rotateX(${to * 180}deg)`; c.classList.remove('up'); void c.offsetWidth; c.classList.add('up'); }); });
const replies: Record<string, string> = { 2: 'Yes. Two of the four ways are one of each.', 3: 'Right for the three things you can see. But one of each can happen two ways, so it’s 1 out of 2.', 4: 'Right for two smiles. One of each can happen two ways, so it’s 1 out of 2.' };
all<HTMLButtonElement>('[data-guess]').forEach(b => b.addEventListener('click', () => {
  all('[data-guess]').forEach(o => o.setAttribute('aria-pressed', String(o === b))); $('.two .reply').textContent = replies[b.dataset.guess!];
  if (!toss.classList.contains('four')) { toss.classList.add('four'); toss.innerHTML = ([[0, 0], [0, 1], [1, 0], [1, 1]] as [0 | 1, 0 | 1][]).map(([x, y], i) => `<span class="way${x !== y ? ' yes' : ''}" style="--i:${i}">${coin(x)}${coin(y)}</span>`).join(''); }
}));

// ---------- our take: the same marbles, two questions ----------
const box = $('#marbles'); box.innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${i < 3 ? 'blue' : ''}" style="--n:${i};--k:${i < 3 ? i : i - 3}"></i>`).join('') + '<u></u>';
all<HTMLButtonElement>('[data-m]').forEach(b => b.addEventListener('click', () => { all('[data-m]').forEach(o => o.setAttribute('aria-pressed', String(o === b))); box.className = `marbles is${b.dataset.m}`; $('#which').textContent = b.dataset.m === '5' ? 'Right, if you mean blue against white.' : 'Right, if you mean blue out of everything.'; }));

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

// Things fold up off the page as you reach them.
if (!calm.matches) { const up = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('down'); up.unobserve(e.target); } }), { threshold: 0.25 }); all('.toss, .marbles, .end picture, .note').forEach(e => { e.classList.add('fold', 'down'); up.observe(e); }); }
// Fetch the book quietly once this page is done, so Start is instant.
addEventListener('load', () => setTimeout(() => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = 'book.js'; document.head.append(l); }, 1500));
