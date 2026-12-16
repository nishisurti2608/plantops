# Team Dashboard Functionality Guide

Client demonstration and review

Developed by Nishi Surti

LinkedIn profile  |  16 December 2026

Live demonstration  https://benjis.netlify.app

This guide explains the working sales and field-service features in the Benji’s dashboard concept, how to try them, and what was verified. The demonstration connects a new lead to an itemized quote, a won customer, an assigned visit, and saved care notes.

The scope reflects Benji’s public design, installation, maintenance, and replacement services across Toronto and Vancouver. All customer records and prices in the demo are fictional. The interface is a custom demonstration, with no claim of integration into Benji’s existing systems.

### Functionality at a glance

| Area | What the reviewer can do |
| --- | --- |
| Dashboard | Review active leads, accepted monthly charges, today’s visits, and pending quotes. Filter by city. |
| Sales pipeline | Create leads, review contacts and notes, update stages, and combine search with city and stage filters. |
| Quotes | Build itemized proposals, separate setup and monthly charges, save drafts, accept, and print. |
| Visit schedule | Assign service visits and view upcoming, today’s, completed, or all visits. |
| Technician workspace | Filter visits, save care notes, flag replacements, and review completed work. |

The end-to-end flow is: lead, quote, accepted customer, scheduled visit, and completed service record.

## Sales and quotation workflow

### Record an enquiry

Select New lead in the sales pipeline or dashboard. Company, contact name, email, and city are required. Address and notes are optional. Supported stages are New, Contacted, Quoted, Won, and Lost. Open a company to review its details, quotes, and service history.

Search matches company, contact, and email. The city filter limits the visible workspace to Toronto or Vancouver. Stage cards filter the pipeline; Show all stages clears that selection. Press / outside a form to focus search, and Escape to close a dialog.

### Prepare a proposal

Choose Create quote from the customer details or Quotes page. Add 1 to 30 line items with a description, whole-number quantity, unit price, and one-time or monthly billing. Prices and quantities are validated. Setup and monthly amounts recalculate independently using integer cents.

| Sample item | Qty | Unit CAD | Billing | Line CAD |
| --- | --- | --- | --- | --- |
| Reception plants and planters | 8 | 199.99 | One-time | 1,599.92 |
| Delivery and installation | 1 | 250.00 | One-time | 250.00 |
| Ongoing plant care | 1 | 120.00 | Monthly | 120.00 |

One-time setup: CAD 1,849.92. Monthly maintenance: CAD 120.00. These are demonstration prices before tax, not Benji’s published rates.

### Save and accept

Saving creates a Draft quote and moves an unwon lead to Quoted. Mark accepted records the quote as Accepted and changes the customer to Won. An accepted customer cannot be moved back to a conflicting stage. The acceptance action is a manual status update; it does not email the customer or collect an electronic signature.

### Review and print

View quote displays the customer, date, reference, line items, separate totals, notes, logo, and developer credit. Print / PDF opens the browser’s print interface. In Chrome, choose Save as PDF to download a copy. Draft and Accepted filters help locate proposals. Saved quotes are read-only in this version.

## Scheduling and field service

### Assign a service visit

Scheduling requires a Won customer. Accepting a quote sets this stage automatically; a lead may also be marked Won manually. Choose Schedule visit, then select the customer, visit type, team member, date, local arrival time, and optional instructions.

- Visit types are Installation, Maintenance, and Replacement.

- The demonstration team contains Alex Morgan, Jamie Chen, and Sam Rivera.

- Arrival times are entered and displayed in the customer’s city. The form identifies Toronto or Vancouver time.

- Customer address, contact, assigned technician, and access instructions remain available in the visit details.

Visits are scheduled manually. Monthly in a quote describes the billing frequency; it does not automatically create monthly, weekly, or biweekly appointments.

### Review the schedule

| View | Records displayed |
| --- | --- |
| Upcoming | Scheduled visits dated today or later in the customer’s city. |
| Today | All visits on today’s local date, including completed visits. |
| Completed | Completed visits across dates. |
| All visits | Every stored visit, grouped by date. |

### Complete the work

In Technician view, filter by team member and date. A blank date means today in each customer’s city; Back to today clears a selected date. Open Complete visit and record the care performed, plant condition, or service issues. Empty or whitespace-only care notes are rejected.

Check A plant needs replacing when follow-up is needed. Completion saves the notes, replacement flag, and timestamp. The progress indicator updates, and the action changes to View notes. A completed visit cannot be completed again or reopened through the current interface.

## Demo use and review boundaries

### Try the complete workflow

1. Add a fictional company with a contact, email, city, and service notes.

1. Open that company and create a quote with plants, installation, and monthly care.

1. Save the draft, review the separate totals, and mark the quote accepted.

1. Schedule a visit for today and assign a technician with access instructions.

1. Open Technician view, complete the visit with notes, and flag a replacement if required.

1. Reload the page, confirm the saved result, and review the updated dashboard totals.

### How data is saved

The public Netlify demonstration saves a separate workspace in each browser’s local storage. Changes survive page reloads, but are not shared with other visitors, devices, or browser profiles. Clearing site storage removes them. Reset demo restores eight sample leads, five quotes, and five visits in that browser only. Keep my work cancels a reset.

The source also includes a local Node.js version using SQLite. That version stores records in a local database that survives server restarts. The public demo does not publish or use that database.

### Current boundaries

This is a public demonstration without sign-in or enforced technician permissions. Use fictional information for review. Branding it as a team workspace does not make it access-controlled.

- No customer email, electronic signatures, invoices, payments, or tax calculation.

- No automatic recurring visits, travel optimization, or booking-conflict detection.

- No photo uploads, plant inventory, rental contracts, or external CRM integration.

- No editing saved contact fields, saved quotes, or scheduled visits; pipeline stages can be updated. Reset is the available bulk removal action.

A production rollout would require shared hosted storage, authentication, permissions, and agreed business rules. These are future decisions, not features represented as complete in this demo.

## Verification and client review

The review covered the live Netlify application, the local SQLite workflow, and the static deployment build. All 41 automated test cases passed. Forty browser checks passed directly, and the console review passed with the environment note below. The complete customer-to-service journey was exercised with sample data, then the test browser was reset.

| Phase | Verification | Result |
| --- | --- | --- |
| Dashboard and sales | Totals, city/stage filters, search, forms, validation, and keyboard controls | Pass |
| Quoting | Item limits, cent arithmetic, billing, draft status, acceptance, and saved proposal | Pass |
| Printing | Chrome preview and one-page PDF export with logo, prices, and developer credit | Pass |
| Scheduling | Eligibility, required date/time, assigned technician, instructions, and schedule filters | Pass |
| Field service | Date/team filters, care notes, replacements, progress, and repeat-completion guard | Pass |
| Persistence and reset | Reload, database reopen, visitor isolation, and reset confirmation/cancel | Pass |
| Responsive layout | All five screens and forms at phone width; desktop logo and layout | Pass after fix |
| Console review | Fresh Chrome navigation through all five pages | Pass with note |

An issue causing extra horizontal scrolling on phones was corrected and retested on all five live pages. Desktop checks used a 1365-pixel viewport and phone checks used 390 pixels. The automated suite ran on Node.js 22.16.0. GitHub’s checks passed for the tested code revision.

Console note: one unattributed MutationObserver message appeared in the embedded browser during native-print automation. Fresh Chrome navigation produced no captured warnings or errors, and Chrome print preview and PDF export succeeded. The message source was not confirmed. This review is not a claim of exhaustive browser, device, accessibility, security, or load certification.

### Review feedback requested

Please review the field names, sales stages, quote layout, city handling, visit assignments, and replacement follow-up flow. Confirm your preferred recurring-visit rules and permissions before planning shared production use.

References  Benji’s website  |  Maintenance services

Source repository  |  Verified GitHub checks  |  Nishi Surti on LinkedIn

## Links

- [Live demo](https://benjis.netlify.app)
- [Developed by Nishi Surti](https://www.linkedin.com/in/nishisurti/)
- [Source repository](https://github.com/nishisurti2608/plantops)
- [Benji’s website](https://www.benjis.com/)
- [Maintenance services](https://www.benjis.com/services/plant-maintenance)
- [Verified GitHub checks](https://github.com/nishisurti2608/plantops/actions/runs/49891854309)
