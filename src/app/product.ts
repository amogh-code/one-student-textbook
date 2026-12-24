// Product: the same answer, given to a normal book and to this one.
import { $, all, move, press } from './site.ts';

const pages: Record<string, { ok: boolean; alt: string; size: [number, number]; normal: string; mine: string }> = {
  '3-8': { ok: true, alt: 'A pop-up page: 3 out of 8. Yes. Three blue marbles stand up among eight', size: [760, 648], normal: 'A normal book: “Right.”', mine: 'This book: right, and here’s why.' },
  '3-5': { ok: false, alt: 'A pop-up page: 3 out of 5 is blue against white', size: [762, 659], normal: 'A normal book: “Wrong.”', mine: 'This book: the question you answered.' },
  '1-2': { ok: false, alt: 'A pop-up page: 1 out of 2 is right for this bag, with one blue and one white marble', size: [762, 659], normal: 'A normal book: “Wrong.”', mine: 'This book: the question you answered.' },
};
const picks = all<HTMLButtonElement>('[data-say]'), page = $<HTMLImageElement>('#page');
picks.forEach(b => b.addEventListener('click', () => {
  const p = pages[b.dataset.say!]; press(picks, b); $('#mark').textContent = p.ok ? '✓' : '✗'; $('#normal').textContent = p.normal; $('#this').textContent = p.mine;
  page.src = `shots/said-${b.dataset.say}.webp`; page.alt = p.alt; page.width = p.size[0]; page.height = p.size[1];
  move(page, [{ transform: 'perspective(900px) rotateX(-60deg)' }, { transform: 'none' }], 800); move($('#mark'), [{ transform: 'scale(2.4)' }, { transform: 'none' }], 420);
  if (matchMedia('(max-width: 820px)').matches) { const r = page.getBoundingClientRect(); if (r.bottom > innerHeight) scrollBy({ top: r.bottom - innerHeight + 90, behavior: 'smooth' }); }
}));
addEventListener('load', () => { for (const k of Object.keys(pages)) new Image().src = `shots/said-${k}.webp`; });
