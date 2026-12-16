import test from 'node:test';
import assert from 'node:assert/strict';
import { leadInput, quoteInput, visitInput, localDate, shiftDate } from '../lib/domain.js';

test('separates setup and monthly prices using integer cents', () => {
  const result = quoteInput({ items: [
    { label: 'Plants', quantity: 3, unitCents: 1999, billing: 'once' },
    { label: 'Install', quantity: 1, unitCents: 10000, billing: 'once' },
    { label: 'Care', quantity: 2, unitCents: 2500, billing: 'monthly' },
  ] });
  assert.equal(result.setupCents, 15997);
  assert.equal(result.monthlyCents, 5000);
});

test('rejects empty quotes, malformed items, fractional quantities, and invalid prices', () => {
  const item = { label: 'Plant', quantity: 1, unitCents: 100, billing: 'once' };
  for (const items of [[], [null], [false], [{ ...item, quantity: 1.5 }], [{ ...item, quantity: 0 }], [{ ...item, unitCents: -1 }], [{ ...item, unitCents: 1.5 }], [{ ...item, unitCents: Infinity }], [{ ...item, billing: 'weekly' }], Array(31).fill(item)]) {
    assert.throws(() => quoteInput({ items }), { name: 'Error' });
  }
});

test('validates contact details and trims input', () => {
  const input = { company: ' Studio ', contact: ' Alex ', email: 'alex@example.com', city: 'Toronto' };
  assert.equal(leadInput(input).company, 'Studio');
  assert.throws(() => leadInput({ ...input, email: 'invalid' }));
  assert.throws(() => leadInput({ ...input, city: 'Ottawa' }));
  assert.throws(() => leadInput({ ...input, company: ' ' }));
});

test('rejects impossible dates and invalid arrival times', () => {
  const input = { date: '2026-12-16', time: '09:00', technician: 'Alex Morgan', kind: 'Maintenance' };
  assert.equal(visitInput(input).date, '2026-12-16');
  assert.throws(() => visitInput({ ...input, date: '2026-02-30' }));
  assert.throws(() => visitInput({ ...input, date: '2026-13-01' }));
  assert.throws(() => visitInput({ ...input, time: '25:00' }));
  assert.throws(() => visitInput({ ...input, technician: 'Unknown' }));
});

test('uses the customer city when Toronto and Vancouver have different calendar dates', () => {
  const now = new Date('2026-12-17T06:00:00Z');
  assert.equal(localDate('Toronto', now), '2026-12-17');
  assert.equal(localDate('Vancouver', now), '2026-12-16');
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
});
