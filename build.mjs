// Bundles the book into dist/. With --serve it also serves it at http://localhost:4173
import { build, context } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { readAs, strangers } from './src/book/book.ts';

const serve = process.argv.includes('--serve');
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/fonts', { recursive: true });
const f = p => `node_modules/@fontsource/${p}`;
copyFileSync(f('rammetto-one/files/rammetto-one-latin-400-normal.woff2'), 'dist/fonts/rammetto.woff2');
copyFileSync(f('andika/files/andika-latin-400-normal.woff2'), 'dist/fonts/andika.woff2');
copyFileSync(f('andika/files/andika-latin-700-normal.woff2'), 'dist/fonts/andika-bold.woff2');
for (const page of ['index.html', 'product.html', 'about.html', 'made.html', 'play.html', 'how.html']) copyFileSync(page, `dist/${page}`);
copyFileSync('src/app/pages.css', 'dist/pages.css');
copyFileSync('src/app/book.css', 'dist/book.css'); if (existsSync('public')) cpSync('public', 'dist', { recursive: true }); writeFileSync('dist/.nojekyll', '');

// The pretend readers on the last page: read their copies once, here, and ship the result.
const copies = strangers.map(s => ({ name: s.name, pages: readAs(s).pages.map(p => p.topic) }));
const small = { entryPoints: { start: 'src/app/start.ts', product: 'src/app/product.ts', about: 'src/app/about.ts', made: 'src/app/made.ts' }, outdir: 'dist', bundle: true, minify: true, format: 'esm', target: 'es2022', define: { COPIES: JSON.stringify(copies) }, legalComments: 'none', logLevel: 'info' };
const options = { entryPoints: ['src/app/main.ts'], outfile: 'dist/book.js', bundle: true, minify: true, format: 'esm', target: 'es2022', define: { COPIES: JSON.stringify(copies) }, legalComments: 'none', logLevel: 'info' };
await build(small);
if (serve) { const c = await context(options); await c.watch(); const { port } = await c.serve({ servedir: 'dist', port: 4173 }); console.log(`http://localhost:${port}`); } else await build(options);
