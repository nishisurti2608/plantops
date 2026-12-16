# Make the project yours

You can use this project to practice the exact work described in the job posting: directing a coding agent, reviewing changes, verifying behavior, and writing a clear update.

## Understand one request from end to end

Trace **Complete visit** through these files:

1. `public/app.js`: `visitDetail()` displays the form. The submit listener builds the notes and replacement payload.
2. `mutate()` sends the request and reloads the stored state after success.
3. `server.js`: the `/api/visits/:id/complete` route selects the store operation.
4. `lib/store.js`: `completeVisit()` validates the notes, checks the existing status, and updates SQLite.
5. `test/workflow.test.js`: the workflow test confirms completion and rejects a duplicate.

Explain these questions in your own words:

- Why is server validation necessary even when HTML inputs have `required`?
- Why use cents rather than floating-point dollars?
- Why update a quote and its customer in one transaction?
- Why is the technician view not an authorization boundary?
- How does the app retain information after a restart?
- What is the difference between an accepted monthly quote and collected revenue?

## Your first follow-up feature: edit customer details

Give your agent this task:

> Add an Edit details action to the customer dialog. Allow changes to contact name, email, address, and notes. Keep company, city, and sales stage outside this change. Support both the Node/SQLite API and the static browser-demo adapter, reusing the shared validation patterns. Add a focused test that invalid input leaves the record unchanged and that a valid update persists in both modes. Run the existing tests. Summarize the changed files and any assumptions. Do not add dependencies.

Review before accepting:

- Does the server explicitly allow only those fields?
- Can a bad email update slip through?
- Does the sales stage remain unchanged?
- Do saved changes appear after reloading?
- Did the agent add unrelated changes?

Create a real branch and pull request when you put the project on GitHub. Use the included PR template. Record a short review note in `AGENT_NOTES.md` with something you actually examined or corrected.

## A useful asynchronous update

Adapt this after doing the work:

> Added customer contact editing. The agent implemented the form and endpoint; I reviewed the field allowlist and email validation. Verification: [commands and browser checks you ran]. Remaining limitation: [specific limitation, if any]. Next: [one small next task].

## Before applying

- Run the app yourself and demonstrate the complete workflow without reading a script.
- Personalize the README introduction and add your actual repository and demo-video links.
- Include screenshots from your own run.
- Complete a small follow-up feature through a real reviewable change.
- Describe your contribution and agent use accurately.

The local SQLite app is ready to explore, and `npm run build` creates a static demo for Netlify. The hosted demo saves changes separately in each visitor’s browser. The README includes the deployment settings and explains the difference from a shared production backend.
