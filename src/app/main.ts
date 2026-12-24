import * as T from 'three';
import { answerAs, newCopy, readAs, strangers, type Copy, type Stranger } from '../book/book.ts';
import { topics, type Beat, type Question } from '../book/topics.ts';
import { copiesPage, youPage } from '../book/you.ts';
import { frac, key } from '../engine/frac.ts';
import type { Sheet } from '../engine/editor.ts';
import { rng } from '../engine/rng.ts';
import { Dock, Stop, buzz, touch } from './dock.ts';
import { forget, keep, kept, reopen } from './keep.ts';
import { DARK, INK, WHITE } from './paper.ts';
import { calm } from './spring.ts';
import { Stage, type Thing } from './stage.ts';

declare const COPIES: { name: string; pages: string[] }[];
const $ = (id: string) => document.getElementById(id)!;
const mixTo = (c: string, to: string, t: number) => '#' + new T.Color(c).lerp(new T.Color(to), t).getHexString();
const paperOf = (s: Sheet) => { if (s.kind === 'you') return '#ff9f8a'; if (s.kind === 'copies') return '#cfd6ff'; const p = topics.find(t => t.id === s.topic)!.paper; return s.kind === 'mirror' ? mixTo(p, '#ffffff', 0.45) : p; };
const tableOf = (paper: string) => { const c = new T.Color(paper), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return '#' + c.setHSL((h.h + 0.975) % 1, Math.min(0.62, h.s * 0.62), Math.max(0.3, h.l * 0.66)).getHexString(); };
const keyOf = (s: Sheet) => `${s.kind}:${s.topic}`;

/** Without 3D there is no book, so say so plainly and offer a way on. */
function trouble(title: string, text: string) { const v = $('veil'); v.className = 'stuck'; v.querySelector('h2')!.textContent = title; v.querySelector('p')!.textContent = text; v.hidden = false; $('dock').inert = true; }
function open3d(): Stage {
  const c = $('c') as HTMLCanvasElement;
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); trouble('The page got creased.', 'Your place is kept. Open the book again to carry on.'); });
  try { return new Stage(c); } catch (e) { trouble('This browser can’t fold 3D paper.', 'Try Chrome, Edge, Firefox or Safari, or turn on graphics acceleration in the settings.'); throw e; }
}
interface Reading { seed: number; copy: Copy; seen: string[]; heard: boolean; opened: boolean; one?: string; who?: Stranger & { r: () => number } }
const stage = open3d(), dock = new Dock($('dock'));
const words = new Map<number, string>();
let mine: Reading | null = null, now: Reading | null = null, run = 0;

const fresh = (who?: Stranger, seed = who ? who.seed : 1 + Math.floor(Math.random() * 1e6)): Reading => ({ seed, copy: newCopy(seed), seen: [], heard: false, opened: !!who, who: who && { ...who, knows: who.knows.slice(), holds: who.holds.slice(), r: rng(who.seed * 97) } });
const say = (b: { say: string; note?: string }) => { stage.say(b.say, b.note); $('said').textContent = `${b.say} ${b.note ?? ''}`; };
const show = (b: Beat) => { say(b); stage.pose(b.pose); };
const reading = (b: { say: string; note?: string }) => 1500 + (b.say.length + (b.note?.length ?? 0)) * 42;

function count(r: Reading, diff?: { added: number; removed: number }) {
  const t = $('tag'), n = r.copy.turned, all = n + r.copy.ahead.length; t.hidden = !r.opened; t.firstElementChild!.textContent = r.one ? topics.find(x => x.id === r.one)!.name : `Page ${n} of ${all}`;
  if (!diff || r.one || (!diff.added && !diff.removed)) return;
  const b = document.createElement('span'); b.className = 'delta'; b.textContent = [diff.added && `+${diff.added}`, diff.removed && `−${diff.removed}`].filter(Boolean).join('  '); t.append(b); setTimeout(() => b.remove(), 2600);
}
function lay(show: boolean) { const list = now!.copy.ahead.filter(s => !now!.one || s.kind === 'mirror' || s.kind === 'again').map(s => ({ key: keyOf(s), color: paperOf(s) })); return stage.stack(list, show); }

// ---------- things you can play with ----------
let toy: Question['loose'] | 'none' = 'none', pulls = 0, onPull: (() => void) | null = null;
const pullOne = (bagAt: number) => {
  const free = stage.things.map((t, i) => ({ t, i })).filter(o => o.t.p.kind === 'marble' && o.t.spot.gone); if (!free.length) return;
  const { t } = free[Math.floor(Math.random() * free.length)], bag = stage.things[bagAt], side = pulls++ % 2 ? 1 : -1, home = { ...t.raw };
  bag.wob.v += side * 9; bag.vy = 2.4; bag.air = 0.001; t.x.set(0); t.z.set(bag.z.x + 0.6); t.y.set(1.9); t.size.set(0.3); t.up.set(1);
  t.go({ x: side * (2.3 + Math.random() * 1.3), z: (4.1 + Math.random() * 0.7) * stage.zs, y: 0, up: 1, size: 1.25 }); t.vy = 5.5; t.air = 0.01; stage.wake();
  const things = stage.things; setTimeout(() => { if (stage.things !== things) return; stage.dot(t.p.tone === 1 ? INK : WHITE); onPull?.(); }, 700);
  setTimeout(() => { if (stage.things !== things || !toyIsBag()) return; t.go({ x: 0, z: bag.z.x + 0.4, y: 1.8, up: 1, size: 0.6 }); t.vy = 6; t.air = 0.01; stage.wake(); setTimeout(() => { if (stage.things === things && toyIsBag()) { t.go({ ...home, z: home.z * stage.zs, gone: true }); stage.wake(); } }, 420); }, 1500);
};
const toyIsBag = () => toy === 'bag';
stage.onTap = (i, t: Thing) => {
  const k = t.p.kind;
  if (k === 'bag' && toy === 'bag') { pullOne(i); return true; }
  if (k === 'wheel') { t.spin = (12 + Math.random() * 9) * (Math.random() < 0.5 ? -1 : 1); t.wob.v += 3; return true; }
  if (k === 'die') { const q = Math.PI / 2, R = () => Math.floor(Math.random() * 4) * q; t.roll = { t: 0, a: t.b.cube!.quaternion.clone(), b: new T.Quaternion().setFromEuler(new T.Euler(R(), R(), R())), axis: new T.Vector3(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize() }; t.hop(8); return true; }
  if (k === 'coin' && toy === 'coins') { t.flip.to += 6 + (Math.random() < 0.5 ? 1 : 0); t.hop(9); return true; }
  if (k === 'person' && !(t.spot.up ?? 0)) { t.up.go(0.9); t.peek = 0.9; t.wob.v += 4; return true; }
  if (k === 'bell') { t.wob.v += 16; return true; }
  if (k === 'door') { t.wob.v += 9; return true; }
  return false;
};
stage.onPage = () => { if (dock.press) dock.press(); };

// ---------- one page ----------
const save = (r: Reading) => { if (!r.who && !r.one && r.opened) keep({ v: 2, seed: r.seed, at: r.copy.turned, done: r.heard, answers: r.copy.memory.map(m => m.answer), words: r.copy.memory.map((_, i) => words.get(i) ?? '') }); };
/** One idea, opened from the Product page, ends here. It never touches the book you're reading. */
async function done(r: Reading) { const c = await dock.choose([['book', kept() ? 'Back to my book' : 'Start the whole book'], ['more', 'Pick another idea']]); if (c === 'more') { location.href = 'product.html#inside'; await dock.rest(4000); } history.replaceState(null, '', location.pathname); void start(); throw new Stop(); }
const last = (r: Reading) => !!r.one && r.copy.ahead[0]?.kind === 'you';
async function ask(r: Reading, s: Sheet) {
  const q = r.copy.now!.version!, who = r.who; stage.set(q.pieces, r.opened ? q.ask : (i, p) => { const s = q.ask(i, p); return p.kind === 'bag' ? { ...s, size: 1.45 } : s; }); toy = q.loose ?? 'none';
  if (!r.opened) {
    say({ say: 'Reach into the bag.' }); dock.reach(() => stage.onTap(stage.things.length - 1, stage.things.at(-1)!)); $('peer').hidden = false;
    await dock.hold<void>(ok => { onPull = () => { onPull = null; setTimeout(ok, 500); }; }); r.opened = true; count(r); save(r); document.body.classList.add('open'); $('peer').hidden = true; room();
  }
  say(q); stage.pose(q.ask); if (q.topic === 'bell') setTimeout(() => { const b = stage.things.at(-1); if (b?.p.kind === 'bell') { b.wob.v += 16; stage.wake(); } }, 1100);
  const auto = who ? answerAs(who, q, who.r) : undefined; if (who && q.loose === 'bag') setTimeout(() => stage.things.at(-1)?.p.kind === 'bag' && pullOne(stage.things.length - 1), 700);
  let answer: string, said: string;
  if (q.cards) { answer = await dock.cards(q.cards, auto); said = `“${q.cards.find(c => c.key === answer)!.label}”`; }
  else { const [n, d] = await dock.dials(auto ? (auto.split('/').map(Number) as [number, number]) : undefined, r.copy.memory.length < 2 ? 'Type 1 / 2, then Enter' : ''); answer = key(frac(n, d)); said = `${n}\u00a0out\u00a0of\u00a0${d}`; }
  toy = 'none'; dock.clear(); const v = r.copy.hear(answer); r.heard = true; words.set(r.copy.memory.length - 1, said); save(r);
  if (v.right) show(q.right);
  else say({ say: q.cards ? said.slice(1, -1) + '.' : `${said}.`, note: v.idea ? 'That’s the right answer to another question.' : 'The book can’t tell how you got there. It adds a page to show you.' });
  await dock.rest(v.right ? 900 : 700); const d = lay(true); count(r, d);
  if (v.right && v.skipped.length) { await dock.rest(1500); say({ say: `You won’t need ${v.skipped.map(t => `“${topics.find(x => x.id === t)!.name}”`).join(' or ')}.`, note: 'So the book tore it out.' }); }
  if (last(r)) return done(r);
  await dock.next(v.right ? 'Turn the page' : v.idea ? 'Which question?' : 'Show me', who ? 2600 : 0); void s;
}

async function mirror(r: Reading) {
  const q = r.copy.now!.version!, idea = r.copy.now!.idea, beats = idea ? q.mirror[idea] : null, who = r.who;
  if (beats) { stage.set(q.pieces, beats[0].pose); say(beats[0]); await dock.next('And mine?', who ? reading(beats[0]) : 0); show(beats[1]); }
  else { const b = { ...q.right, say: q.right.say.replace(' Yes.', '') }; stage.set(q.pieces, b.pose); say(b); }
  r.copy.mended(); r.heard = true; save(r); if (who) { who.holds = who.holds.filter(h => h !== idea); if (!who.knows.includes(q.topic)) who.knows.push(q.topic); }
  if (last(r)) return done(r);
  await dock.next(r.copy.ahead[0]?.kind === 'again' ? 'Let me try again' : 'Turn the page', who ? reading(beats ? beats[1] : q.right) : 0);
}
async function you(r: Reading) {
  const m = r.copy.turningPoint(); if (!m) return; const { pieces, beats } = youPage(m, words.get(r.copy.memory.indexOf(m)) ?? m.answer.replace('/', '\u00a0out\u00a0of\u00a0')); stage.set(pieces, beats[0].pose);
  for (const [i, b] of beats.entries()) { if (i) stage.pose(b.pose); say(b); await dock.next(['How?', 'Who’s left?', 'Go on', 'Close the book'][i], r.who ? reading(b) : 0); }
}
async function copies(r: Reading) {
  const others = r.who ? COPIES.filter(c => c.name !== r.who!.name).concat() : COPIES, { pieces, beat } = copiesPage(r.seen, others.slice(0, 4));
  if (r.who) beat.say = `${r.who.name}’s copy came out at ${r.seen.length} pages.`; stage.set(pieces, beat.pose); say(beat);
  let c = 'picture'; while (c === 'picture') { c = await dock.choose(r.who ? [['mine', 'Now my copy'], ['next', 'Watch another reader']] : [['again', 'Read a new copy'], ['picture', 'Keep a picture'], ['next', 'Watch another reader']]); if (c === 'picture') await picture(r); }
  if (c === 'again') { forget(); mine = null; void start(); } else if (c === 'mine') void start(); else { who = (who + 1) % strangers.length; void start(strangers[who]); }
}

/** The last page as a picture: yours to keep or send. */
async function picture(r: Reading) {
  stage.draw(); const g = stage.r.domElement, c = document.createElement('canvas'), k = g.width / g.clientWidth, x = c.getContext('2d')!, top = 0, h = Math.round((g.clientHeight - stage.inset.bottom + 46) * k); c.width = g.width; c.height = h;
  x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--table'); x.fillRect(0, 0, c.width, h); x.drawImage(g, 0, -top); x.fillStyle = DARK; x.font = `700 ${15 * k}px Andika`; x.textAlign = 'center'; x.fillText('amogh-code.github.io/one-student-textbook', c.width / 2, h - 16 * k);
  const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png')); if (!blob) return; const file = new File([blob], `my-copy-${r.seen.length}-pages.png`, { type: 'image/png' });
  try { if (touch() && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch { return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- the whole book ----------
async function read(r: Reading, resume: boolean, me: number) {
  while (me === run) {
    if (!resume) { if (!r.copy.ahead.length) return; r.copy.turn(); r.heard = false; save(r); }
    const s = r.copy.now!.sheet, paper = paperOf(s); if (!resume) r.seen.push(s.topic); toy = 'none'; dock.clear();
    if (!r.opened || resume) { stage.clear(); stage.tint(paper); } document.documentElement.style.setProperty('--table', tableOf(paper)); document.documentElement.style.setProperty('--paper', paper);
    lay(resume ? false : r.opened); count(r); if (r.opened && !resume) await stage.turn(paper); if (me !== run) return; resume = false;
    if (s.kind === 'mirror') await mirror(r); else if (s.kind === 'you') await you(r); else if (s.kind === 'copies') { await copies(r); return; } else await ask(r, s);
  }
}
let who = 0;
async function start(someone?: Stranger, one?: string) {
  const me = ++run; dock.cancel(); onPull = null; let resume = false;
  if (someone) { words.clear(); now = fresh(someone); }
  else if (one) { words.clear(); const seed = 1 + Math.floor(Math.random() * 1e6); now = { seed, copy: newCopy(seed, one), seen: [], heard: false, opened: true, one }; }
  else {
    if (now?.who || now?.one) words.clear(); const k = kept(), old = k && reopen(k); // back to the page you were on, if there is one
    if (k && old) { mine = { seed: k.seed, copy: old.copy, seen: old.seen, heard: k.done, opened: true }; words.clear(); k.words.forEach((w, i) => w && words.set(i, w)); } else mine = fresh();
    now = mine; resume = !!now.copy.now && (!now.heard || !now.copy.ahead.length);
    if (now.copy.now) { stage.clear(); stage.tint(paperOf(now.copy.now.sheet)); }
  }
  document.body.classList.toggle('demo', !!someone); document.body.classList.toggle('open', now.opened); const b = $('peer'); b.textContent = someone ? `${someone.name} is reading. Give me the book` : 'Watch it read someone else'; b.hidden = !someone && now.opened; $('menu').hidden = !!someone; shut(); room();
  try { await read(now, resume, me); } catch (e) { if (!(e instanceof Stop)) throw e; }
}
$('peer').addEventListener('click', () => { if (now?.who) void start(); else void start(strangers[who]); });

// ---------- the menu ----------
const menu = $('menu') as HTMLButtonElement, list = $('list');
function shut() { list.hidden = true; menu.setAttribute('aria-expanded', 'false'); }
menu.addEventListener('click', () => { list.hidden = !list.hidden; menu.setAttribute('aria-expanded', String(!list.hidden)); });
addEventListener('pointerdown', e => { if (list.hidden || list.contains(e.target as Node) || menu.contains(e.target as Node)) return; shut(); if (e.target === $('c')) e.stopPropagation(); }, true); // shutting the menu shouldn't also turn the page
$('demo').addEventListener('click', () => void start(strangers[who]));
$('again').addEventListener('click', () => { forget(); mine = null; void start(); });

// ---------- a keyboard, on a laptop ----------
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !list.hidden) { shut(); menu.focus(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return; const at = document.activeElement, typing = at instanceof HTMLInputElement, onButton = at instanceof HTMLButtonElement || at instanceof HTMLAnchorElement || at?.tagName === 'SUMMARY';
  if (e.key.toLowerCase() === 't') { const play = stage.things.map((t, i) => ({ t, i })).filter(o => !o.t.spot.gone && ['bag', 'coin', 'wheel', 'die', 'bell', 'door', 'person'].includes(o.t.p.kind)); if (play.length) { const { t, i } = play[Math.floor(Math.random() * play.length)]; if (!stage.onTap(i, t)) t.hop(); stage.wake(); e.preventDefault(); } return; }
  if (typing || (onButton && e.key === 'Enter')) return; if (dock.key(e.key)) e.preventDefault();
});
stage.onSwipe = () => { if (dock.press) { buzz(14); dock.press(); } };

// ---------- making room ----------
interface Marks { tuck(on?: boolean): void }
let below = false; // the reader has scrolled down to the end notes
function room() { // keep the book clear of the words above and the controls below
  const w = innerWidth, h = innerHeight, open = !now || now.opened, side = h < 520 && w > h, tall = w / h < 0.8, foot = $('dock').firstElementChild as HTMLElement | null, need = foot ? foot.offsetHeight : 0;
  stage.inset = side ? { top: 8, bottom: 8, left: 56, right: open ? 290 : 56 } : tall ? { top: 58, bottom: open ? Math.max(120, need + (touch() ? 68 : 94)) : 100, left: 6, right: 6 } : { top: 22, bottom: open ? 176 : 84, left: 30, right: 30 };
  (window as unknown as { Amogh?: Marks }).Amogh?.tuck((side || (tall && touch())) && open && !below); stage.wake();
}
dock.resized = room; addEventListener('resize', room);
new IntersectionObserver(e => { if (e[0].isIntersecting) stage.wake(); }).observe($('book'));
new IntersectionObserver(e => { below = e[0].isIntersecting; room(); }, { rootMargin: '0px 0px -30% 0px' }).observe($('after'));

const fonts = Promise.all([document.fonts.load('60px "Rammetto One"', 'Reach'), document.fonts.load('700 30px Andika', 'Reach')]).catch(() => null);
void Promise.race([fonts, new Promise(ok => setTimeout(ok, 4000))]).then(() => {
  const q = new URLSearchParams(location.search), one = topics.find(t => t.id === q.get('page'))?.id, seat = strangers.findIndex(s => s.name === q.get('watch')); if (seat > 0) who = seat; if (q.has('new')) forget(); if (location.search && !one) history.replaceState(null, '', location.pathname + location.hash);
  stage.foot.set(100); void start(q.has('watch') ? strangers[who] : undefined, one); requestAnimationFrame(() => { $('veil').hidden = true; });
});
const testDice = rng(5);
if (location.hash === '#test') Object.assign(window, { book: { stage, dock, calm, start, get now() { return now; }, strangers, topics, copiesPage, youPage, readAs, COPIES, lay, say, answer: (i: number, card = false) => { const q = now!.copy.now!.version!, a = answerAs(strangers[i], q, testDice); return card ? q.cards!.findIndex(c => c.key === a) : a; } } });
