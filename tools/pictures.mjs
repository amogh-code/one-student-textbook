// Takes the site's pictures from the real book: node tools/pictures.mjs hero|end|1|2|3|typed|shots|parts laptop|phone
// Needs a built site at localhost:4173, Playwright and ffmpeg.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , what = 'hero', size = 'laptop'] = process.argv, phone = size === 'phone', out = 'public/start', end = phone ? '-p' : '';
mkdirSync(out, { recursive: true });
const still = ['hero', 'end', 'shots', 'parts'].includes(what), film = !still;
const view = what === 'parts' ? { width: 900, height: 960 } : still ? (phone ? { width: 390, height: 430 } : { width: 960, height: 760 }) : phone ? { width: 390, height: 700 } : { width: 1180, height: 740 };
const b = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const c = await b.newContext({ viewport: view, deviceScaleFactor: what === 'shots' || what === 'parts' ? 1 : still ? 2 : phone ? 1.5 : 1, hasTouch: phone, isMobile: phone }), p = await c.newPage();
p.on('pageerror', e => console.log('ERROR', e.message));
if (film) await p.clock.install({ time: 1e12 });
await p.route('**/signature.js', r => r.abort());
await p.goto('http://localhost:4173/play.html#test');
const webp = (png, to, q) => execFileSync('python3', ['-c', 'import sys;from PIL import Image;im=Image.open(sys.argv[1]);b=im.getbbox() if im.mode=="RGBA" else None;im=im.crop(b) if b and sys.argv[4]=="1" else im;im.save(sys.argv[2],quality=int(sys.argv[3]),method=6);print(sys.argv[2],im.size)', png, to, String(q), still ? '1' : '0'], { stdio: 'inherit' });

const setup = `(() => { const { stage, dock } = window.book; dock.cancel(); stage.manual = true; cancelAnimationFrame(stage.raf); stage.raf = 0; })()`, save = (url, name, q = 82) => { writeFileSync(`/tmp/${what}.png`, Buffer.from(url.split(',')[1], 'base64')); webp(`/tmp/${what}.png`, `public/shots/${name}.webp`, q); };
if (what === 'shots') { // every idea's first page, the three answers to the first question, and the page that shows how it read you
  mkdirSync('public/shots', { recursive: true }); await p.waitForFunction('window.book && document.fonts.status==="loaded"'); await p.waitForTimeout(500); await p.evaluate(setup);
  const take = (id, v, beat, left) => p.evaluate(([id, v, beat, left]) => {
    const { stage, topics, say, youPage, readAs, strangers } = window.book; stage.inset = { top: 12, bottom: 90, left: 40, right: 90 }; stage.foot.set(90); let q, b, paper;
    if (id === 'you') { const m = readAs(strangers[0]).copy.turningPoint(), y = youPage(m, m.answer.replace('/', ' out of ')); q = y; b = y.beats[beat]; paper = '#ff9f8a'; }
    else { const t = topics.find(t => t.id === id); q = t.versions[v](); b = beat === 'ask' ? { say: q.say, note: q.note, pose: q.ask } : beat === 'right' ? q.right : q.mirror[beat][0]; paper = beat === 'ask' || beat === 'right' ? t.paper : { against: '#ffc1d8', evens: '#ffc1d8' }[beat] ?? t.paper; }
    const at = Math.max(0, topics.findIndex(t => t.id === id)); stage.clear(); stage.tint(paper); stage.stack(Array.from({ length: left }, (_, i) => ({ key: id + i, color: topics[(at + 1 + Math.floor(i / 2)) % 11].paper })), false);
    stage.set(q.pieces, b.pose); say(b); for (let i = 0; i < 110; i++) stage.step(1 / 30); stage.draw(); return document.getElementById('c').toDataURL('image/png');
  }, [id, v, beat, left]);
  const ids = await p.evaluate(() => window.book.topics.map(t => t.id));
  for (const [i, id] of ids.entries()) save(await take(id, 0, 'ask', 20 - Math.round(i * 1.7)), id);
  save(await take('count', 0, 'right', 16), 'said-3-8'); save(await take('count', 0, 'against', 20), 'said-3-5'); save(await take('count', 0, 'evens', 20), 'said-1-2'); save(await take('you', 0, 2, 1), 'read');
} else if (what === 'parts') { // one real page, pulled apart in 14 steps, with the place of each label
  mkdirSync('public/shots/parts', { recursive: true }); await p.waitForFunction('window.book && document.fonts.status==="loaded"'); await p.waitForTimeout(500); await p.evaluate(setup);
  await p.evaluate(() => {
    const { stage, topics, say } = window.book, t = topics.find(t => t.id === 'given'), q = t.versions[0](); stage.inset = { top: 90, bottom: 270, left: 30, right: 80 }; stage.foot.set(270); stage.clear(); stage.tint(t.paper);
    stage.stack(Array.from({ length: 12 }, (_, i) => ({ key: 'p' + i, color: topics[(i + 8) % 11].paper })), false); stage.set(q.pieces, q.right.pose); say(q.right); for (let i = 0; i < 110; i++) stage.step(1 / 30);
    const T = stage.things.map(t => [t.root, t.root.position.clone()]), W = stage.words.map(w => [w.mesh, w.mesh.position.clone()]), L = stage.leaves.map(l => [l.mesh, l.mesh.position.clone()]);
    const right = stage.things.filter(t => !t.spot.gone).sort((a, b) => b.root.position.x - a.root.position.x)[0];
    window.apart = k => { T.forEach(([m, p]) => { m.position.y = p.y + k * 1.9; }); W.forEach(([m, p]) => { m.position.z = p.z + k * 2.6; m.position.y = p.y + k * 1.15; }); L.forEach(([m, p], i) => { m.position.y = p.y - k * (0.75 + i * 0.42); }); stage.ground.position.y = stage.low.x - k * 6; stage.draw();
      const V = (m, x, y, z) => { m.updateWorldMatrix(true, false); const v = stage.sun.position.clone().set(x, y, z).applyMatrix4(m.matrixWorld).project(stage.cam); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
      return { url: document.getElementById('c').toDataURL('image/png'), at: [V(W[0][0], -4.9, 1.1, 0), V(right.root, 1.35, 0.7, 0), V(L[5][0], 4.7, 6.2, 0)] }; };
  });
  const N = 14, all = []; for (let i = 0; i < N; i++) { const t = i / (N - 1), { url, at } = await p.evaluate(k => window.apart(k), t * t * (3 - 2 * t)); writeFileSync(`/tmp/${what}.png`, Buffer.from(url.split(',')[1], 'base64')); execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[2],quality=74,method=6)', `/tmp/${what}.png`, `public/shots/parts/${i}.webp`]); all.push(at.map(a => a.map(n => +n.toFixed(4)))); }
  writeFileSync('src/app/parts.json', JSON.stringify({ size: view, at: all }) + '\n'); console.log(JSON.stringify(all.at(-1)));
} else if (!film) {
  await p.waitForFunction('window.book && document.fonts.status==="loaded"'); await p.waitForTimeout(500);
  const url = await p.evaluate(([phone, what]) => {
    const { stage, topics, say, dock, copiesPage, COPIES } = window.book; dock.cancel(); stage.manual = true; cancelAnimationFrame(stage.raf); stage.raf = 0;
    stage.inset = phone ? { top: 6, bottom: 40, left: 8, right: 26 } : { top: 10, bottom: 96, left: 30, right: 90 }; stage.foot.set(stage.inset.bottom);
    const colour = i => topics[i % 11].paper, all = Array.from({ length: 19 }, (_, i) => ({ key: 'k' + i, color: colour(i * 4 + 5) }));
    stage.clear(); stage.tint(topics[0].paper); stage.stack(all, false);
    if (what === 'end') { const mine = 'count count next next list memory both either either atleast given given given doors bell bell long you you'.split(' '), { pieces, beat } = copiesPage(mine, COPIES); stage.clear(); stage.tint('#cfd6ff'); stage.set(pieces, beat.pose); say({ say: beat.say }); for (let i = 0; i < 110; i++) stage.step(1 / 30); stage.draw(); return document.getElementById('c').toDataURL('image/png'); }
    const at = [ // back row first, so nothing hides behind the bag
      [{ kind: 'wheel', of: [1, 3] }, { x: -3.05, z: 1.7, up: 1, size: 0.72 }], [{ kind: 'bell' }, { x: 2.9, z: 1.7, up: 1, size: 1.1 }],
      [{ kind: 'bag' }, { x: 0, z: 2.4, up: 1, size: 1.42 }],
      [{ kind: 'person', tone: 1, hat: true, brolly: true }, { x: 3.2, z: 4.3, up: 1, size: 1.3, tone: 1 }], [{ kind: 'person' }, { x: 1.95, z: 4.75, up: 1, size: 1.12, tone: 0 }],
      [{ kind: 'coin', face: 1 }, { x: -3.6, z: 4.5, up: 1, size: 1.25, tone: 1, face: 1 }], [{ kind: 'die', tone: 1, pips: [5, 3] }, { x: -1.95, z: 4.9, up: 0, size: 1.15, tone: 1 }],
      [{ kind: 'marble', tone: 1 }, { x: -0.55, z: 5.2, up: 1, size: 1.2, tone: 1 }], [{ kind: 'marble' }, { x: 0.65, z: 5.35, up: 1, size: 1.1, tone: 0 }],
    ];
    stage.set(at.map(a => a[0]), i => ({ ...at[i][1], z: at[i][1].z })); say({ say: 'One-Student Textbook' });
    for (let i = 0; i < 110; i++) stage.step(1 / 30);
    stage.draw(); return document.getElementById('c').toDataURL('image/png');
  }, [phone, what]);
  writeFileSync(`/tmp/${what}${end}.png`, Buffer.from(url.split(',')[1], 'base64')); webp(`/tmp/${what}${end}.png`, `${out}/${what}${end}.webp`, 84);
} else {
  // Every clock on the page is stepped by hand, so slow drawing here never shows in the film.
  const FPS = 25, dir = `/tmp/film-${what}${end}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); let n = 0;
  await p.addStyleTag({ content: '#menu,#peer,.hint{display:none!important} #hand{position:fixed;z-index:99;left:0;top:0;pointer-events:none;filter:drop-shadow(0 5px 4px rgb(23 16 58/.35))}' });
  await p.clock.runFor(900); await p.waitForFunction('window.book');
  await p.evaluate(phone => {
    const s = window.book.stage; s.real = s.draw.bind(s); s.draw = () => {}; s.pace = () => {}; const h = document.createElement('div'); h.id = 'hand';
    h.innerHTML = phone ? '<svg width="64" height="64" viewBox="-32 -32 64 64"><circle r="22" fill="#fffdf8" fill-opacity=".78" stroke="#17103a" stroke-width="3"/></svg>' : '<svg width="40" height="50" viewBox="0 0 40 50"><path d="M4 3 4 38 13 30 19 45 27 42 21 27 33 26Z" fill="#fffdf8" stroke="#17103a" stroke-width="3" stroke-linejoin="round"/></svg>';
    document.body.append(h); const born = new WeakMap(); let t = 0; window.film = { x: innerWidth * (phone ? 0.8 : 0.72), y: innerHeight * 0.8, down: 0, put() { const k = 1 - this.down * 0.22; h.style.transform = `translate(${this.x - (phone ? 32 : 4)}px,${this.y - (phone ? 32 : 3)}px) scale(${k})`; }, tick(ms) { t += ms; for (const a of document.getAnimations()) { if (!born.has(a)) { born.set(a, t); a.pause(); } const e = a.effect.getComputedTiming().endTime; if (t - born.get(a) >= e) a.finish(); else a.currentTime = t - born.get(a); } } };
    window.film.put();
  }, phone);
  const frame = async () => { await p.clock.runFor(1000 / FPS); await p.evaluate(ms => { window.film.tick(ms); window.book.stage.real(); window.film.put(); }, 1000 / FPS); await p.screenshot({ path: `${dir}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 }); };
  const wait = async s => { for (let i = 0; i < s * FPS; i++) await frame(); };
  const skip = async s => { for (let i = 0; i < s * 10; i++) { await p.clock.runFor(100); await p.evaluate(() => window.film.tick(100)); } };
  const go = async (x, y, s = 0.5) => { const from = await p.evaluate(() => [window.film.x, window.film.y]), k = Math.round(s * FPS); for (let i = 1; i <= k; i++) { const t = i / k, e = t * t * (3 - 2 * t); await p.evaluate(([x, y]) => { window.film.x = x; window.film.y = y; }, [from[0] + (x - from[0]) * e, from[1] + (y - from[1]) * e]); await frame(); } };
  const press = async (x, y) => { await p.evaluate(() => { window.film.down = 1; }); await frame(); if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await frame(); await p.evaluate(() => { window.film.down = 0; }); };
  const on = async sel => { const q = await p.locator(sel).first().boundingBox(); return [q.x + q.width / 2, q.y + q.height / 2]; };
  const bag = () => p.evaluate(() => { const { stage } = window.book, v = stage.things.at(-1).root.position.clone(); v.y += 1.3; v.z += 1; stage.cam.updateMatrixWorld(); v.project(stage.cam); return [(v.x + 1) / 2 * stage.W, (1 - v.y) / 2 * stage.H]; });
  const until = async f => { for (let i = 0; i < 60 && !(await p.evaluate(f)); i++) await skip(0.1); };
  if (what === 'typed') { // the book in the hand and on the desk, with 3 out of 8 being typed
    await skip(2); await press(...(await bag())); await until(() => document.querySelector('.dials,.pad')); await skip(4); if (phone) { for (const k of ['.k3', '.pad .go', '.k8']) await p.touchscreen.tap(...(await on(k))); } else await p.keyboard.type('3/8'); await skip(1.5); const h = phone ? await on('.pad .go') : await on('.dials .strip-btn'); await p.evaluate(([x, y]) => { window.film.x = x + (innerWidth > 600 ? 40 : 0); window.film.y = y + 12; }, h); await frame(); await frame(); mkdirSync('public/shots', { recursive: true }); webp(`${dir}/${String(n - 1).padStart(4, '0')}.jpg`, `public/shots/typed${end}.webp`, 84); await b.close(); process.exit(); }
  if (what === '1') { await skip(2.5); await wait(0.3); const q = await bag(); await go(...q, 0.6); await press(...q); await wait(1.1);
    const toy = async (id, v, kind, act) => { // two more toys from later pages
      await p.evaluate(({ id, v }) => { const { stage, topics, say, dock } = window.book, t = topics.find(t => t.id === id), q = t.versions[v](); dock.cancel(); document.getElementById('tag').hidden = true; stage.clear(); stage.tint(t.paper); stage.set(q.pieces, q.ask); say(q); document.documentElement.style.transition = 'none'; document.documentElement.style.setProperty('--table', { both: '#cf5f7d', list: '#3f9c94' }[id]); }, { id, v }); await skip(2);
      const at = await p.evaluate(kind => { const { stage } = window.book; stage.cam.updateMatrixWorld(); return stage.things.map((t, i) => ({ t, i })).filter(o => o.t.p.kind === kind && !o.t.spot.gone).map(({ t, i }) => { const v = t.root.position.clone(); v.y += 0.9; v.z += 0.4; v.project(stage.cam); return [(v.x + 1) / 2 * stage.W, (1 - v.y) / 2 * stage.H, i]; }); }, kind);
      for (const [x, y, i] of at) { await go(x, y, 0.28); await p.evaluate(([i, act]) => { const { stage } = window.book, t = stage.things[i]; window.film.down = 1; if (act === 'spin') { t.spin = 15; t.wob.v += 3; } else { t.flip.to += 5; t.hop(9); } }, [i, act]); await frame(); await frame(); await p.evaluate(() => { window.film.down = 0; }); } await wait(1);
    };
    await toy('both', 0, 'wheel', 'spin'); await toy('list', 0, 'coin', 'flip'); }
  else {
    await skip(2); await press(...(await bag())); await until(() => document.querySelector('.dials,.pad')); await skip(3); n = 0;
    const type = async (d, go1) => { if (phone) { const q = await on(`.k${d}`); await go(...q, 0.35); await press(...q); await wait(0.25); if (go1) { const g = await on('.pad .go'); await go(...g, 0.3); await press(...g); await wait(0.15); } } else { await wait(0.3); await p.keyboard.type(String(d)); await wait(0.35); if (go1) await p.keyboard.press('/'); } };
    if (what === '2') await wait(0.5);
    await type(3, true); await type(what === '2' ? 8 : 5, false); if (what === '2') await wait(0.35);
    const g = await on(phone ? '.pad .go' : '.dials .strip-btn'); await go(...g, 0.4); await press(...g);
    if (what === '2') await wait(2.1);
    else { await skip(0.05); n = 0; await wait(2.1); await until(() => document.querySelector('.strip-btn.main:not(.hush)')); const m = await on('.strip-btn.main'); await go(...m, 0.45); await press(...m); await go(m[0] + (phone ? 120 : 190), m[1] - (phone ? 150 : 60), 0.5); await wait(2.6); }
  }
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-movflags', '+faststart', '-an', `${out}/${what}${end}.mp4`], { stdio: 'inherit' });
  const best = what === '1' ? Math.round(FPS * 1.55) : n - 6; webp(`${dir}/${String(best).padStart(4, '0')}.jpg`, `${out}/${what}${end}.webp`, 80); console.log(what, size, n, 'frames');
}
await b.close();
