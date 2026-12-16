export const STATUSES = ['New', 'Contacted', 'Quoted', 'Won', 'Lost'];
export const CITIES = ['Toronto', 'Vancouver'];
export const TECHNICIANS = ['Alex Morgan', 'Jamie Chen', 'Sam Rivera'];

export class ValidationError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function text(value, name, max = 200, required = true) {
  if (typeof value !== 'string') throw new ValidationError(`${name} must be text.`);
  const result = value.trim();
  if ((required && !result) || result.length > max) throw new ValidationError(`${name} must contain ${required ? '1' : '0'}–${max} characters.`);
  return result;
}

export function choice(value, allowed, name) {
  if (!allowed.includes(value)) throw new ValidationError(`Choose a valid ${name}.`);
  return value;
}

export function leadInput(input) {
  const email = text(input.email, 'Email', 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Enter a valid email address.');
  return {
    company: text(input.company, 'Company', 100),
    contact: text(input.contact, 'Contact', 100),
    email,
    city: choice(input.city, CITIES, 'city'),
    address: text(input.address ?? '', 'Address', 200, false),
    status: choice(input.status ?? 'New', STATUSES, 'lead status'),
    notes: text(input.notes ?? '', 'Notes', 2000, false),
  };
}

// Money is calculated in integer cents. Recurring charges never enter the setup total.
export function quoteInput(input) {
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 30) throw new ValidationError('Add between 1 and 30 quote items.');
  let setupCents = 0;
  let monthlyCents = 0;
  const items = input.items.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new ValidationError('Each quote item must contain a description, quantity, price, and billing frequency.');
    const label = text(item.label, 'Item description', 150);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 1000) throw new ValidationError('Quantities must be whole numbers from 1 to 1,000.');
    if (!Number.isInteger(item.unitCents) || item.unitCents < 0 || item.unitCents > 10000000) throw new ValidationError('Unit prices must be between $0 and $100,000, in whole cents.');
    const billing = choice(item.billing, ['once', 'monthly'], 'billing frequency');
    const total = item.quantity * item.unitCents;
    if (billing === 'once') setupCents += total;
    else monthlyCents += total;
    return { label, quantity: item.quantity, unitCents: item.unitCents, billing };
  });
  return { items, setupCents, monthlyCents, notes: text(input.notes ?? '', 'Quote notes', 2000, false) };
}

export function visitInput(input) {
  const date = text(input.date, 'Visit date', 10);
  const parsed = new Date(`${date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) throw new ValidationError('Choose a valid visit date.');
  const time = text(input.time, 'Visit time', 5);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new ValidationError('Choose a valid visit time.');
  return {
    date, time,
    technician: choice(input.technician, TECHNICIANS, 'technician'),
    kind: choice(input.kind, ['Installation', 'Maintenance', 'Replacement'], 'visit type'),
    instructions: text(input.instructions ?? '', 'Instructions', 2000, false),
  };
}

export function localDate(city = 'Toronto', date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: city === 'Vancouver' ? 'America/Vancouver' : 'America/Toronto',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = name => parts.find(p => p.type === name).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function shiftDate(date, days) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
