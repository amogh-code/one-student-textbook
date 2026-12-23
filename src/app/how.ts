// How it works: a small crowd drawn from the book's real reader model, answering the first question.
import { model } from '../book/model.ts';
import { topics } from '../book/topics.ts';
import { Asked } from '../engine/question.ts';
import { Readers } from '../engine/readers.ts';
import { rng } from '../engine/rng.ts';
import { kept } from './keep.ts';

const $ = (s: string) => document.querySelector<HTMLElement>(s)!, N = 60, bag = new Asked(model, topics[0].versions[0]().program), all = new Readers(model, 1);
// The whole crowd's answers to the bag question, shrunk to 60 people and shuffled.
const r = rng(4), says: string[] = []; for (const [k, share] of all.expects(bag)) for (let i = Math.round(share * N); i > 0 && says.length < N; i--) says.push(k);
while (says.length < N) says.push(''); says.sort(); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [says[i], says[j]] = [says[j], says[i]]; }
const crowd = $('#crowd'), colour: Record<string, string> = { '3/8': 'a', '3/5': 'b', '1/2': 'c' };
crowd.innerHTML = says.map((s, i) => `<svg class="who ${colour[s] ?? 'd'}" viewBox="0 0 40 74" style="--i:${(i * 7) % 11}"><path d="M20 2a13 13 0 0 1 9 22.5C36 29 39 40 38 72H2C1 40 4 29 11 24.5A13 13 0 0 1 20 2Z"/><circle cx="15.5" cy="15" r="2"/><circle cx="24.5" cy="15" r="2"/></svg>`).join('');
const question: Record<string, string> = { '3/8': 'Blue out of everything. That’s the question on the page.', '3/5': 'Right for “blue against white”. So the book shows you that first.', '1/2': 'Right for a coin: blue or not blue. So the book shows you that first.' };
document.querySelectorAll<HTMLButtonElement>('[data-say]').forEach(b => b.addEventListener('click', () => {
  const s = b.dataset.say!; document.querySelectorAll('[data-say]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  [...crowd.children].forEach((w, i) => w.classList.toggle('lie', says[i] !== s)); const n = says.filter(x => x === s).length; $('#told').textContent = `${question[s]} ${n} of these 60 would say it.`;
}));
// On a phone the name waits until the end, so it never sits on top of the words.
const last = [...document.querySelectorAll('.leaf')].at(-1)!, mark = () => (window as unknown as { Amogh?: { tuck(on: boolean): void } }).Amogh; let end = false;
const tuck = () => mark()?.tuck(innerWidth < 821 && !end); new IntersectionObserver(e => { end = e.some(x => x.isIntersecting); tuck(); }, { rootMargin: '0px 0px -45% 0px' }).observe(last); addEventListener('load', tuck); addEventListener('resize', tuck);
if (kept()) $('#start2').textContent = 'Carry on';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (!calm) { const up = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.remove('down'); up.unobserve(e.target); } }), { threshold: 0.3 }); document.querySelectorAll('.photo, .bars').forEach(e => { e.classList.add('fold', 'down'); up.observe(e); }); }
