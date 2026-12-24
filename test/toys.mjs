// Presses everything on the four pages by mouse, by touch and by keyboard, and says what didn't answer.
// node test/toys.mjs [address]   (needs Playwright, and the built site being served)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:4173/', browser = await chromium.launch({ channel: process.env.CHROME ? undefined : 'chrome', executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] });
let bad = 0; const ok = (name, yes, saw = '') => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'BAD '} ${name}${yes ? '' : ` (${saw})`}`); };

for (const way of ['mouse', 'touch', 'keys', 'calm']) {
  const phone = way === 'touch', c = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: phone, isMobile: phone, reducedMotion: way === 'calm' ? 'reduce' : 'no-preference' }), p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const at = s => p.locator(s).first(), text = s => at(s).innerText(), wait = ms => p.waitForTimeout(ms), open = async f => { await p.goto(base + f); await wait(700); };
  const hit = async s => { const e = at(s); await e.scrollIntoViewIfNeeded(); if (way === 'keys') { await e.focus(); await p.keyboard.press('Enter'); } else if (phone) await e.tap(); else await e.click(); await wait(250); };
  const say = (n, y, saw) => ok(`${way}: ${n}`, y, saw);

  await open('index.html'); await hit('[data-guess="3"]'); say('Home, a wrong guess gets its reason', /one of each can happen two ways/i.test(await text('.two .reply')) && await p.locator('#toss .way').count() === 4, await text('.two .reply'));
  await hit('[data-guess="2"]'); say('Home, the right guess', /^Yes/.test(await text('.two .reply')));
  await at('#steps').scrollIntoViewIfNeeded(); await wait(700); await hit('#steps li:nth-child(3) button'); await wait(700); say('Home, third film comes forward', await at('#steps li:nth-child(3)').evaluate(e => e.classList.contains('on')));
  if (way !== 'calm') say('Home, its film plays', await at('#steps li:nth-child(3) video').evaluate(async v => { const a = v.currentTime; await new Promise(r => setTimeout(r, 900)); return v.currentTime !== a; }));

  await open('product.html'); say('Product, already shows a wrong answer', (await at('#page').getAttribute('src')).includes('3-5') && (await text('#mark')).trim() === '✗');
  for (const [k, mark] of [['1-2', '✗'], ['3-8', '✓']]) { await hit(`[data-say="${k}"]`); await wait(700); say(`Product, ${k}`, (await text('#mark')).trim() === mark && await at('#page').evaluate(i => i.complete && i.naturalWidth > 0) && (await at('#page').getAttribute('src')).includes(k)); }
  say('Product, eleven ideas and the whole book', await p.locator('.cards a').count() === 12); await hit('.cards a[href*="page=doors"]'); await p.waitForURL(/play\.html/); say('Product, a card opens its idea', p.url().endsWith('page=doors'), p.url());

  await open('about.html'); await hit('[data-m="8"]'); say('About, the marbles close up', (await text('#which')).includes('out of everything') && await at('#marbles').evaluate(e => e.classList.contains('is8')));
  await hit('#stacks a:nth-child(3)'); await p.waitForURL(/play\.html/); await wait(3500); say('About, a pile opens that reader', /Mei is reading/.test(await text('#peer')), await text('#peer'));

  await open('made.html'); for (const s of ['3/8', '3/5', '1/2']) { await hit(`[data-say="${s}"]`); const t = await text('#chain'); say(`Made, one answer: ${s}`, /of these 60 would say it/.test(t) && /ms/.test(t) && await p.locator('.who.lie').count() > 0, t); }
  let before = await p.locator('#tiles i').count(), n = 0; await hit('[data-move="wrong"]'); await wait(900); say('Made, a wrong answer changes the pages', await p.locator('#tiles i:not(.gone)').count() !== before && /Planned again/.test(await text('#planned')), await text('#planned'));
  while (!/Print a new copy/.test(await text('#moves')) && n++ < 40) await hit(`[data-move="${n % 3 ? 'right' : 'wrong'}"]`);
  say(`Made, a copy runs to its end (${n} answers)`, /The end\. This copy came out at \d+ pages/.test(await text('#now')), await text('#now')); await hit('[data-move="right"]'); say('Made, prints a new copy', /How often|\?/.test(await text('#now')) && await at('[data-move="wrong"]').isVisible());
  say('Made, 4 and 4 clash', await p.locator('.clash').count() === 2); await hit('[data-n="b-"]'); await hit('[data-n="w+"]'); say('Made, 3 and 5 work', await p.locator('.clash').count() === 0 && /Now the book can tell/.test(await text('#verdict')));
  for (let i = 0; i < 2; i++) await hit('[data-n="b-"]'); say('Made, stops at one marble', await at('[data-n="b-"]').isDisabled() && await text('#blue') === '1');
  await at('#pull').scrollIntoViewIfNeeded(); await wait(2600); const full = await at('#pull').inputValue(), spot = () => at('.exploded i').evaluate(e => e.style.top), top = await spot(); say('Made, the page opens by itself', full === '100', full);
  if (phone) { const b = await at('#pull').boundingBox(), cdp = await c.newCDPSession(p), y = b.y + b.height / 2, t = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await t('touchStart', b.x + b.width - 22); for (let x = b.x + b.width - 22; x > b.x + 30; x -= 22) { await t('touchMove', x); await wait(16); } await t('touchEnd'); }
  else if (way === 'mouse') { const b = await at('#pull').boundingBox(), y = b.y + b.height / 2; await p.mouse.move(b.x + b.width - 20, y); await p.mouse.down(); await p.mouse.move(b.x + 40, y, { steps: 12 }); await p.mouse.up(); } else { await at('#pull').focus(); await p.keyboard.press('Home'); }
  await wait(200); say('Made, and closes in your hand', Number(await at('#pull').inputValue()) < 20 && await spot() !== top, await at('#pull').inputValue());
  for (let i = 1; i <= 4; i++) { await hit(`.flip:nth-child(${i})`); } say('Made, every card turns', await p.locator('.flip[aria-pressed="true"]').count() === 4); await hit('summary'); say('Made, sources unfold', await at('details').evaluate(d => d.open) && await p.locator('details a').first().isVisible());

  await open('how.html#limits'); await p.waitForURL(/about\.html/); say('Old link to the limits still works', p.url().endsWith('about.html#limits'), p.url()); await open('how.html'); await p.waitForURL(/made\.html/); say('Old How it works link still works', true);
  for (const f of ['index', 'product', 'about', 'made']) { await open(f + '.html'); const links = await p.locator('.tabs a').evaluateAll(a => a.map(x => x.getAttribute('href'))); if (way === 'mouse') for (const l of links) { const r = await p.request.get(new URL(l, p.url()).href); if (!r.ok()) say(`${f}: ${l}`, false, r.status()); } say(`${f}: five tabs, this one marked`, links.length === 5 && await p.locator('.tabs a[aria-current]').count() === 1); }
  say('No errors', !errors.length, errors.join(' | ')); await c.close();
}
await browser.close(); console.log(bad ? `${bad} didn’t answer` : 'Everything answered'); process.exit(bad ? 1 : 0);
