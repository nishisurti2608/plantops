# Benji’s Team Dashboard · PlantOps

A working portfolio demo for office plant sales and field operations. Follow a customer from a new lead through a quote, acceptance, a scheduled visit, and saved technician notes.

The interface uses the user-supplied Benji’s logo and a custom team-workspace design, with operational wording across the dashboard, sales, scheduling, and service screens. A small sample-data label identifies the demonstration environment. Branding does not add authentication or change repository visibility.

This is an independent project inspired by the responsibilities in a Benji’s job posting. It is not affiliated with Benji’s. Every customer, address, email, and price is fictional.

Source repository: [nishisurti2608/plantops](https://github.com/nishisurti2608/plantops). The repository is public.

Live client demo: [benjis.netlify.app](https://benjis.netlify.app). Developed by [Nishi Surti](https://www.linkedin.com/in/nishisurti/).

Client materials: [Functionality guide](docs/CLIENT_FUNCTIONALITY_GUIDE.md) and [functional verification report](docs/TEST_REPORT.md).

## Deploy the client demo on Netlify

The repository includes a static demo build that works without API keys, a running Node server, or a hosted database. Its full lead-to-visit workflow runs in the visitor’s browser. Changes persist in that browser’s storage and are **not shared between visitors or devices**. Use fictional information for demonstrations.

1. In Netlify, choose **Add new project → Import an existing project** and connect GitHub if needed.
2. Select **nishisurti2608/plantops**, using the **main** branch.
3. The included `netlify.toml` supplies these settings:

   | Setting | Value |
   | --- | --- |
   | Base directory | Leave blank / repository root |
   | Build command | `npm run build` |
   | Publish directory | `dist` |
   | Node.js | `22.16.0` (configured automatically) |
   | Environment variables | None required |

4. Deploy the project. Share the resulting Netlify URL with your reviewer or client.

Netlify’s [file-based configuration guide](https://docs.netlify.com/build/configure-builds/file-based-configuration/) explains how it reads the build and publish settings.

To build the same demo locally, run `npm run build`. Serve `dist` using a static HTTP server, or upload the contents of `dist` to a static host. Opening `index.html` directly with a `file://` URL does not support the module/data loading used here. The build always generates fresh fictional records from an in-memory fixture, so local SQLite customer records are never included.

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
| Persistence | Local app: SQLite survives reloads and server restarts. Netlify demo: changes stay in each visitor’s browser |

Accepting a quote automatically changes the customer’s stage to **Won**. A customer with an accepted quote cannot be moved to a conflicting sales stage. Draft totals are recalculated by the server; prices use integer cents.

Quotes are saved as drafts and then accepted; editing existing saved quotes is outside this first version. Browser print is available from the quote detail dialog, with a dedicated print layout. Choose **Save as PDF** in your browser’s print dialog if supported.

## Try the complete workflow

1. Choose **Sales pipeline → New lead**. Add a fictional company, contact, email, and city.
2. Open that company, choose **Create quote**, and customize the line items. Setup and monthly totals update independently.
3. Save the draft. Open **Quotes**, find the company, and choose **View quote → Mark accepted**.
4. Open the accepted quote and choose **Schedule a visit**, or use **Visit schedule → Schedule visit**. Select your customer and today’s date.
5. Open **Technician view**, find the visit, and choose **Complete visit**. Add care notes and optionally flag a replacement.
6. Reload the page. Confirm that the notes and completed status remain saved.

The sidebar’s **Reset demo data** action, or **Reset demo** in the footer, restores eight leads, five quotes, and five visits. Seed dates are relative to the day you initialize or reset the workspace. Reset removes your demo changes, so finish recording your walkthrough first. On the hosted static demo it affects only your browser.

## Verify it

```sh
npm test
npm run check
```

The tests cover separated quote totals, invalid input, Toronto/Vancouver calendar boundaries, the complete HTTP workflow, repeated acceptance, duplicate completion, database persistence, sample reset, and static file restrictions. Tests use isolated databases; they do not alter your demo records.

All **41 automated tests** and syntax checks pass on Node.js 22.16.0. Tests cover the SQLite and browser-demo workflows, input boundaries, quote arithmetic, service types, stage transitions, repeat-completion protection, persistence, reset, visitor isolation, build contents, logo delivery, and developer credit.

The live Netlify app also received **41 browser checks**: 40 passed directly and the console review passed with the environment note in the [test report](docs/TEST_REPORT.md). The complete lead-to-service workflow, search, filters, form validation, responsive layouts, and reset were exercised. Chrome print preview and an exported one-page quote PDF were verified. Desktop and phone viewport checks used 1365 and 390 pixels. A mobile table-label overflow was corrected and all five live pages were retested.

The actual `dist` build was also served without the Node API and verified in a browser: create lead → save quote → accept → schedule → complete visit with a replacement flag → reload and confirm saved notes. No browser warnings or errors were captured during that check.

## How it is organized

```text
server.js                 HTTP routes, JSON handling, static files
lib/domain.js             Business rules, validation, money, local dates
lib/store.js              SQLite schema, transactions, records, sample data
public/index.html         App shell and accessible dialog
public/app.js             Views, forms, API calls, application interactions
public/demo-store.js      Isolated browser storage for the static hosted demo
public/styles.css         Responsive layout and print styles
scripts/build.js          Static Netlify build with fresh fictional records
netlify.toml              Netlify build command, publish directory, Node version
test/                     Domain and integration tests
docs/                     Demo script, agent notes, scope, learning guide
.github/                  Pull request template and test workflow
```

The interface uses modern browser JavaScript modules and CSS. The local backend uses Node’s HTTP server and SQLite, with no third-party dependencies. The Netlify build uses a browser-storage adapter that reuses the same domain validators. This makes the first version easy to inspect and run. The same domain rules could support a React frontend later.

The database is created at `data/plantops.sqlite`. It is ignored by Git. `DATABASE_PATH` can override its location. SQLite uses foreign keys, parameterized values, and transactions for changes that span quotes and leads.

## Portfolio materials

- [Three-minute demo script](docs/DEMO_SCRIPT.md)
- [Agent work and review notes](docs/AGENT_NOTES.md)
- [Implementation scope and acceptance criteria](docs/IMPLEMENTATION_PLAN.md)
- [Learning guide and your first follow-up change](docs/LEARNING_GUIDE.md)
- [Pull request template](.github/PULL_REQUEST_TEMPLATE.md)

The initial code was generated by Codex. Review it, understand it, and make a small change yourself with an agent before presenting your experience. The notes distinguish completed agent work from review and portfolio work you still need to do. The source is maintained on GitHub and the browser demo is deployed at the live link above.

## Boundaries of this version

There are two runtime modes. `npm start` runs a **single-user local app** bound to `127.0.0.1` with SQLite. `npm run build` produces an **isolated static browser demo** for Netlify. Neither mode provides authenticated technician accounts. The browser demo publishes no database/API and stores no shared customer information on a server.

A production app with shared customer records would need authentication, server-side authorization, restriction/removal of the reset endpoint, and a durable hosted database. The static demo is intended for portfolio walkthroughs, not live business operations.

This version supports manually scheduled visits. It does not calculate route travel, detect booking conflicts, generate recurring appointments, track invoice payments, calculate taxes, send emails, or store photographs. Accepted monthly charges are proposal amounts, not recognized or collected revenue. Times are entered and displayed as local calendar times in the customer’s city; cross-city instant ordering and daylight-saving transition handling are future work.

For a portfolio review, use the live Netlify browser demo, run the SQLite version locally, or share a recorded walkthrough. Use the client functionality guide and test report to distinguish verified features from production work that remains.
