import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { CITIES, TECHNICIANS, STATUSES, ValidationError, leadInput, quoteInput, visitInput, choice, text, localDate, shiftDate } from './domain.js';

export function createStore(filename) {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY, company TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL,
      city TEXT NOT NULL, address TEXT NOT NULL, status TEXT NOT NULL, notes TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY, leadId TEXT NOT NULL REFERENCES leads(id), items TEXT NOT NULL,
      setupCents INTEGER NOT NULL, monthlyCents INTEGER NOT NULL, notes TEXT NOT NULL,
      status TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY, leadId TEXT NOT NULL REFERENCES leads(id), date TEXT NOT NULL,
      time TEXT NOT NULL, technician TEXT NOT NULL, kind TEXT NOT NULL, instructions TEXT NOT NULL,
      status TEXT NOT NULL, notes TEXT NOT NULL, replacement INTEGER NOT NULL, completedAt TEXT, createdAt TEXT NOT NULL
    );
  `);

  const one = (table, id) => {
    const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
    if (!row) throw new ValidationError('Record not found.', 404);
    return row;
  };
  const insert = (table, row) => {
    const keys = Object.keys(row);
    db.prepare(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...Object.values(row));
    return row;
  };
  const transaction = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  };
  const meta = () => ({ id: randomUUID(), createdAt: new Date().toISOString() });

  const store = {
    close: () => db.close(),
    state() {
      return {
        leads: db.prepare('SELECT * FROM leads ORDER BY createdAt DESC, company').all(),
        quotes: db.prepare('SELECT * FROM quotes ORDER BY createdAt DESC, id').all().map(q => ({ ...q, items: JSON.parse(q.items) })),
        visits: db.prepare('SELECT * FROM visits ORDER BY date, time, id').all().map(v => ({ ...v, replacement: Boolean(v.replacement) })),
        cities: CITIES, technicians: TECHNICIANS, statuses: STATUSES,
        today: Object.fromEntries(CITIES.map(city => [city, localDate(city)])),
      };
    },
    addLead(input) {
      return insert('leads', { ...meta(), ...leadInput(input) });
    },
    updateLead(id, input) {
      const lead = one('leads', id);
      const status = choice(input.status, STATUSES, 'lead status');
      // Accepted quotes establish a customer. Avoid a contradictory sales state.
      if (status !== 'Won' && db.prepare("SELECT id FROM quotes WHERE leadId = ? AND status = 'Accepted'").get(id)) {
        throw new ValidationError('This customer has an accepted quote and must remain Won.');
      }
      db.prepare('UPDATE leads SET status = ? WHERE id = ?').run(status, id);
      return { ...lead, status };
    },
    addQuote(input) {
      const lead = one('leads', text(input.leadId, 'Customer', 100));
      const quote = { ...meta(), leadId: lead.id, ...quoteInput(input), status: 'Draft' };
      transaction(() => {
        insert('quotes', { ...quote, items: JSON.stringify(quote.items) });
        if (lead.status !== 'Won') db.prepare("UPDATE leads SET status = 'Quoted' WHERE id = ?").run(lead.id);
      });
      return quote;
    },
    acceptQuote(id) {
      const quote = one('quotes', id);
      transaction(() => {
        db.prepare("UPDATE quotes SET status = 'Accepted' WHERE id = ?").run(id);
        db.prepare("UPDATE leads SET status = 'Won' WHERE id = ?").run(quote.leadId);
      });
      return { ...quote, status: 'Accepted', items: JSON.parse(quote.items) };
    },
    addVisit(input) {
      const lead = one('leads', text(input.leadId, 'Customer', 100));
      if (lead.status !== 'Won') throw new ValidationError('Mark this customer Won or accept their quote before scheduling a visit.');
      const visit = { ...meta(), leadId: lead.id, ...visitInput(input), status: 'Scheduled', notes: '', replacement: 0, completedAt: null };
      insert('visits', visit);
      return { ...visit, replacement: false };
    },
    completeVisit(id, input) {
      const visit = one('visits', id);
      if (visit.status === 'Completed') throw new ValidationError('This visit is already completed.', 409);
      const notes = text(input.notes, 'Care notes', 2000);
      if (typeof input.replacement !== 'boolean') throw new ValidationError('Replacement flag must be true or false.');
      const completedAt = new Date().toISOString();
      db.prepare("UPDATE visits SET status = 'Completed', notes = ?, replacement = ?, completedAt = ? WHERE id = ?").run(notes, Number(input.replacement), completedAt, id);
      return { ...visit, status: 'Completed', notes, replacement: input.replacement, completedAt };
    },
    reset() {
      transaction(() => {
        db.exec('DELETE FROM visits; DELETE FROM quotes; DELETE FROM leads;');
        seed();
      });
    },
  };

  function seed() {
    const leads = [
      ['Northline Studio', 'Maya Ellis', 'Toronto', 'Won', '120 Example Street · Floor 4', 'Watering access through reception.'],
      ['Harbour Collective', 'Oliver Park', 'Toronto', 'Won', '85 Sample Avenue · Suite 200', 'Bright south-facing lounge.'],
      ['Cedar House', 'Isla Bennett', 'Vancouver', 'Won', '42 Demo Street · Floor 2', 'Ask reception for the service key.'],
      ['Forma Design', 'Noah Williams', 'Toronto', 'Quoted', '18 Example Lane', 'Interested in a lobby refresh.'],
      ['Pacific Desk', 'Ava Chen', 'Vancouver', 'Contacted', '67 Sample Road', 'Consultation requested for next month.'],
      ['Atlas & Co.', 'Leo Wilson', 'Toronto', 'New', '24 Demo Avenue', 'Looking for low-maintenance greenery.'],
      ['Waveform Labs', 'Emma Patel', 'Vancouver', 'New', '96 Example Drive', 'New office with 35 workstations.'],
      ['Kinfolk Works', 'Liam Reed', 'Toronto', 'Quoted', '13 Sample Street', 'Planters should match warm neutral interiors.'],
    ];
    const now = new Date().toISOString();
    for (const [i, [company, contact, city, status, address, notes]] of leads.entries()) {
      insert('leads', { id: `lead-${i + 1}`, company, contact, city, status, address, notes, email: `hello@${company.toLowerCase().replace(/[^a-z]/g, '')}.example`, createdAt: now });
    }
    const packages = [[1, 12, 18500, 22000, 'Accepted'], [2, 8, 14500, 18000, 'Accepted'], [3, 10, 16500, 20000, 'Accepted'], [4, 16, 17500, 28000, 'Draft'], [8, 6, 13500, 14000, 'Draft']];
    for (const [i, [lead, quantity, price, maintenance, status]] of packages.entries()) {
      const data = quoteInput({ items: [
        { label: 'Office plants & ceramic planters', quantity, unitCents: price, billing: 'once' },
        { label: 'Delivery & installation', quantity: 1, unitCents: 35000, billing: 'once' },
        { label: 'Ongoing plant maintenance', quantity: 1, unitCents: maintenance, billing: 'monthly' },
      ], notes: 'Illustrative portfolio pricing. Amounts in CAD, before tax.' });
      insert('quotes', { id: `quote-${i + 1}`, leadId: `lead-${lead}`, ...data, items: JSON.stringify(data.items), status, createdAt: now });
    }
    const visits = [
      [1, '09:00', 'Alex Morgan', 'Maintenance', 0, 'Scheduled'],
      [2, '11:00', 'Jamie Chen', 'Installation', 0, 'Scheduled'],
      [3, '10:00', 'Sam Rivera', 'Maintenance', 0, 'Scheduled'],
      [1, '14:00', 'Jamie Chen', 'Replacement', 1, 'Scheduled'],
      [2, '08:30', 'Alex Morgan', 'Maintenance', -1, 'Completed'],
    ];
    for (const [i, [lead, time, technician, kind, offset, status]] of visits.entries()) {
      const city = leads[lead - 1][2];
      insert('visits', { id: `visit-${i + 1}`, leadId: `lead-${lead}`, date: shiftDate(localDate(city), offset), time, technician, kind,
        instructions: kind === 'Installation' ? 'Bring ceramic planters and the approved layout.' : 'Check soil moisture, prune, and inspect for pests.',
        status, notes: status === 'Completed' ? 'Watered and pruned all plants. No issues found.' : '', replacement: 0,
        completedAt: status === 'Completed' ? now : null, createdAt: now });
    }
  }

  if (!db.prepare('SELECT id FROM leads LIMIT 1').get()) store.reset();
  return store;
}
