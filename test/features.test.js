import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../lib/store.js';
import { createDemoApi } from '../public/demo-store.js';

const baseLead = { company: 'QA Example Office', contact: 'Taylor Example', email: 'taylor@example.com', city: 'Toronto' };
const baseItem = { label: 'Office plants', quantity: 1, unitCents: 15000, billing: 'once' };
const baseVisit = { leadId: 'lead-1', date: '2026-12-20', time: '09:30', technician: 'Alex Morgan', kind: 'Maintenance' };

function setup(t, mode) {
  const store = createStore(':memory:');
  if (mode === 'browser') {
    const seed = store.state();
    store.close();
    const saved = new Map();
    return createDemoApi({ seed, storage: { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) } });
  }
  t.after(() => store.close());
  return async (path, body, method = 'POST') => {
    if (path === 'state') return store.state();
    if (path === 'leads') return store.addLead(body);
    if (path === 'quotes') return store.addQuote(body);
    if (path === 'visits') return store.addVisit(body);
    if (path === 'demo/reset') { store.reset(); return store.state(); }
    let match;
    if (method === 'PATCH' && (match = path.match(/^leads\/([^/]+)$/))) return store.updateLead(match[1], body);
    if ((match = path.match(/^quotes\/([^/]+)\/accept$/))) return store.acceptQuote(match[1]);
    if ((match = path.match(/^visits\/([^/]+)\/complete$/))) return store.completeVisit(match[1], body);
    throw new Error('Unsupported test operation');
  };
}

for (const mode of ['sqlite', 'browser']) {
  test(`${mode}: initial dashboard figures match sample records`, async t => {
    const request = setup(t, mode);
    const state = await request('state');
    assert.equal(state.leads.length, 8);
    assert.equal(state.quotes.filter(q => q.status === 'Draft').length, 2);
    assert.equal(state.leads.filter(l => !['Won', 'Lost'].includes(l.status)).length, 5);
    assert.equal(state.quotes.filter(q => q.status === 'Accepted').reduce((sum, q) => sum + q.monthlyCents, 0), 60000);
    assert.equal(state.visits.filter(v => v.date === state.today[state.leads.find(l => l.id === v.leadId).city]).length, 3);
  });

  test(`${mode}: lead stages and supported cities retain complete contact details`, async t => {
    const request = setup(t, mode);
    for (const city of ['Toronto', 'Vancouver']) {
      for (const status of ['New', 'Contacted', 'Quoted', 'Won', 'Lost']) {
        const result = await request('leads', { ...baseLead, company: ` ${city} ${status} `, city, status, address: ' 25 Example Street ', notes: ' Consultation requested. ' });
        assert.equal(result.company, `${city} ${status}`);
        assert.equal(result.address, '25 Example Street');
        assert.equal(result.notes, 'Consultation requested.');
        assert.equal(result.email, baseLead.email);
        assert.equal(result.status, status);
      }
    }
  });

  test(`${mode}: invalid contact fields do not create leads`, async t => {
    const request = setup(t, mode);
    for (const changes of [{ company: '' }, { contact: '' }, { email: 'invalid' }, { city: 'Unknown' }, { status: 'Unknown' }, { company: 'x'.repeat(101) }, { notes: 'x'.repeat(2001) }]) {
      await assert.rejects(request('leads', { ...baseLead, ...changes }));
    }
    assert.equal((await request('state')).leads.length, 8);
  });

  test(`${mode}: lead stages update and accepted customers remain Won`, async t => {
    const request = setup(t, mode);
    for (const status of ['Contacted', 'Quoted', 'Won', 'Lost', 'New']) {
      await request('leads/lead-6', { status }, 'PATCH');
      assert.equal((await request('state')).leads.find(l => l.id === 'lead-6').status, status);
    }
    await assert.rejects(request('leads/lead-1', { status: 'Lost' }, 'PATCH'));
    await assert.rejects(request('leads/lead-6', { status: 'Unknown' }, 'PATCH'));
    await assert.rejects(request('leads/missing', { status: 'New' }, 'PATCH'));
  });

  test(`${mode}: quote totals handle cents, zero prices, monthly-only and setup-only items`, async t => {
    const request = setup(t, mode);
    const mixed = await request('quotes', { leadId: 'lead-4', items: [{ ...baseItem, quantity: 3, unitCents: 1999 }, { ...baseItem, unitCents: 0 }, { ...baseItem, quantity: 2, unitCents: 2500, billing: 'monthly' }] });
    assert.equal(mixed.setupCents, 5997);
    assert.equal(mixed.monthlyCents, 5000);
    const monthly = await request('quotes', { leadId: 'lead-4', items: [{ ...baseItem, billing: 'monthly' }] });
    assert.equal(monthly.setupCents, 0);
    assert.equal(monthly.monthlyCents, 15000);
    const once = await request('quotes', { leadId: 'lead-4', items: [baseItem] });
    assert.equal(once.setupCents, 15000);
    assert.equal(once.monthlyCents, 0);
  });

  test(`${mode}: quote item limits and numerical boundaries are enforced without partial saves`, async t => {
    const request = setup(t, mode);
    const accepted = await request('quotes', { leadId: 'lead-4', items: Array.from({ length: 30 }, () => ({ ...baseItem, quantity: 1000, unitCents: 10000000 })) });
    assert.equal(accepted.setupCents, 300000000000);
    const count = (await request('state')).quotes.length;
    for (const items of [[], Array(31).fill(baseItem), [null], [{ ...baseItem, label: '' }], [{ ...baseItem, quantity: 0 }], [{ ...baseItem, quantity: 1001 }], [{ ...baseItem, quantity: 1.5 }], [{ ...baseItem, unitCents: -1 }], [{ ...baseItem, unitCents: 1.5 }], [{ ...baseItem, unitCents: 10000001 }], [{ ...baseItem, billing: 'weekly' }]]) {
      await assert.rejects(request('quotes', { leadId: 'lead-4', items }));
    }
    await assert.rejects(request('quotes', { leadId: 'missing', items: [baseItem] }));
    assert.equal((await request('state')).quotes.length, count);
  });

  test(`${mode}: quote creation and acceptance update lead stages consistently`, async t => {
    const request = setup(t, mode);
    const draft = await request('quotes', { leadId: 'lead-6', items: [baseItem], notes: ' Demo scope ' });
    assert.equal(draft.notes, 'Demo scope');
    assert.equal((await request('state')).leads.find(l => l.id === 'lead-6').status, 'Quoted');
    await request(`quotes/${draft.id}/accept`, {});
    await request(`quotes/${draft.id}/accept`, {});
    await request('quotes', { leadId: 'lead-6', items: [baseItem] });
    assert.equal((await request('state')).leads.find(l => l.id === 'lead-6').status, 'Won');
    assert.equal((await request('state')).quotes.filter(q => q.id === draft.id).length, 1);
    await assert.rejects(request('quotes/missing/accept', {}));
  });

  test(`${mode}: all service types and technicians can be scheduled for won customers`, async t => {
    const request = setup(t, mode);
    for (const kind of ['Installation', 'Maintenance', 'Replacement']) {
      for (const technician of ['Alex Morgan', 'Jamie Chen', 'Sam Rivera']) {
        const visit = await request('visits', { ...baseVisit, kind, technician, instructions: ' Loading entrance ' });
        assert.equal(visit.kind, kind);
        assert.equal(visit.technician, technician);
        assert.equal(visit.instructions, 'Loading entrance');
        assert.equal(visit.status, 'Scheduled');
      }
    }
  });

  test(`${mode}: invalid schedules and unwon customers are rejected`, async t => {
    const request = setup(t, mode);
    for (const changes of [{ leadId: 'lead-6' }, { leadId: 'missing' }, { date: '2026-02-30' }, { date: '2026-13-01' }, { time: '24:00' }, { time: '9:00' }, { technician: 'Unknown' }, { kind: 'Unknown' }, { instructions: 'x'.repeat(2001) }]) {
      await assert.rejects(request('visits', { ...baseVisit, ...changes }));
    }
    assert.equal((await request('state')).visits.length, 5);
  });

  test(`${mode}: completion saves trimmed notes, optional replacement and a timestamp exactly once`, async t => {
    const request = setup(t, mode);
    for (const replacement of [false, true]) {
      const visit = await request('visits', baseVisit);
      const result = await request(`visits/${visit.id}/complete`, { notes: ' Watered and inspected plants. ', replacement });
      assert.equal(result.notes, 'Watered and inspected plants.');
      assert.equal(result.replacement, replacement);
      assert.equal(result.status, 'Completed');
      assert.ok(Number.isFinite(Date.parse(result.completedAt)));
      await assert.rejects(request(`visits/${visit.id}/complete`, { notes: 'Second completion', replacement }));
    }
  });

  test(`${mode}: invalid completion notes and flags preserve the scheduled visit`, async t => {
    const request = setup(t, mode);
    for (const body of [{ notes: '', replacement: false }, { notes: ' ', replacement: true }, { notes: 'x'.repeat(2001), replacement: false }, { notes: 'Checked', replacement: 'true' }, { notes: 'Checked' }]) {
      await assert.rejects(request('visits/visit-1/complete', body));
    }
    assert.equal((await request('state')).visits.find(v => v.id === 'visit-1').status, 'Scheduled');
    await assert.rejects(request('visits/missing/complete', { notes: 'Checked', replacement: false }));
  });

  test(`${mode}: reset restores all sample record types after changes`, async t => {
    const request = setup(t, mode);
    await request('leads', baseLead);
    await request('quotes', { leadId: 'lead-4', items: [baseItem] });
    await request('visits/visit-1/complete', { notes: 'QA completion', replacement: true });
    const restored = await request('demo/reset', {});
    assert.equal(restored.leads.length, 8);
    assert.equal(restored.quotes.length, 5);
    assert.equal(restored.visits.length, 5);
    assert.equal(restored.visits.find(v => v.id === 'visit-1').status, 'Scheduled');
  });
}
