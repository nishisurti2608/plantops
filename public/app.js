const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  pipeline: '<path d="M4 4h16l-6 8v7l-4 2v-9Z"/>',
  quote: '<path d="M6 3h9l4 4v14H6Z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2"/>',
  leaf: '<path d="M20 3C9 2 3 7 5 15s17 7 15-12ZM4 21 15 10"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pin: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5"/>',
  money: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  print: '<path d="M6 8V3h12v5M6 17H3V9h18v8h-3M6 14h12v7H6Z"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.leaf}</svg>`;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = cents => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const initials = value => value.split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
const dateLabel = value => new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
const shortDate = value => new Intl.DateTimeFormat('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
const timeLabel = time => { const [h, m] = time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };
const statusClass = status => status.toLowerCase().replace(/[^a-z]/g, '');
const badge = status => `<span class="badge ${statusClass(status)}"><i></i>${escape(status)}</span>`;
const routes = [{ id: 'overview', label: 'Dashboard', icon: 'grid' }, { id: 'pipeline', label: 'Sales pipeline', icon: 'pipeline' }, { id: 'quotes', label: 'Quotes', icon: 'quote' }, { id: 'schedule', label: 'Visit schedule', icon: 'calendar' }, { id: 'field', label: 'Technician view', icon: 'leaf' }];
const ui = { route: 'overview', city: 'All cities', search: '', visitFilter: 'upcoming', technician: 'All technicians', fieldDate: '', quoteStatus: 'All quotes', pipelineStatus: 'All stages' };
let state;
let toastTimer;
let submitting = false;
const main = document.querySelector('#main');
const modal = document.querySelector('#modal');
const isBrowserDemo = document.documentElement.dataset.storage === 'browser';
let demoApi;

async function initializeDemo() {
  const [{ createDemoApi }, response] = await Promise.all([import('./demo-store.js'), fetch('/demo-seed.json')]);
  if (!response.ok) throw new Error('The demo sample data could not load. Refresh the page to try again.');
  return createDemoApi({ seed: await response.json(), storage: localStorage });
}

async function api(path, body, method = 'POST') {
  if (isBrowserDemo) {
    demoApi ??= initializeDemo();
    return (await demoApi)(path, body, method);
  }
  const response = await fetch(`/api/${path}`, body === undefined ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
const customer = id => state.leads.find(l => l.id === id);
const visibleLeads = () => state.leads.filter(l => (ui.city === 'All cities' || l.city === ui.city) && (!ui.search || `${l.company} ${l.contact} ${l.email}`.toLowerCase().includes(ui.search.toLowerCase())));
const visibleIds = () => new Set(visibleLeads().map(l => l.id));
const visibleQuotes = () => { const ids = visibleIds(); return state.quotes.filter(q => ids.has(q.leadId)); };
const visibleVisits = () => { const ids = visibleIds(); return state.visits.filter(v => ids.has(v.leadId)); };
const todayFor = lead => state.today[lead.city];
const isToday = visit => visit.date === todayFor(customer(visit.leadId));
const isUpcoming = visit => visit.date >= todayFor(customer(visit.leadId));
const button = (label, action, extra = '', kind = 'primary') => `<button class="button ${kind}" data-action="${action}" ${extra}>${label}</button>`;
const empty = (title, detail, action = '') => `<div class="empty-state">${icon('leaf')}<strong>${title}</strong><p>${detail}</p>${action}</div>`;
const citySelect = () => `<label class="filter-control">${icon('pin')}<select id="city-filter" aria-label="Filter by city">${['All cities', ...state.cities].map(city => `<option ${city === ui.city ? 'selected' : ''}>${city}</option>`).join('')}</select></label>`;

function heading(eyebrow, title, subtitle, cta, action) {
  return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${citySelect()}${button(`${icon('plus')}${cta}`, action)}</div></div>`;
}

function render() {
  const raw = location.hash.slice(1) || 'overview';
  ui.route = routes.some(r => r.id === raw) ? raw : 'overview';
  const route = routes.find(r => r.id === ui.route);
  document.title = `${route.label} · Benji’s Workspace`;
  document.querySelector('#breadcrumb-current').textContent = route.label;
  document.querySelector('#navigation').innerHTML = routes.map(r => `<a href="#${r.id}" class="nav-link ${r.id === ui.route ? 'active' : ''}" ${r.id === ui.route ? 'aria-current="page"' : ''}>${icon(r.icon)}<span>${r.label}</span>${r.id === 'pipeline' ? `<span class="nav-count">${state.leads.filter(l => !['Won', 'Lost'].includes(l.status)).length}</span>` : ''}</a>`).join('');
  const views = { overview, pipeline, quotes, schedule, field };
  main.innerHTML = views[ui.route]();
}

function overview() {
  const leads = visibleLeads();
  const quotes = visibleQuotes();
  const visits = visibleVisits();
  const todayVisits = visits.filter(isToday);
  const openLeads = leads.filter(l => !['Won', 'Lost'].includes(l.status)).length;
  const monthly = quotes.filter(q => q.status === 'Accepted').reduce((sum, q) => sum + q.monthlyCents, 0);
  const awaiting = quotes.filter(q => q.status === 'Draft');
  const stageCounts = state.statuses.map(status => leads.filter(l => l.status === status).length);
  const chartMax = Math.max(...stageCounts, 1);
  return `${heading('BENJI’S · TORONTO & VANCOUVER', 'Operations dashboard', 'Manage sales, service visits, and plant care across both cities.', 'New lead', 'new-lead')}
    <section class="welcome-banner"><div><span class="banner-label"><i></i> TODAY’S SERVICE OVERVIEW</span><h2>Your team’s day,<br>all in one place.</h2><p>${todayVisits.filter(v => v.status === 'Scheduled').length} scheduled visits today. Review assignments and service notes.</p><a href="#schedule" class="text-link">View the visit schedule ${icon('arrow')}</a></div>${plantIllustration()}<span class="banner-date">${icon('calendar')}${shortDate(state.today[ui.city === 'Vancouver' ? 'Vancouver' : 'Toronto'])}</span></section>
    <div class="metric-grid">${metric('Active leads', openLeads, 'people', 'Open opportunities in the pipeline', 'sage')}${metric('Monthly maintenance', money(monthly), 'money', 'Accepted recurring charges · CAD', 'sand')}${metric('Visits today', todayVisits.length, 'calendar', `${todayVisits.filter(v => v.status === 'Completed').length} completed across your selected cities`, 'lilac')}${metric('Awaiting acceptance', awaiting.length, 'quote', `${money(awaiting.reduce((s, q) => s + q.setupCents, 0))} in setup quotes · CAD`, 'peach')}</div>
    <div class="dashboard-columns"><section class="panel"><div class="panel-header"><div><h2>Today’s visits <span class="count-pill">${todayVisits.length}</span></h2><p>Scheduled service visits and assigned team members.</p></div><a class="small-link" href="#schedule">View schedule ${icon('arrow')}</a></div><div class="visit-list">${todayVisits.length ? todayVisits.map(v => compactVisit(v)).join('') : empty('A quiet day ahead', 'No visits scheduled for today.', button('Schedule a visit', 'new-visit', '', 'secondary'))}</div><div class="panel-foot">${icon('clock')} Visit times are local to each customer’s city.</div></section>
    <section class="panel pipeline-panel"><div class="panel-header"><div><h2>Sales pipeline</h2><p>Current leads by sales stage.</p></div>${icon('pipeline')}</div><div class="pipeline-chart">${state.statuses.map((status, i) => `<div class="chart-column"><span>${stageCounts[i]}</span><svg viewBox="0 0 40 100" preserveAspectRatio="none" aria-label="${status}: ${stageCounts[i]} leads"><rect class="chart-bg" x="0" y="0" width="40" height="100" rx="5"/><rect class="chart-bar stage-${i}" x="0" y="${100 - (stageCounts[i] / chartMax * 85 || 2)}" width="40" height="${stageCounts[i] / chartMax * 85 || 2}" rx="5"/></svg><small>${status}</small></div>`).join('')}</div><a href="#pipeline" class="panel-bottom-link">View sales pipeline ${icon('arrow')}</a></section></div>
    <section class="panel"><div class="panel-header"><div><h2>Open opportunities</h2><p>Active leads and quotes requiring follow-up.</p></div><a class="small-link" href="#pipeline">All leads ${icon('arrow')}</a></div>${leadTable(leads.filter(l => !['Won', 'Lost'].includes(l.status)).slice(0, 4))}</section>`;
}

function metric(label, value, glyph, note, color) {
  return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-icon ${color}">${icon(glyph)}</span></div><strong>${value}</strong><small>${note}</small></article>`;
}

function compactVisit(v) {
  const lead = customer(v.leadId);
  return `<div class="compact-visit"><div class="visit-time">${timeLabel(v.time).replace(' ', '<small>') + '</small>'}</div><span class="company-avatar ${lead.city === 'Toronto' ? 'sage' : 'sand'}">${initials(lead.company)}</span><div class="visit-company"><strong>${escape(lead.company)}</strong><small>${escape(v.kind)} <span>·</span> ${escape(lead.city)}</small></div><div class="visit-person"><span class="mini-avatar">${initials(v.technician)}</span><span>${escape(v.technician.split(' ')[0])}</span></div>${v.status === 'Completed' ? badge('Completed') : `<button class="icon-button" aria-label="Open visit for ${escape(lead.company)}" data-action="visit-detail" data-id="${v.id}">${icon('arrow')}</button>`}</div>`;
}

function pipeline() {
  const leads = visibleLeads();
  const filtered = leads.filter(l => ui.pipelineStatus === 'All stages' || l.status === ui.pipelineStatus);
  return `${heading('BENJI’S · SALES', 'Sales pipeline', 'Track enquiries, follow-ups, quotes, and won accounts.', 'New lead', 'new-lead')}
    <div class="stage-summary">${state.statuses.map(status => `<button data-action="stage" data-stage="${status}" class="stage-card ${ui.pipelineStatus === status ? 'selected' : ''}">${badge(status)}<strong>${leads.filter(l => l.status === status).length}</strong></button>`).join('')}</div>
    <section class="panel"><div class="panel-header"><div><h2>${ui.pipelineStatus === 'All stages' ? 'All opportunities' : `${ui.pipelineStatus} opportunities`} <span class="count-pill">${filtered.length}</span></h2><p>Customer details, context, and the next step.</p></div>${ui.pipelineStatus !== 'All stages' ? button('Show all stages', 'all-stages', '', 'secondary small') : '<span class="table-hint">Select a company to see its details</span>'}</div>${leadTable(filtered)}</section>`;
}

function leadTable(leads) {
  if (!leads.length) return empty('Nothing here just yet', 'Add a lead or adjust your search and city filter.', button('Add a lead', 'new-lead', '', 'secondary'));
  return `<div class="table-scroll"><table><thead><tr><th>Company / contact</th><th>Location</th><th>Status</th><th>Latest setup quote</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${leads.map(l => {
    const quote = state.quotes.find(q => q.leadId === l.id);
    return `<tr><td><button class="company-cell" data-action="lead-detail" data-id="${l.id}"><span class="company-avatar ${l.city === 'Toronto' ? 'sage' : 'sand'}">${initials(l.company)}</span><span><strong>${escape(l.company)}</strong><small>${escape(l.contact)}</small></span></button></td><td><span class="location-cell">${icon('pin')}${l.city}</span></td><td>${badge(l.status)}</td><td class="money-cell">${quote ? money(quote.setupCents) : '<span class="muted">—</span>'}</td><td><button class="icon-button" aria-label="View ${escape(l.company)}" data-action="lead-detail" data-id="${l.id}">${icon('arrow')}</button></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

function quotes() {
  const all = visibleQuotes();
  const filtered = all.filter(q => ui.quoteStatus === 'All quotes' || q.status === ui.quoteStatus);
  return `${heading('BENJI’S · SALES', 'Quotes', 'Prepare plant installations and ongoing maintenance proposals.', 'Create quote', 'new-quote')}
    <div class="section-toolbar"><div class="segmented">${['All quotes', 'Draft', 'Accepted'].map(status => `<button class="${ui.quoteStatus === status ? 'active' : ''}" data-action="quote-filter" data-filter="${status}">${status} <span>${all.filter(q => status === 'All quotes' || q.status === status).length}</span></button>`).join('')}</div><span class="table-hint">All amounts in CAD, before tax</span></div>
    <div class="quote-grid">${filtered.length ? filtered.map(q => {
      const lead = customer(q.leadId);
      return `<article class="panel quote-card"><div class="quote-card-top"><span class="quote-symbol">${icon('quote')}</span>${badge(q.status)}</div><span class="eyebrow">${escape(lead.city)} · ${q.items.length} LINE ITEMS</span><h2>${escape(lead.company)}</h2><p>Prepared for ${escape(lead.contact)}</p><div class="quote-amount"><strong>${money(q.setupCents)}</strong><span>one-time setup</span></div><div class="quote-recurring">${icon('leaf')} ${money(q.monthlyCents)} <span>/ month for maintenance</span></div><div class="quote-card-footer"><span>${dateLabel(q.createdAt.slice(0, 10))}</span>${button(`View quote ${icon('arrow')}`, 'quote-detail', `data-id="${q.id}"`, 'secondary small')}</div></article>`;
    }).join('') : empty('Your next project starts here', 'Create a quote, or adjust your filters.', button('Create quote', 'new-quote', '', 'secondary'))}</div>`;
}

function schedule() {
  const visits = visibleVisits().filter(v => ui.visitFilter === 'all' || (ui.visitFilter === 'today' ? isToday(v) : ui.visitFilter === 'completed' ? v.status === 'Completed' : isUpcoming(v) && v.status === 'Scheduled'));
  const dates = [...new Set(visits.map(v => v.date))];
  return `${heading('BENJI’S · FIELD OPERATIONS', 'Visit schedule', 'Plan service visits and coordinate your Toronto and Vancouver teams.', 'Schedule visit', 'new-visit')}
    <div class="section-toolbar"><div class="segmented">${[['upcoming', 'Upcoming'], ['today', 'Today'], ['completed', 'Completed'], ['all', 'All visits']].map(([key, label]) => `<button class="${ui.visitFilter === key ? 'active' : ''}" data-action="visit-filter" data-filter="${key}">${label}</button>`).join('')}</div><span class="table-hint">${icon('clock')} Times are local to the customer’s city</span></div>
    ${dates.length ? dates.map(date => `<section class="schedule-day"><div class="day-heading"><h2>${shortDate(date)}</h2><span>${visits.filter(v => v.date === date).length} visits</span></div><div class="schedule-grid">${visits.filter(v => v.date === date).map(v => visitCard(v)).join('')}</div></section>`).join('') : `<section class="panel">${empty('A little breathing room', 'No visits match this view. Try another filter or schedule a visit.', button('Schedule a visit', 'new-visit', '', 'secondary'))}</section>`}`;
}

function visitCard(v, technicianMode = false) {
  const lead = customer(v.leadId);
  return `<article class="panel visit-card ${v.status === 'Completed' ? 'is-completed' : ''}"><div class="visit-card-top"><span class="visit-time-label">${icon('clock')}${timeLabel(v.time)} <small>${lead.city === 'Toronto' ? 'Toronto' : 'Vancouver'} time</small></span>${badge(v.status)}</div><div class="visit-card-company"><span class="company-avatar ${lead.city === 'Toronto' ? 'sage' : 'sand'}">${initials(lead.company)}</span><div><h3>${escape(lead.company)}</h3><span>${escape(v.kind)}</span></div></div><p class="visit-address">${icon('pin')}${escape(lead.address || lead.city)}</p><div class="visit-instructions">${escape(v.status === 'Completed' ? v.notes : v.instructions || 'No special instructions for this visit.')}</div>${v.replacement ? '<div class="replacement-flag">Replacement requested</div>' : ''}<div class="visit-card-footer"><span class="person-line"><span class="mini-avatar">${initials(v.technician)}</span>${escape(v.technician)}</span>${button(v.status === 'Completed' ? 'View notes' : technicianMode ? `Complete visit ${icon('check')}` : `Open visit ${icon('arrow')}`, 'visit-detail', `data-id="${v.id}"`, v.status === 'Completed' ? 'secondary small' : 'primary small')}</div></article>`;
}

function field() {
  const visits = visibleVisits().filter(v => v.date === (ui.fieldDate || todayFor(customer(v.leadId))) && (ui.technician === 'All technicians' || v.technician === ui.technician));
  const completed = visits.filter(v => v.status === 'Completed').length;
  return `${heading('BENJI’S · FIELD OPERATIONS', 'Technician workspace', 'Review assigned visits, record service notes, and flag replacements.', 'Schedule visit', 'new-visit')}
    <div class="field-toolbar"><label>Team member<select id="technician-filter">${['All technicians', ...state.technicians].map(t => `<option ${ui.technician === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Visit date<input id="field-date" type="date" value="${escape(ui.fieldDate)}" aria-label="Visit date, blank means today in each city"></label>${ui.fieldDate ? button('Back to today', 'field-today', '', 'secondary small') : '<span class="table-hint">Showing today in each customer’s city</span>'}</div>
    <section class="field-progress"><span class="metric-icon sage">${icon('leaf')}</span><div><h2>${completed === visits.length && visits.length ? 'All assigned visits completed.' : 'Daily service progress'}</h2><p>${completed} of ${visits.length} visits completed${ui.fieldDate ? '' : ' today'}.</p></div><progress value="${completed}" max="${visits.length || 1}" aria-label="Completed visits"></progress></section>
    <div class="field-grid">${visits.length ? visits.map(v => visitCard(v, true)).join('') : empty('You’re all caught up', 'No visits match this team member, date, and city. Adjust your filters or check the visit schedule.')}</div>`;
}

function plantIllustration() {
  return `<svg class="plant-art" viewBox="0 0 460 240" fill="none" aria-hidden="true"><ellipse cx="278" cy="226" rx="137" ry="10" fill="#d9dfc9"/><path d="M277 173c-1-54 5-90 9-128M271 142c-28-23-40-51-42-80M281 115c33-14 49-31 59-59" stroke="#56705a" stroke-width="3"/><path d="M286 78c-30-15-26-51-15-66 27 15 36 43 15 66Z" fill="#587858"/><path d="M285 99c-1-42 30-66 57-61-2 35-23 59-57 61Z" fill="#8ea77d"/><path d="M265 123c-38-2-64-26-66-56 37-5 62 18 66 56Z" fill="#789469"/><path d="M275 151c2-37 31-60 65-55-5 33-30 55-65 55Z" fill="#4f704f"/><path d="M275 162c-30 1-54-11-65-37 30-12 55 3 65 37Z" fill="#9aaf87"/><path d="M236 166h80l-9 53a9 9 0 0 1-9 8h-44a9 9 0 0 1-9-8Z" fill="#c0a789"/><path d="M236 166h80v12h-80Z" fill="#a99076"/><path d="M366 190c-1-30 4-51 6-72M367 168c-21-12-30-28-30-43M372 154c17-6 29-16 34-29" stroke="#5f7953" stroke-width="2"/><path d="M372 145c-14-15-16-39-5-53 19 16 24 38 5 53Z" fill="#79945e"/><path d="M371 164c2-26 24-44 46-40-6 26-23 39-46 40Z" fill="#9bb47c"/><path d="M365 181c-26-2-43-22-42-42 24-3 43 16 42 42Z" fill="#5d7d58"/><path d="M343 183h49l-6 37a7 7 0 0 1-7 6h-23a7 7 0 0 1-7-6Z" fill="#e3d6ba"/><path d="M158 194v-47M158 179c-17-4-26-16-23-31 18-1 26 12 23 31ZM158 167c1-20 14-29 28-27 1 18-12 30-28 27Z" fill="#90a27d" stroke="#7f9772" stroke-width="2"/><path d="M140 191h36l-4 29a6 6 0 0 1-6 5h-16a6 6 0 0 1-6-5Z" fill="#d2b69a"/><path d="m125 69 3-8 3 8 8 3-8 3-3 8-3-8-8-3ZM373 40l2-6 2 6 6 2-6 2-2 6-2-6-6-2Z" fill="#b2bf9a"/></svg>`;
}

function openModal(title, subtitle, content, wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<div class="modal-heading"><div><div class="eyebrow">BENJI’S · TEAM WORKSPACE</div><h2 id="modal-title">${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div><button class="icon-button" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div><div class="form-error" role="alert" hidden></div>${content}`;
  modal.showModal();
}
function closeModal() { modal.close(); }
function formFooter(label, cancel = 'Cancel') { return `<div class="modal-footer">${button(cancel, 'close-modal', 'type="button"', 'secondary')}<button class="button primary" type="submit">${label}${icon('arrow')}</button></div>`; }
function leadOptions(selected = '', wonOnly = false) { return state.leads.filter(l => !wonOnly || l.status === 'Won').map(l => `<option value="${l.id}" ${l.id === selected ? 'selected' : ''}>${escape(l.company)} · ${l.city}</option>`).join(''); }
function leadForm() {
  openModal('Add a new lead', 'Record the company, contact details, and sales context.', `<form id="lead-form"><div class="form-body"><label>Company name<input name="company" required maxlength="100" placeholder="e.g. Northline Studio" autocomplete="organization"></label><div class="form-grid"><label>Contact name<input name="contact" required maxlength="100" placeholder="Full name" autocomplete="name"></label><label>Email address<input name="email" type="email" required maxlength="200" placeholder="hello@company.example" autocomplete="email"></label></div><div class="form-grid"><label>City<select name="city">${state.cities.map(c => `<option ${c === ui.city ? 'selected' : ''}>${c}</option>`).join('')}</select></label><label>Stage<select name="status">${state.statuses.map(s => `<option>${s}</option>`).join('')}</select></label></div><label>Office address <span class="optional">optional</span><input name="address" maxlength="200" placeholder="Street, suite, or floor" autocomplete="street-address"></label><label>Notes <span class="optional">optional</span><textarea name="notes" maxlength="2000" rows="3" placeholder="Service requirements, office details, or follow-up notes"></textarea></label></div>${formFooter('Add lead')}</form>`);
}

function leadDetail(id) {
  const lead = customer(id);
  const quotes = state.quotes.filter(q => q.leadId === id);
  const visits = state.visits.filter(v => v.leadId === id);
  openModal(escape(lead.company), `${escape(lead.city)} · ${escape(lead.contact)}`, `<div class="detail-body"><div class="detail-contact"><span>${icon('people')}${escape(lead.email)}</span><span>${icon('pin')}${escape(lead.address || lead.city)}</span></div><form id="stage-form" data-id="${id}"><label>Pipeline stage<div class="inline-form"><select name="status">${state.statuses.map(s => `<option ${s === lead.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="button secondary" type="submit">Update stage</button></div></label></form>${lead.notes ? `<div class="note-block"><strong>Customer notes</strong><p>${escape(lead.notes)}</p></div>` : ''}<div class="detail-section-title"><h3>Quotes <span class="count-pill">${quotes.length}</span></h3>${button(`${icon('plus')} Create quote`, 'new-quote', `data-id="${id}"`, 'secondary small')}</div>${quotes.length ? quotes.map(q => `<button class="detail-row" data-action="quote-detail" data-id="${q.id}"><span>${money(q.setupCents)} setup <small>+ ${money(q.monthlyCents)}/month</small></span>${badge(q.status)}${icon('arrow')}</button>`).join('') : '<p class="muted">No quotes yet. Put together their first plan.</p>'}<div class="detail-section-title"><h3>Service visits <span class="count-pill">${visits.length}</span></h3>${lead.status === 'Won' ? button(`${icon('plus')} Schedule`, 'new-visit', `data-id="${id}"`, 'secondary small') : ''}</div>${visits.length ? visits.map(v => `<button class="detail-row" data-action="visit-detail" data-id="${v.id}"><span>${shortDate(v.date)} · ${escape(v.kind)}</span>${badge(v.status)}${icon('arrow')}</button>`).join('') : '<p class="muted">Visits become available when the lead is won.</p>'}</div><div class="modal-footer">${button('Close', 'close-modal', '', 'secondary')}</div>`);
}

function quoteLine(item = { label: '', quantity: 1, unitCents: 0, billing: 'once' }) {
  return `<div class="quote-line"><label class="line-description"><span>Description</span><input name="label" maxlength="150" required value="${escape(item.label)}" placeholder="Plant, planter, or service"></label><label><span>Qty</span><input name="quantity" type="number" min="1" max="1000" step="1" required value="${item.quantity}"></label><label><span>Unit price (CAD)</span><input name="price" type="number" min="0" max="100000" step="0.01" required value="${(item.unitCents / 100).toFixed(2)}"></label><label><span>Billing</span><select name="billing"><option value="once" ${item.billing === 'once' ? 'selected' : ''}>One-time</option><option value="monthly" ${item.billing === 'monthly' ? 'selected' : ''}>Monthly</option></select></label><button class="icon-button remove-line" type="button" data-action="remove-line" aria-label="Remove quote item">${icon('close')}</button></div>`;
}
function quoteForm(leadId = '') {
  if (!state.leads.length) { notify('Add a lead before creating a quote.'); return; }
  openModal('Create a quote', 'Separate the initial setup from ongoing care. All amounts are CAD, before tax.', `<form id="quote-form"><div class="form-body"><label>Customer<select name="leadId" required>${leadOptions(leadId)}</select></label><div class="form-section-heading"><h3>Quote items</h3><span class="table-hint">Up to 30 line items</span></div><div id="quote-lines">${quoteLine({ label: 'Office plants & planters', quantity: 6, unitCents: 15000, billing: 'once' })}${quoteLine({ label: 'Delivery & installation', quantity: 1, unitCents: 25000, billing: 'once' })}${quoteLine({ label: 'Plant maintenance', quantity: 1, unitCents: 12000, billing: 'monthly' })}</div>${button(`${icon('plus')} Add item`, 'add-line', 'type="button"', 'secondary small')}<div id="quote-totals" class="quote-totals" aria-live="polite"></div><label>Quote notes <span class="optional">optional</span><textarea name="notes" rows="2" maxlength="2000" placeholder="Scope, assumptions, or service details"></textarea></label></div>${formFooter('Save draft quote')}</form>`, true);
  updateTotals();
}
function readItems() {
  return [...modal.querySelectorAll('.quote-line')].map(row => ({ label: row.querySelector('[name=label]').value, quantity: Number(row.querySelector('[name=quantity]').value), unitCents: Math.round(Number(row.querySelector('[name=price]').value) * 100), billing: row.querySelector('[name=billing]').value }));
}
function updateTotals() {
  const target = modal.querySelector('#quote-totals');
  if (!target) return;
  const items = readItems();
  const sum = type => items.filter(i => i.billing === type).reduce((s, i) => s + (Number.isFinite(i.quantity * i.unitCents) ? i.quantity * i.unitCents : 0), 0);
  target.innerHTML = `<div><span>One-time setup</span><strong>${money(sum('once'))}</strong></div><div><span>Monthly maintenance</span><strong>${money(sum('monthly'))}<small> / month</small></strong></div><small>CAD · Before tax · Recurring fees are separate from setup.</small>`;
}
function quoteDocument(q) {
  const lead = customer(q.leadId);
  return `<div class="quote-document"><div class="document-brand"><img src="/benjis-logo.avif" alt="Benji’s" width="256" height="96"></div><div class="document-title"><div><div class="eyebrow">OFFICE PLANT SERVICE PROPOSAL</div><h3>Plant service quote</h3></div>${badge(q.status)}</div><div class="document-meta"><div><small>PREPARED FOR</small><strong>${escape(lead.company)}</strong><span>${escape(lead.contact)}</span><span>${escape(lead.email)}</span><span>${escape(lead.city)}</span></div><div><small>QUOTE DETAILS</small><span>${dateLabel(q.createdAt.slice(0, 10))}</span><span>Reference ${escape(q.id.slice(0, 8).toUpperCase())}</span><span>Currency: CAD · Before tax</span></div></div><div class="table-scroll"><table class="document-table"><thead><tr><th>Description</th><th>Qty</th><th>Unit</th><th>Billing</th><th>Total</th></tr></thead><tbody>${q.items.map(i => `<tr><td>${escape(i.label)}</td><td>${i.quantity}</td><td>${money(i.unitCents)}</td><td>${i.billing === 'once' ? 'One-time' : 'Monthly'}</td><td>${money(i.unitCents * i.quantity)}</td></tr>`).join('')}</tbody></table></div><div class="quote-totals"><div><span>One-time setup</span><strong>${money(q.setupCents)}</strong></div><div><span>Monthly maintenance</span><strong>${money(q.monthlyCents)}<small> / month</small></strong></div><small>Amounts in CAD, before tax. Sample pricing for demonstration.</small></div>${q.notes ? `<div class="note-block"><strong>Notes & scope</strong><p>${escape(q.notes)}</p></div>` : ''}<p class="document-disclaimer">Demonstration document · Sample data · Not a commercial offer.</p><p><a class="developer-credit" href="https://www.linkedin.com/in/nishisurti/" target="_blank" rel="noopener noreferrer">Developed by Nishi Surti</a></p></div>`;
}
function quoteDetail(id) {
  const q = state.quotes.find(q => q.id === id);
  openModal('Quote details', escape(customer(q.leadId).company), `${quoteDocument(q)}<div class="modal-footer spread">${button(`${icon('print')} Print / PDF`, 'print-quote', `data-id="${id}"`, 'secondary')}${q.status === 'Accepted' ? button(`${icon('calendar')} Schedule a visit`, 'new-visit', `data-id="${q.leadId}"`) : button(`${icon('check')} Mark accepted`, 'accept-quote', `data-id="${id}"`)}</div>`, true);
}

function visitForm(leadId = '') {
  const won = state.leads.filter(l => l.status === 'Won');
  if (!won.length) { notify('Accept a quote or mark a lead Won before scheduling.'); return; }
  const lead = won.find(l => l.id === leadId) || won[0];
  openModal('Schedule a service visit', 'Schedule an installation, maintenance, or replacement visit.', `<form id="visit-form"><div class="form-body"><label>Customer<select name="leadId" required>${leadOptions(lead.id, true)}</select></label><div class="form-grid"><label>Visit type<select name="kind"><option>Maintenance</option><option>Installation</option><option>Replacement</option></select></label><label>Team member<select name="technician">${state.technicians.map(t => `<option>${t}</option>`).join('')}</select></label></div><div class="form-grid"><label>Visit date<input name="date" type="date" required value="${todayFor(lead)}"></label><label>Local arrival time<input name="time" type="time" required value="09:00"></label></div><p class="form-hint" id="visit-timezone">${icon('clock')} Times are recorded in ${lead.city} local time.</p><label>Service instructions <span class="optional">optional</span><textarea name="instructions" rows="3" maxlength="2000" placeholder="Access instructions, plants to check, or equipment to bring"></textarea></label></div>${formFooter('Schedule visit')}</form>`);
}
function visitDetail(id) {
  const visit = state.visits.find(v => v.id === id);
  const lead = customer(visit.leadId);
  const done = visit.status === 'Completed';
  openModal(escape(lead.company), `${escape(visit.kind)} · ${shortDate(visit.date)} · ${timeLabel(visit.time)} (${lead.city} time)`, `<div class="detail-body"><div class="detail-contact"><span>${icon('pin')}${escape(lead.address || lead.city)}</span><span>${icon('people')}${escape(visit.technician)} · ${escape(lead.contact)}</span></div>${visit.instructions ? `<div class="note-block"><strong>Service instructions</strong><p>${escape(visit.instructions)}</p></div>` : ''}${done ? `<div class="completed-banner">${icon('check')} Visit completed and saved</div><div class="note-block"><strong>Care notes</strong><p>${escape(visit.notes)}</p></div>${visit.replacement ? '<div class="replacement-flag">Plant replacement requested — follow-up needed.</div>' : ''}` : ''}</div>${done ? `<div class="modal-footer">${button('Close', 'close-modal', '', 'secondary')}</div>` : `<form id="complete-form" data-id="${id}"><div class="form-body compact"><label>Care notes<textarea name="notes" required maxlength="2000" rows="4" placeholder="What did you water, prune, or inspect? Record any issues."></textarea></label><label class="checkbox-label"><input name="replacement" type="checkbox"><span><strong>A plant needs replacing</strong><small>Flag this visit so the office team can follow up.</small></span></label></div>${formFooter('Complete visit')}</form>`}`);
}

function notify(message) {
  clearTimeout(toastTimer);
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 4500);
}
function modalError(error) {
  const box = modal.querySelector('.form-error');
  box.hidden = false;
  box.textContent = error.message;
  box.scrollIntoView({ block: 'nearest' });
}
async function mutate(path, body, message, method = 'POST') {
  if (submitting) return;
  submitting = true;
  const controls = [...modal.querySelectorAll('button')];
  controls.forEach(b => b.disabled = true);
  try {
    await api(path, body, method);
    state = await api('state');
    closeModal();
    render();
    notify(message);
  } catch (error) {
    if (modal.open) modalError(error);
    else notify(error.message);
  } finally {
    submitting = false;
    controls.forEach(b => b.disabled = false);
  }
}

document.addEventListener('click', async event => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action, id, filter, stage } = target.dataset;
  if (!state && !['reset', 'confirm-reset', 'close-modal'].includes(action)) return;
  if (action === 'close-modal') return closeModal();
  if (action === 'new-lead') { if (modal.open) closeModal(); return leadForm(); }
  if (action === 'new-quote') { if (modal.open) closeModal(); return quoteForm(id); }
  if (action === 'new-visit') { if (modal.open) closeModal(); return visitForm(id); }
  if (['lead-detail', 'quote-detail', 'visit-detail'].includes(action)) {
    if (modal.open) closeModal();
    return ({ 'lead-detail': leadDetail, 'quote-detail': quoteDetail, 'visit-detail': visitDetail })[action](id);
  }
  if (action === 'stage') { ui.pipelineStatus = stage; render(); }
  if (action === 'all-stages') { ui.pipelineStatus = 'All stages'; render(); }
  if (action === 'quote-filter') { ui.quoteStatus = filter; render(); }
  if (action === 'visit-filter') { ui.visitFilter = filter; render(); }
  if (action === 'field-today') { ui.fieldDate = ''; render(); }
  if (action === 'add-line') {
    if (modal.querySelectorAll('.quote-line').length >= 30) return notify('A quote can have up to 30 items.');
    modal.querySelector('#quote-lines').insertAdjacentHTML('beforeend', quoteLine());
    updateTotals();
  }
  if (action === 'remove-line') {
    if (modal.querySelectorAll('.quote-line').length === 1) return notify('Keep at least one quote item.');
    target.closest('.quote-line').remove(); updateTotals();
  }
  if (action === 'accept-quote') await mutate(`quotes/${id}/accept`, {}, 'Quote accepted. The customer is now Won — ready to schedule.');
  if (action === 'print-quote') {
    document.querySelector('#print-area').innerHTML = quoteDocument(state.quotes.find(q => q.id === id));
    window.print();
  }
  if (action === 'reset') openModal('A fresh start?', isBrowserDemo ? 'This restores the fictional sample records in this browser.' : 'This replaces all local demo records with the original fictional sample data.', `<div class="detail-body"><p>Your added leads, quotes, and service notes will be removed from ${isBrowserDemo ? 'this browser’s demo workspace' : 'this demo database'}.</p></div><div class="modal-footer">${button('Keep my work', 'close-modal', '', 'secondary')}${button('Reset sample data', 'confirm-reset')}</div>`);
  if (action === 'confirm-reset') await mutate('demo/reset', {}, 'Sample data restored. Ready for a fresh walkthrough.');
});

document.addEventListener('submit', async event => {
  if (!event.target.closest('#modal')) return;
  event.preventDefault();
  const form = event.target;
  const body = Object.fromEntries(new FormData(form));
  if (form.id === 'lead-form') await mutate('leads', body, 'Lead added to the sales pipeline.');
  if (form.id === 'stage-form') await mutate(`leads/${form.dataset.id}`, body, 'Pipeline stage updated.', 'PATCH');
  if (form.id === 'quote-form') await mutate('quotes', { ...body, items: readItems() }, 'Quote saved. Open it to review, print, or mark accepted.');
  if (form.id === 'visit-form') await mutate('visits', body, 'Service visit scheduled and assigned.');
  if (form.id === 'complete-form') await mutate(`visits/${form.dataset.id}/complete`, { notes: body.notes, replacement: body.replacement === 'on' }, 'Visit completed. Service notes saved.');
});

document.addEventListener('change', event => {
  if (!state) return;
  if (event.target.id === 'city-filter') { ui.city = event.target.value; render(); }
  if (event.target.id === 'technician-filter') { ui.technician = event.target.value; render(); }
  if (event.target.id === 'field-date') { ui.fieldDate = event.target.value; render(); }
  if (event.target.closest('#quote-lines')) updateTotals();
  if (event.target.matches('#visit-form [name=leadId]')) {
    const lead = customer(event.target.value);
    modal.querySelector('#visit-timezone').innerHTML = `${icon('clock')} Times are recorded in ${lead.city} local time.`;
  }
});
document.addEventListener('input', event => {
  if (event.target.closest('#quote-lines')) updateTotals();
  if (event.target.id === 'global-search' && state) {
    ui.search = event.target.value.trim();
    if (ui.search && ui.route === 'overview') { location.hash = 'pipeline'; ui.pipelineStatus = 'All stages'; }
    render();
  }
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !modal.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault(); document.querySelector('#global-search').focus();
  }
});
modal.addEventListener('click', event => {
  if (event.target === modal) {
    const rect = modal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal();
  }
});
window.addEventListener('hashchange', () => { if (state) render(); });
window.addEventListener('afterprint', () => { document.querySelector('#print-area').innerHTML = ''; });

try { state = await api('state'); render(); }
catch (error) { main.innerHTML = `<div class="empty-state"><h1>Your workspace couldn’t load.</h1><p>${escape(error.message)}</p><p>${isBrowserDemo ? 'Allow site storage and refresh. If saved data is damaged, use Reset demo below to restore the sample workspace.' : 'Check that the dashboard server is running, then refresh this page.'}</p></div>`; }
