import { CITIES, STATUSES, TECHNICIANS, ValidationError, choice, leadInput, quoteInput, visitInput, text, localDate, shiftDate } from '../lib/domain.js';

const STORAGE_KEY = 'plantops.browser-demo.v1';

// This adapter is used only by the static portfolio build. Each browser has its own
// fictional workspace; the Node/SQLite app continues to use its server API.
export function createDemoApi({ seed, storage, clock = () => new Date(), id = () => crypto.randomUUID() }) {
  const today = () => Object.fromEntries(CITIES.map(city => [city, localDate(city, clock())]));
  const freshState = () => {
    const result = structuredClone(seed);
    const current = today();
    for (const visit of result.visits) {
      const city = result.leads.find(lead => lead.id === visit.leadId).city;
      const offset = Math.round((Date.parse(`${visit.date}T12:00:00Z`) - Date.parse(`${seed.today[city]}T12:00:00Z`)) / 86400000);
      visit.date = shiftDate(current[city], offset);
    }
    return { ...result, today: current, cities: CITIES, technicians: TECHNICIANS, statuses: STATUSES };
  };
  const metadata = () => ({ id: id(), createdAt: clock().toISOString() });
  const read = () => {
    const saved = storage.getItem(STORAGE_KEY);
    if (!saved) return freshState();
    try {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.leads) || !Array.isArray(parsed.quotes) || !Array.isArray(parsed.visits)) throw new Error('Invalid demo data.');
      return { ...parsed, today: today(), cities: CITIES, technicians: TECHNICIANS, statuses: STATUSES };
    } catch {
      throw new Error('Saved demo data could not be read. Use Reset demo to restore the sample workspace.');
    }
  };
  const save = value => {
    try { storage.setItem(STORAGE_KEY, JSON.stringify(value)); }
    catch { throw new Error('Your browser could not save this change. Allow site storage or free up space, then try again.'); }
  };
  const find = (records, recordId) => {
    const record = records.find(row => row.id === recordId);
    if (!record) throw new ValidationError('Record not found.', 404);
    return record;
  };

  return async function request(path, body, method = 'POST') {
    if (path === 'demo/reset' && body !== undefined && method === 'POST') {
      const initial = freshState();
      save(initial);
      return structuredClone(initial);
    }
    const current = read();
    if (path === 'state' && body === undefined) {
      // Persist the initial date-adjusted fixture so a reload does not move visits.
      if (!storage.getItem(STORAGE_KEY)) save(current);
      return structuredClone(current);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ValidationError('Send a JSON object.');
    let result;
    let match;
    if (path === 'leads' && method === 'POST') {
      result = { ...metadata(), ...leadInput(body) };
      current.leads.unshift(result);
    } else if ((match = path.match(/^leads\/([^/]+)$/)) && method === 'PATCH') {
      const lead = find(current.leads, match[1]);
      const status = choice(body.status, STATUSES, 'lead status');
      if (status !== 'Won' && current.quotes.some(q => q.leadId === lead.id && q.status === 'Accepted')) throw new ValidationError('This customer has an accepted quote and must remain Won.');
      lead.status = status;
      result = lead;
    } else if (path === 'quotes' && method === 'POST') {
      const lead = find(current.leads, text(body.leadId, 'Customer', 100));
      result = { ...metadata(), leadId: lead.id, ...quoteInput(body), status: 'Draft' };
      current.quotes.unshift(result);
      if (lead.status !== 'Won') lead.status = 'Quoted';
    } else if ((match = path.match(/^quotes\/([^/]+)\/accept$/)) && method === 'POST') {
      const quote = find(current.quotes, match[1]);
      find(current.leads, quote.leadId).status = 'Won';
      quote.status = 'Accepted';
      result = quote;
    } else if (path === 'visits' && method === 'POST') {
      const lead = find(current.leads, text(body.leadId, 'Customer', 100));
      if (lead.status !== 'Won') throw new ValidationError('Mark this customer Won or accept their quote before scheduling a visit.');
      result = { ...metadata(), leadId: lead.id, ...visitInput(body), status: 'Scheduled', notes: '', replacement: false, completedAt: null };
      current.visits.push(result);
    } else if ((match = path.match(/^visits\/([^/]+)\/complete$/)) && method === 'POST') {
      const visit = find(current.visits, match[1]);
      if (visit.status === 'Completed') throw new ValidationError('This visit is already completed.', 409);
      const notes = text(body.notes, 'Care notes', 2000);
      if (typeof body.replacement !== 'boolean') throw new ValidationError('Replacement flag must be true or false.');
      Object.assign(visit, { notes, replacement: body.replacement, status: 'Completed', completedAt: clock().toISOString() });
      result = visit;
    } else throw new ValidationError('Route not found.', 404);
    current.visits.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    save(current);
    return structuredClone(result);
  };
}
