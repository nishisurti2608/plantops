# Functional verification report

Developed by [Nishi Surti](https://www.linkedin.com/in/nishisurti/). Verified 16 December 2026.

Live demo: https://benjis.netlify.app. Source revision: `897d3898728f7a4cbe32f24972ad3a44c691dde9` (the developer credit and functional suite were introduced in `fd03576`).

## Automated verification

41 test cases passed, 0 failed. The suite covers SQLite and browser-storage behavior, state changes, input boundaries, invalid schedules, quote money arithmetic, completion rules, persistence, reset, visitor isolation, static build contents, and logo/developer-credit delivery.

GitHub run: https://github.com/nishisurti2608/plantops/actions/runs/49891854309

## Live browser checks

40 checks passed directly and one console review passed with a recorded environment note. Tests used Chrome on macOS and the embedded Chromium browser, with desktop 1365-pixel and phone 390-pixel viewport checks. These were responsive viewport checks, not physical-device certification.

| ID | Functionality checked | Result |
| --- | --- | --- |
| UI01 | Live dashboard logo and developer credit | Pass |
| UI02 | Initial dashboard totals | Pass |
| UI03 | Dashboard city filtering | Pass |
| UI04 | Cancel an unsaved lead | Pass |
| UI05 | Required lead fields | Pass |
| UI06 | Email validation | Pass |
| UI07 | Lead creation and detail view | Pass |
| UI08 | Pipeline stage update | Pass |
| UI09 | Global company search | Pass |
| UI10 | Sales stage filters | Pass |
| UI11 | Combined city and stage filters and empty state | Pass |
| UI12 | Slash keyboard shortcut for search | Pass |
| UI13 | Escape closes customer dialog | Pass |
| UI14 | Add and remove quote items | Pass |
| UI15 | Thirty item quote limit | Pass |
| UI16 | At least one quote item is retained | Pass |
| UI17 | Quote quantity validation | Pass |
| UI18 | Cent arithmetic and billing frequency totals | Pass |
| UI19 | Save a draft quote | Pass |
| UI20 | Quote status and city filters | Pass |
| UI21 | Draft quote changes lead to Quoted | Pass |
| UI22 | Quote document customer amounts notes logo and attribution | Pass |
| UI23 | Chrome print preview and saved PDF | Pass |
| UI24 | Acceptance changes lead to Won and protects accepted customers | Pass |
| UI25 | Won customer eligibility and city time labels | Pass |
| UI26 | Required visit date and arrival time | Pass |
| UI27 | Visit scheduling with technician and instructions | Pass |
| UI28 | Today Upcoming Completed and All visits filters | Pass |
| UI29 | Technician date filters empty state and Back to today | Pass |
| UI30 | Blank and whitespace care notes and error recovery | Pass |
| UI31 | Completion notes replacement flag and progress | Pass |
| UI32 | Saved workflow survives browser reload | Pass |
| UI33 | Dashboard reflects acceptance and completed visit | Pass |
| UI34 | All five pages fit the phone viewport after overflow fix | Pass |
| UI35 | Mobile lead and quote forms | Pass |
| UI36 | Mobile completed notes and replacement flag | Pass |
| UI37 | Cancel reset preserves work | Pass |
| UI38 | Confirm reset restores sample records and metrics | Pass |
| UI39 | Workspaces remain separate in Chrome and embedded browser | Pass |
| UI40 | Console review in fresh Chrome navigation | Pass with note |
| UI41 | Desktop layout and transparent responsive logo | Pass |

## Corrected issue

UI34 initially found page-level horizontal overflow on a phone-sized dashboard. A visually hidden table action label escaped its scroll container. Adding a positioned containing block to `.table-scroll` corrected the issue. All five live pages, mobile forms, notes, and reset controls were retested successfully after deployment.

## Console and print environment note

Native printing caused the embedded-browser automation call to time out, but the quote workflow remained usable. The same print action was verified in Chrome, where a one-page preview and Save as PDF succeeded. The saved PDF was reopened, its required text was checked, and its rendered page was visually inspected.

One unattributed MutationObserver TypeError was captured in the embedded browser during the native-print phase. No source URL was supplied. The application source does not use MutationObserver; source attribution was not confirmed. Fresh Chrome navigation across all five pages produced no captured warning/error messages. This is retained as an environment observation rather than hidden or described as a confirmed application fix.

## Scope and exclusions

This confirms the implemented demonstration workflow and listed cases; it does not certify every possible input, browser, physical device, load level, or security property. Safari, Firefox, real email delivery, external CRM integrations, recurring scheduling, and authenticated production use were not represented as implemented or tested.

Public Netlify data is saved separately per browser. Tests in that environment used fictional records and the embedded test browser was reset. Existing user data in the separate Chrome profile was not reset.
