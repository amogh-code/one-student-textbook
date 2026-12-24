// What every page of the site shares: the index tabs, "Carry on" for people coming back, and things that fold up off the page.
import { kept } from './keep.ts';

export const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!;
export const all = <E extends HTMLElement = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 820px)'), flat = matchMedia('(max-height: 519px)');
export const place = kept();
interface Marks { tuck(on?: boolean): void }
const mark = () => (window as unknown as { Amogh?: Marks }).Amogh;

/** The spring every page moves with, as an easing for element.animate(). */
export const springy = () => getComputedStyle(document.documentElement).getPropertyValue('--amogh-spring').trim() || 'cubic-bezier(.34, 1.56, .64, 1)';
export const move = (e: Element, frames: Keyframe[], ms = 640, delay = 0) => { if (calm.matches) return null; try { return e.animate(frames, { duration: ms, easing: springy(), delay, fill: 'backwards' }); } catch { return e.animate(frames, { duration: ms, easing: 'ease-out', delay, fill: 'backwards' }); } };
export const press = (group: HTMLElement[], on: HTMLElement) => group.forEach(o => o.setAttribute('aria-pressed', String(o === on)));

// Start says "Carry on" when there is a book to go back to. The tab steps aside while the big button is in view.
const starts = all<HTMLAnchorElement>('#start, #start2'), go = $<HTMLAnchorElement>('#go');
if (place) [...starts, go].forEach(a => { a.textContent = 'Carry on'; });
const seen = new Set<Element>(), io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); go.hidden = seen.size > 0; }); starts.forEach(s => io.observe(s));
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // the place you left may have moved

// On a phone the name shows on the first screen of Home and at the end of every page, never on top of the words.
let was = ''; const tuck = () => { const on = (narrow.matches || flat.matches) && scrollY + innerHeight < document.documentElement.scrollHeight - 60 && !(scrollY < 40 && $('.hero')); if (mark() && was !== String(on)) { was = String(on); mark()!.tuck(on); } };
for (const e of ['scroll', 'load', 'resize']) addEventListener(e, tuck, { passive: true });

// Pictures fold up off the page as you reach them.
if (!calm.matches && 'IntersectionObserver' in window) { const up = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('down'); up.unobserve(e.target); } }), { threshold: 0.18 }); all('.toss, .marbles, .devices, .three, .versus, .get .pair, .flips, .stacks, .kit, .bars figure').forEach(e => { e.classList.add('down'); if (e.tagName !== 'FIGURE') e.classList.add('fold'); up.observe(e); }); }
// Fetch the book quietly once this page is done, so Start is instant.
addEventListener('load', () => setTimeout(() => { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = 'book.js'; document.head.append(l); }, 1500));
