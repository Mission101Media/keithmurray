import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { makeDemo } from './demo-audio.mjs';

const source = new URL('../public/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const assets = [
  'app.js', 'catalog.js', 'style.css', 'album-backdrops',
  'turntable.jpg', 'keith-murray-live.jpg', 'keith-murray-crates.jpg',
  'keith-murray-features.jpg', 'keith-murray-1994.jpeg',
];

await rm(output, { recursive:true, force:true });
await mkdir(output);
const index = await readFile(new URL('index.html', source), 'utf8');
await Promise.all([
  ...assets.map(file => cp(new URL(file, source), new URL(file, output), { recursive:true })),
  writeFile(new URL('index.html', output), index.replace('<html lang="en">', '<html lang="en" data-private-demo="unavailable">')),
  ...[0, 1, 2].map(id => writeFile(new URL('demo-' + id + '.wav', output), makeDemo(id))),
]);
console.log('Built the public storefront in dist/.');
