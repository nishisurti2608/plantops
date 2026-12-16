import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { request as httpRequest } from 'node:http';
import { createApp } from '../server.js';
import { createStore } from '../lib/store.js';

async function setup(t) {
  const app = createApp({ database: ':memory:' });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(() => new Promise(resolve => { app.server.close(resolve); app.server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const request = async (path, body, method = 'POST', headers = {}) => {
    const response = await fetch(`${base}/api/${path}`, body === undefined ? {} : { method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  };
  return { ...app, request, base };
}

const newLead = { company: 'Test Studio', contact: 'Alex Example', email: 'alex@example.com', city: 'Vancouver', address: '10 Example Street', notes: 'Lobby refresh.' };
const items = [
  { label: 'Plants', quantity: 3, unitCents: 12550, billing: 'once' },
  { label: 'Monthly care', quantity: 1, unitCents: 12000, billing: 'monthly' },
];

test('complete HTTP workflow: lead → draft → accepted → scheduled → completed', async t => {
  const { request } = await setup(t);
  const created = await request('leads', newLead);
  assert.equal(created.status, 201);
  const leadId = created.body.id;
  assert.equal(created.body.status, 'New');
  const visitData = { leadId, date: '2026-12-20', time: '10:30', technician: 'Sam Rivera', kind: 'Installation', instructions: 'Use loading entrance.' };
  assert.equal((await request('visits', visitData)).status, 400);

  const quote = await request('quotes', { leadId, items });
  assert.equal(quote.status, 201);
  assert.equal(quote.body.setupCents, 37650);
  assert.equal(quote.body.monthlyCents, 12000);
  let current = (await request('state')).body;
  assert.equal(current.leads.find(l => l.id === leadId).status, 'Quoted');

  const accepted = await request(`quotes/${quote.body.id}/accept`, {});
  assert.equal(accepted.body.status, 'Accepted');
  assert.equal((await request(`quotes/${quote.body.id}/accept`, {})).status, 200);
  current = (await request('state')).body;
  assert.equal(current.leads.find(l => l.id === leadId).status, 'Won');
  assert.equal((await request(`leads/${leadId}`, { status: 'Lost' }, 'PATCH')).status, 400);

  const visit = await request('visits', visitData);
  assert.equal(visit.status, 201);
  assert.equal((await request(`visits/${visit.body.id}/complete`, { notes: ' ', replacement: false })).status, 400);
  const completed = await request(`visits/${visit.body.id}/complete`, { notes: 'Installed three plants. One planter needs replacing.', replacement: true });
  assert.equal(completed.status, 200);
  assert.equal(completed.body.replacement, true);
  assert.equal(completed.body.status, 'Completed');
  assert.ok(completed.body.completedAt);
  assert.equal((await request(`visits/${visit.body.id}/complete`, { notes: 'Duplicate', replacement: false })).status, 409);
  const saved = (await request('state')).body.visits.find(v => v.id === visit.body.id);
  assert.equal(saved.notes, completed.body.notes);
  assert.equal(saved.replacement, true);
});

test('rejects malformed API requests and missing customers without creating quotes', async t => {
  const { request, base } = await setup(t);
  const initial = (await request('state')).body.quotes.length;
  assert.equal((await request('quotes', { leadId: 'missing', items })).status, 404);
  assert.equal((await request('quotes', { leadId: 'lead-1', items: [null] })).status, 400);
  assert.equal((await request('leads', { ...newLead, company: '' })).status, 400);
  assert.equal((await request('leads', newLead, 'POST', { Origin: 'https://other.example' })).status, 403);
  const badJson = await fetch(`${base}/api/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(badJson.status, 400);
  const missingContentType = await fetch(`${base}/api/leads`, { method: 'POST', body: JSON.stringify(newLead) });
  assert.equal(missingContentType.status, 415);
  assert.equal((await request('state')).body.quotes.length, initial);
});

test('serves the app, restricts file paths, and restores sample data', async t => {
  const { request, base } = await setup(t);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  const html = await page.text();
  assert.match(html, /Benji’s/);
  assert.match(html, /Developed by Nishi Surti/);
  assert.match(html, /href="https:\/\/www\.linkedin\.com\/in\/nishisurti\/"/);
  const logo = await fetch(`${base}/benjis-logo.avif`);
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get('content-type'), 'image/avif');
  assert.equal((await fetch(`${base}/lib/store.js`)).status, 404);
  await request('leads', newLead);
  assert.equal((await request('state')).body.leads.length, 9);
  const reset = await request('demo/reset', {});
  assert.equal(reset.status, 200);
  assert.equal(reset.body.leads.length, 8);
  assert.equal(reset.body.quotes.length, 5);
  assert.equal(reset.body.visits.length, 5);
});

test('preserves Unicode when a multibyte character crosses HTTP chunk boundaries', async t => {
  const { base, request } = await setup(t);
  const company = 'Lumière 🌿 Studio';
  const payload = Buffer.from(JSON.stringify({ ...newLead, company }));
  const split = payload.indexOf(Buffer.from('🌿')) + 2;
  const response = await new Promise((resolve, reject) => {
    const req = httpRequest(`${base}/api/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(Buffer.concat(chunks).toString('utf8')) }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.write(payload.subarray(0, split));
    setTimeout(() => req.end(payload.subarray(split)), 10);
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.company, company);
  assert.equal((await request('state')).body.leads.find(l => l.id === response.body.id).company, company);
});

test('SQLite preserves added records and completed care notes after reopening', () => {
  const directory = mkdtempSync(join(tmpdir(), 'plantops-test-'));
  const filename = join(directory, 'test.sqlite');
  let store;
  try {
    store = createStore(filename);
    const lead = store.addLead({ ...newLead, status: 'Won' });
    const visit = store.addVisit({ leadId: lead.id, date: '2026-12-20', time: '09:00', technician: 'Alex Morgan', kind: 'Maintenance' });
    store.completeVisit(visit.id, { notes: 'Watered and inspected every plant.', replacement: true });
    store.close();
    store = createStore(filename);
    const current = store.state();
    assert.equal(current.leads.find(l => l.id === lead.id).company, newLead.company);
    assert.equal(current.visits.find(v => v.id === visit.id).notes, 'Watered and inspected every plant.');
    assert.equal(current.visits.find(v => v.id === visit.id).replacement, true);
  } finally {
    store?.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
