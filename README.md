# PlantOps

A working portfolio demo for office plant sales and field operations. Follow a customer from a new lead through a quote, acceptance, a scheduled visit, and saved technician notes.

This is an independent project inspired by the responsibilities in a Benji’s job posting. It is not affiliated with Benji’s. Every customer, address, email, and price is fictional.

Source repository: [nishisurti2608/plantops](https://github.com/nishisurti2608/plantops). The repository is private; access is required to view or clone it.

## Run it

Requires Node.js 22.16 or later. No package installation, API keys, accounts, or paid services are required.

From the `plantops` folder:

```sh
npm start
```

Open **http://127.0.0.1:3000** in your browser. Keep the terminal running. Press Control+C to stop.

For development with automatic server restarts:

```sh
npm run dev
```

Refresh the browser after editing frontend files. If port 3000 is already in use, run `PORT=3001 npm start` on macOS/Linux and open port 3001 instead.

Node 22 may print an experimental SQLite notice; the project uses Node’s built-in SQLite module.

## What works

| Area | Features |
| --- | --- |
| Overview | Database-backed counts, accepted monthly maintenance charges, today’s visits, and a pipeline chart |
| Sales | Create leads, view contact details and notes, change stages, search companies, filter by city or stage |
| Quotes | Add/remove priced line items, calculate setup and monthly charges separately, save drafts, accept quotes, open a printable proposal |
| Scheduling | Schedule visits for won customers; choose city-associated local arrival time, technician, visit type, and instructions |
| Field work | Phone-friendly visit cards, date and team filters, saved care notes, visit completion, and replacement flags |
| Persistence | SQLite storage survives page reloads and server restarts |

Accepting a quote automatically changes the customer’s stage to **Won**. A customer with an accepted quote cannot be moved to a conflicting sales stage. Draft totals are recalculated by the server; prices use integer cents.

Quotes are saved as drafts and then accepted; editing existing saved quotes is outside this first version. Browser print is available from the quote detail dialog, with a dedicated print layout. Choose **Save as PDF** in your browser’s print dialog if supported.

## Try the complete workflow

1. Choose **Sales pipeline → New lead**. Add a fictional company, contact, email, and city.
2. Open that company, choose **Create quote**, and customize the line items. Setup and monthly totals update independently.
3. Save the draft. Open **Quotes**, find the company, and choose **View quote → Mark accepted**.
4. Open the accepted quote and choose **Schedule a visit**, or use **Visit schedule → Schedule visit**. Select your customer and today’s date.
5. Open **Technician view**, find the visit, and choose **Complete visit**. Add care notes and optionally flag a replacement.
6. Reload the page. Confirm that the notes and completed status remain saved.

The desktop sidebar’s **Reset demo data** action restores eight leads, five quotes, and five visits. Seed dates are relative to the day you initialize or reset the database. It removes changes you have made in the demo, so finish recording your walkthrough first.

## Verify it

```sh
npm test
npm run check
```

The tests cover separated quote totals, invalid input, Toronto/Vancouver calendar boundaries, the complete HTTP workflow, repeated acceptance, duplicate completion, database persistence, sample reset, and static file restrictions. Tests use isolated databases; they do not alter your demo records.

The initial build passed all **10 tests** and syntax checks on Node.js 22.16.0. Browser verification covered lead creation, quote totals, acceptance, scheduling, mobile completion, saved notes after reload, city filtering, company search, and sample reset. Layouts were checked at 1365 × 1000 and 390 × 844. The print dialog/PDF output has not been manually verified.

## How it is organized

```text
server.js                 HTTP routes, JSON handling, static files
lib/domain.js             Business rules, validation, money, local dates
lib/store.js              SQLite schema, transactions, records, sample data
public/index.html         App shell and accessible dialog
public/app.js             Views, forms, API calls, application interactions
public/styles.css         Responsive layout and print styles
test/                     Domain and integration tests
docs/                     Demo script, agent notes, scope, learning guide
.github/                  Pull request template and test workflow
```

The interface uses modern browser JavaScript modules and CSS. The backend uses Node’s HTTP server and SQLite, with no third-party dependencies. This makes the first version easy to inspect and run. The same domain rules could support a React frontend later.

The database is created at `data/plantops.sqlite`. It is ignored by Git. `DATABASE_PATH` can override its location. SQLite uses foreign keys, parameterized values, and transactions for changes that span quotes and leads.

## Portfolio materials

- [Three-minute demo script](docs/DEMO_SCRIPT.md)
- [Agent work and review notes](docs/AGENT_NOTES.md)
- [Implementation scope and acceptance criteria](docs/IMPLEMENTATION_PLAN.md)
- [Learning guide and your first follow-up change](docs/LEARNING_GUIDE.md)
- [Pull request template](.github/PULL_REQUEST_TEMPLATE.md)

The initial code was generated by Codex. Review it, understand it, and make a small change yourself with an agent before presenting your experience. The notes distinguish completed agent work from review and portfolio work you still need to do. The source is maintained on GitHub; no pull requests or public app deployment have been created.

## Boundaries of this version

This is a **single-user local demo**. It binds to `127.0.0.1` by default. The technician screen is a different view of the same workspace, not an authenticated role. Public hosting needs authentication, server-side authorization, removal/restriction of the reset endpoint, and a durable database strategy first.

This version supports manually scheduled visits. It does not calculate route travel, detect booking conflicts, generate recurring appointments, track invoice payments, calculate taxes, send emails, or store photographs. Accepted monthly charges are proposal amounts, not recognized or collected revenue. Times are entered and displayed as local calendar times in the customer’s city; cross-city instant ordering and daylight-saving transition handling are future work.

For a portfolio review, run locally or share a recorded walkthrough until public-demo access controls are added.
