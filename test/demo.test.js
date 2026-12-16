import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createStore } from '../lib/store.js';
import { createDemoApi } from '../public/demo-store.js';

function fixture() {
  const store = createStore(':memory:');
  try { return store.state(); } finally { store.close(); }
}
function memoryStorage() {
  const records = new Map();
  return { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value), records };
}
const leadInput = { company: 'Netlify Demo Studio', contact: 'Taylor Example', email: 'taylor@example.com', city: 'Toronto' };

test('browser demo supports the full workflow and persists across adapter reloads', async () => {
  const storage = memoryStorage();
  const seed = fixture();
  let request = createDemoApi({ seed, storage });
  const lead = await request('leads', leadInput);
  const quote = await request('quotes', { leadId: lead.id, items: [
    { label: 'Plants', quantity: 8, unitCents: 15000, billing: 'once' },
    { label: 'Care', quantity: 1, unitCents: 12000, billing: 'monthly' },
  ] });
  assert.equal(quote.setupCents, 120000);
  assert.equal(quote.monthlyCents, 12000);
  assert.equal((await request('state')).leads.find(l => l.id === lead.id).status, 'Quoted');
  await request(`quotes/${quote.id}/accept`, {});
  await request(`quotes/${quote.id}/accept`, {});
  assert.equal((await request('state')).leads.find(l => l.id === lead.id).status, 'Won');
  await assert.rejects(request(`leads/${lead.id}`, { status: 'Lost' }, 'PATCH'));
  const visit = await request('visits', { leadId: lead.id, date: '2026-12-20', time: '10:00', technician: 'Alex Morgan', kind: 'Installation' });
  await request(`visits/${visit.id}/complete`, { notes: 'Installed and checked all eight plants.', replacement: true });
  await assert.rejects(request(`visits/${visit.id}/complete`, { notes: 'Duplicate', replacement: false }));
  request = createDemoApi({ seed, storage });
  const saved = (await request('state')).visits.find(v => v.id === visit.id);
  assert.equal(saved.status, 'Completed');
  assert.equal(saved.notes, 'Installed and checked all eight plants.');
  assert.equal(saved.replacement, true);
});

test('browser demo changes and resets are isolated to each visitor storage', async () => {
  const seed = fixture();
  const first = createDemoApi({ seed, storage: memoryStorage() });
  const second = createDemoApi({ seed, storage: memoryStorage() });
  await first('leads', leadInput);
  assert.equal((await first('state')).leads.length, 9);
  assert.equal((await second('state')).leads.length, 8);
  await second('leads', { ...leadInput, company: 'Second visitor' });
  await first('demo/reset', {});
  assert.equal((await first('state')).leads.length, 8);
  assert.equal((await second('state')).leads.length, 9);
});

test('browser validation failures preserve previously saved records', async () => {
  const storage = memoryStorage();
  const request = createDemoApi({ seed: fixture(), storage });
  const initial = await request('state');
  await assert.rejects(request('quotes', { leadId: 'lead-1', items: [null] }));
  await assert.rejects(request('leads', { ...leadInput, email: 'bad-email' }));
  await assert.rejects(request('visits', { leadId: 'lead-6', date: '2026-12-20', time: '10:00', technician: 'Alex Morgan', kind: 'Installation' }));
  const after = await request('state');
  assert.deepEqual(after.leads, initial.leads);
  assert.deepEqual(after.quotes, initial.quotes);
  assert.deepEqual(after.visits, initial.visits);
});

test('failed browser storage writes do not pretend a record was saved', async () => {
  const storage = memoryStorage();
  const request = createDemoApi({ seed: fixture(), storage });
  await request('state');
  const savedWrite = storage.setItem;
  storage.setItem = () => { throw new Error('Quota exceeded'); };
  await assert.rejects(request('leads', leadInput), /could not save this change/);
  storage.setItem = savedWrite;
  assert.equal((await request('state')).leads.length, 8);
});

test('fresh demo visits use the visitor date in each customer city, even long after build', async () => {
  const seed = fixture();
  const request = createDemoApi({ seed, storage: memoryStorage(), clock: () => new Date('2030-12-17T06:00:00Z') });
  const current = await request('state');
  assert.equal(current.today.Toronto, '2030-12-17');
  assert.equal(current.today.Vancouver, '2030-12-16');
  assert.equal(current.visits.find(v => v.id === 'visit-1').date, '2030-12-17');
  assert.equal(current.visits.find(v => v.id === 'visit-3').date, '2030-12-16');
  assert.equal(current.visits.find(v => v.id === 'visit-4').date, '2030-12-18');
});

test('reset recovers corrupt browser data without requiring a readable state', async () => {
  const storage = memoryStorage();
  const request = createDemoApi({ seed: fixture(), storage });
  await request('state');
  const key = [...storage.records.keys()][0];
  storage.setItem(key, '{broken');
  await assert.rejects(request('state'), /Reset demo/);
  await request('demo/reset', {});
  assert.equal((await request('state')).leads.length, 8);
});

test('static build contains the browser app and fresh fictional data, without server or database files', () => {
  const root = resolve(import.meta.dirname, '..');
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root });
  const built = resolve(root, 'dist');
  assert.match(readFileSync(resolve(built, 'index.html'), 'utf8'), /data-storage="browser"/);
  assert.match(readFileSync(resolve(built, 'index.html'), 'utf8'), /saved only in this browser/);
  assert.match(readFileSync(resolve(built, 'index.html'), 'utf8'), /Developed by Nishi Surti/);
  assert.match(readFileSync(resolve(built, 'index.html'), 'utf8'), /href="https:\/\/www\.linkedin\.com\/in\/nishisurti\/"/);
  assert.equal(JSON.parse(readFileSync(resolve(built, 'demo-seed.json'), 'utf8')).leads.length, 8);
  for (const file of ['app.js', 'demo-store.js', 'styles.css', 'favicon.svg', 'benjis-logo.avif', 'lib/domain.js', '_headers']) assert.ok(existsSync(resolve(built, file)), file);
  for (const file of ['server.js', 'lib/store.js', 'data', '.git', '.env']) assert.equal(existsSync(resolve(built, file)), false, file);
});
