import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from '../lib/store.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'dist');
await rm(target, { recursive: true, force: true });
await mkdir(resolve(target, 'lib'), { recursive: true });
await cp(resolve(root, 'public'), target, { recursive: true });
await cp(resolve(root, 'lib/domain.js'), resolve(target, 'lib/domain.js'));

// Always generate from a new in-memory fixture, never from the user's local data.
const store = createStore(':memory:');
try { await writeFile(resolve(target, 'demo-seed.json'), JSON.stringify(store.state())); }
finally { store.close(); }

let html = await readFile(resolve(target, 'index.html'), 'utf8');
html = html.replace('<html lang="en">', '<html lang="en" data-storage="browser">')
  .replace('Demo workspace</span>', 'Browser demo</span>')
  .replace('Independent portfolio project · All customer data is fictional', 'Fictional demo · Changes are saved only in this browser');
await writeFile(resolve(target, 'index.html'), html);
await writeFile(resolve(target, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: same-origin
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
`);
console.log('Netlify demo built in dist/. Publish this folder. Changes are saved separately in each visitor’s browser.');
