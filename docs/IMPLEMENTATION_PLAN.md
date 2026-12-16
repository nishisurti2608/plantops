# Implementation scope and acceptance criteria

This document records the scope delivered by the initial build. It was written with the implementation and is not a claim that separate issues or pull requests already exist.

## Sales and quoting

- A lead stores company, contact, email, city, address, notes, and stage.
- Required fields and supported city/stage values are validated by the server.
- Quotes require 1–30 items with positive whole quantities and nonnegative cent prices.
- One-time costs and monthly care charges have independent totals.
- Saving a quote sets an unwon lead to Quoted.
- Accepting a quote sets its status to Accepted and its lead to Won atomically.
- Repeated acceptance is safe and does not create duplicate records.
- A customer with an accepted quote remains Won.

## Field operations

- Scheduling is available for Won customers.
- Each visit records customer, technician, local calendar date/time, type, and instructions.
- Invalid dates, times, and unsupported technicians are rejected.
- Completing a visit requires nonblank notes and a boolean replacement flag.
- A completed visit has a completion timestamp and cannot be completed twice.
- Notes and flags survive both browser reloads and database reopening.

## Interface and delivery

- Provide overview, pipeline, quote, schedule, and technician pages.
- Include fictional Toronto and Vancouver records.
- Filter companies by search and city; filter visits by date/team/status.
- Support narrow screens for technician tasks.
- Provide empty states, validation messages, labelled fields, and keyboard-accessible dialogs.
- Ship source code, reproducible tests, setup instructions, and an honest agent work record.

## Suggested future pull requests

These are proposed tasks, not completed PRs:

1. **Customer editing:** edit contact, email, address, and notes without changing sales-stage rules.
2. **Visit rescheduling:** update date/time/technician while preserving completed visit records.
3. **Technician accounts:** enforce access restrictions on the server and restrict reset to development.
4. **Replacement follow-up queue:** surface flagged visits for the office team and track resolution.

Keep each request small enough to review in one sitting, and describe the behavior change and verification in the included PR template.
