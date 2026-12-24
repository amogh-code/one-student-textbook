// How it's made. Everything here runs the book's own reader and planner, not a copy of them.
import { newCopy } from '../book/book.ts';
import { model } from '../book/model.ts';
import { bag, topics } from '../book/topics.ts';
import { Asked } from '../engine/question.ts';
import { Readers } from '../engine/readers.ts';
import { rng } from '../engine/rng.ts';
import parts from './parts.json';
import { $, all, calm, move, press } from './site.ts';

const said = (k: string) => k.replace('/', '\u00a0out\u00a0of\u00a0'), ms = (t: number) => (t < 1 ? 'under 1' : t.toFixed(t < 10 ? 1 : 0)) + '\u00a0ms', pagesWord = (n: number) => `${n} page${n === 1 ? '' : 's'}`;

// ---------- one answer, start to finish ----------
const N = 60, first = new Asked(model, topics[0].versions[0]().program), everyone = new Readers(model, 1), r = rng(4);
const says: string[] = []; for (const [k, share] of everyone.expects(first)) for (let i = Math.round(share * N); i > 0 && says.length < N; i--) says.push(k); // the whole crowd's answers, shrunk to 60 people
while (says.length < N) says.push(''); says.sort(); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [says[i], says[j]] = [says[j], says[i]]; }
const crowd = $('#crowd'), colour: Record<string, string> = { '3/8': 'a', '3/5': 'b', '1/2': 'c' };
crowd.innerHTML = says.map((s, i) => `<svg class="who ${colour[s] ?? 'd'}" viewBox="0 0 40 74" style="--i:${(i * 7) % 11}"><path d="M20 2a13 13 0 0 1 9 22.5C36 29 39 40 38 72H2C1 40 4 29 11 24.5A13 13 0 0 1 20 2Z"/><circle cx="15.5" cy="15" r="2"/><circle cx="24.5" cy="15" r="2"/></svg>`).join('');
const named: Record<string, string> = { '3/8': '“Blue out of everything.” The one on the page.', '3/5': '“Blue against white.” Right for that question.', '1/2': '“Blue or not, fifty-fifty.” Right for a coin.' };
const chain = [...$('#chain').children] as HTMLElement[], picks = all<HTMLButtonElement>('[data-say]');
// The same first page the book opens with, whatever the seed.
const opening = () => { for (let seed = 1; ; seed++) { const c = newCopy(seed); c.turn(); if (c.now!.version!.id === 'bag-3-5') return c; } };
picks.forEach(b => b.addEventListener('click', () => {
  const s = b.dataset.say!, n = says.filter(x => x === s).length, copy = opening(), before = performance.now(), v = copy.hear(s), took = performance.now() - before; press(picks, b);
  [...crowd.children].forEach((w, i) => w.classList.toggle('lie', says[i] !== s));
  const lines = [named[s], `${n} of these 60 would say it.`, [v.added && `${pagesWord(v.added)} slid in`, v.removed && `${pagesWord(v.removed)} flew out`].filter(Boolean).join(', ') + `. All in ${ms(took)}.`];
  chain.forEach((li, i) => { li.classList.add('lit'); li.querySelector('span')!.textContent = lines[i]; move(li, [{ transform: 'translateX(-26px)' }, { transform: 'none' }], 640, i * 130); });
}));

// ---------- the planner ----------
let copy = newCopy(12), done: { key: string; topic: string; kind: string }[] = []; const tiles = $('#tiles'), moves = all<HTMLButtonElement>('#moves button'), told = $('#planned');
const shade = (id: string) => topics.find(t => t.id === id)?.paper ?? '#fffdf8', plain = (s: { kind: string; topic: string }) => ({ key: s.kind + s.topic, topic: s.topic, kind: s.kind });
function draw() { // every page of this copy: read, open, and still to come
  const seen: Record<string, number> = {}, list = [...done, ...(copy.now ? [plain(copy.now.sheet)] : []), ...copy.ahead.map(plain)].map(p => { const n = (seen[p.key] = (seen[p.key] ?? 0) + 1); return { ...p, key: p.key + n }; });
  const old = new Map([...tiles.children].map(e => [(e as HTMLElement).dataset.key!, { e: e as HTMLElement, box: e.getBoundingClientRect() }])), here = done.length, frag = document.createDocumentFragment(), home = tiles.getBoundingClientRect(), fresh: HTMLElement[] = [];
  list.forEach((p, i) => { let e = old.get(p.key)?.e; if (!e) { e = document.createElement('i'); e.dataset.key = p.key; e.style.setProperty('--c', shade(p.topic)); fresh.push(e); } e.className = `${p.kind}${i < here ? ' read' : i === here && copy.now ? ' open' : ''}`; frag.append(e); });
  const gone = [...old].filter(([k]) => !list.some(p => p.key === k)); tiles.replaceChildren(frag);
  if (calm.matches || !old.size) return;
  for (const [k, { e, box }] of old) if (list.some(p => p.key === k)) { const now = e.getBoundingClientRect(), x = box.left - now.left, y = box.top - now.top; if (x || y) move(e, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], 700); }
  fresh.forEach((e, i) => move(e, [{ transform: 'translateY(90px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 760, i * 60));
  for (const [, { e, box }] of gone) { const g = e.cloneNode() as HTMLElement; g.className = 'gone'; g.style.left = `${box.left - home.left}px`; g.style.top = `${box.top - home.top}px`; g.style.width = `${box.width}px`; g.style.height = `${box.height}px`; tiles.append(g); g.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${40 + Math.random() * 60}px, -110px) rotate(${50 + Math.random() * 60}deg)`, opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.3, 0, .7, .6)', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove()); }
}
function forward() { // on to the next question, reading the pages in between
  while (copy.ahead.length) { if (copy.now) done.push(plain(copy.now.sheet)); const s = copy.turn(); if (s.kind === 'mirror') copy.mended(); else if (copy.now!.version) break; }
  const v = copy.now!.version; $('#now').textContent = v ? `${v.say} ${v.note ?? ''}` : `The end. This copy came out at ${pagesWord(copy.turned)}.`;
  moves[0].textContent = v ? 'They get it right' : 'Print a new copy'; moves[1].hidden = !v;
}
function answer(right: boolean) {
  if (!copy.now?.version) { copy = newCopy(1 + Math.floor(Math.random() * 1e6)); done = []; tiles.replaceChildren(); told.textContent = ''; forward(); draw(); return; }
  const q = copy.now.asked!, wrong = [...copy.readers.expects(q)].filter(([k]) => k !== q.right).sort((a, b) => b[1] - a[1])[0]?.[0], before = performance.now(), v = copy.hear(right || !wrong ? q.right : wrong), took = performance.now() - before;
  const what = [v.added && `${pagesWord(v.added)} slid in.`, v.removed && `${pagesWord(v.removed)} flew out.`].filter(Boolean).join(' ') || 'The plan holds.'; told.textContent = `${what} Planned again in ${ms(took)}.`; forward(); draw();
}
moves.forEach(b => b.addEventListener('click', () => answer(b.dataset.move === 'right'))); forward(); draw();

// ---------- picking the numbers ----------
let blue = 4, white = 4; const ideas = [{ id: null, name: 'Blue out of everything' }, { id: 'against', name: 'Blue against white' }, { id: 'evens', name: 'Blue or not, fifty-fifty' }];
function fill() {
  const q = new Asked(model, bag(blue, white)().program), lands = ideas.map(({ id, name }) => ({ name, at: id ? q.paths.find(p => p.path.forks.some(f => f.ideas[f.taken] === id))!.answer : q.right })), clash = (k: string) => lands.filter(l => l.at === k).length > 1, bad = lands.some(l => clash(l.at));
  $('#blue').textContent = String(blue); $('#white').textContent = String(white); $('#sack').innerHTML = '<i class="blue"></i>'.repeat(blue) + '<i></i>'.repeat(white);
  $('#lands').innerHTML = lands.map(l => `<li class="${clash(l.at) ? 'clash' : ''}"><span>${l.name}</span><b>${said(l.at)}</b></li>`).join(''); $('#verdict').textContent = bad ? 'Same answer, different ideas. The book couldn’t tell them apart.' : 'Three ideas, three answers. Now the book can tell.'; $('#lands').classList.toggle('good', !bad);
  all<HTMLButtonElement>('[data-n]').forEach(b => { const [w, d] = b.dataset.n!, v = w === 'b' ? blue : white; b.disabled = d === '-' ? v <= 1 : v >= 8; });
}
all<HTMLButtonElement>('[data-n]').forEach(b => b.addEventListener('click', () => { const [w, d] = b.dataset.n!, by = d === '+' ? 1 : -1; if (w === 'b') blue += by; else white += by; fill(); all('#lands .clash b').forEach(e => move(e, [{ transform: 'translateX(-9px)' }, { transform: 'none' }], 420)); })); fill();

// ---------- a page, pulled apart ----------
const canvas = $<HTMLCanvasElement>('#parts'), g = canvas.getContext('2d')!, pull = $<HTMLInputElement>('#pull'), spots = all('.exploded i'), frames = parts.at.length; let stills: HTMLImageElement[] = [], drawn = -1, touched = false;
function apart(k: number) { // k from 0 to 1
  const at = Math.max(0, Math.min(1, k)) * (frames - 1), i = Math.round(at), lo = Math.floor(at), hi = Math.min(frames - 1, lo + 1), t = at - lo, im = stills[i];
  if (i !== drawn && im?.complete && im.naturalWidth) { g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(im, 0, 0); drawn = i; }
  spots.forEach((s, n) => { s.style.left = `${100 * (parts.at[lo][n][0] * (1 - t) + parts.at[hi][n][0] * t)}%`; s.style.top = `${100 * (parts.at[lo][n][1] * (1 - t) + parts.at[hi][n][1] * t)}%`; });
}
const pulled = () => apart(Number(pull.value) / 100); pull.addEventListener('input', () => { touched = true; pulled(); });
new IntersectionObserver((es, io) => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); stills = Array.from({ length: frames }, (_, i) => { const im = new Image(); im.onload = () => { if (Math.round(Number(pull.value) / 100 * (frames - 1)) === i) { drawn = -1; pulled(); } }; im.src = `shots/parts/${i}.webp`; return im; }); }, { rootMargin: '900px' }).observe(canvas);
new IntersectionObserver((es, io) => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); if (calm.matches) { pull.value = '100'; pulled(); return; } const t0 = performance.now(); const tick = (now: number) => { if (touched) return; const t = Math.min(1, (now - t0 - 500) / 1400); if (t > 0) { pull.value = String(100 * (1 - (1 - t) ** 3)); pulled(); } if (t < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, { threshold: 0.55 }).observe(canvas); pulled();

// ---------- choices, and what they cost ----------
all<HTMLButtonElement>('.flip').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
