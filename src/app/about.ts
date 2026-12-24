// About: our take, four real copies of the book, and what it can't do.
import { topics } from '../book/topics.ts';
import { $, all, press } from './site.ts';

declare const COPIES: { name: string; pages: string[] }[];
const box = $('#marbles'), marbles = all<HTMLButtonElement>('[data-m]'); box.innerHTML = Array.from({ length: 8 }, (_, i) => `<i class="${i < 3 ? 'blue' : ''}" style="--n:${i};--k:${i < 3 ? i : i - 3}"></i>`).join('') + '<u></u>';
marbles.forEach(b => b.addEventListener('click', () => { press(marbles, b); box.className = `marbles is${b.dataset.m}`; $('#which').textContent = b.dataset.m === '5' ? 'Right, if you mean blue against white.' : 'Right, if you mean blue out of everything.'; }));

// The copies the book really prints for its four pretend readers, page by page.
const paper = (id: string) => topics.find(t => t.id === id)?.paper ?? '#fffdf8';
$('#stacks').innerHTML = COPIES.map(c => `<a href="play.html?watch=${c.name}" aria-label="Watch ${c.name}’s copy, ${c.pages.length} pages"><span class="pile">${c.pages.map((p, i) => `<i style="--c:${paper(p)};--i:${i}"></i>`).join('')}</span><b>${c.name}</b><span>${c.pages.length} pages</span></a>`).join('');
