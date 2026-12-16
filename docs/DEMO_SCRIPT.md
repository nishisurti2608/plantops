# A three-minute PlantOps walkthrough

Use this as a guide, adapting the wording to reflect what you understand and have personally reviewed. The sample customers and prices are fictional.

## 0:00–0:25 — Explain the problem

“PlantOps is an independent portfolio project for an office plant service business. It connects the sales pipeline to scheduled field work, so information entered during sales stays available to the service team.”

Show the overview: active leads, accepted monthly maintenance charges, and today’s visits. Mention that the counts come from stored records.

## 0:25–1:00 — Add a lead

Open **Sales pipeline → New lead**.

- Company: Evergreen Demo Studio
- Contact: Taylor Example
- Email: taylor@evergreen.example
- City: Toronto
- Address: 25 Example Street, Floor 2
- Notes: Eight plants for a bright reception area.

Save. Open the company and show that the contact and notes are available alongside its quotes and visits.

## 1:00–1:40 — Create and accept a quote

Choose **Create quote**. Set the first item quantity to 8, leaving its unit price at $150. Leave installation at $250 and monthly care at $120.

“The setup total is $1,450. Maintenance is $120 per month. Those amounts stay separate, and the server recalculates them using integer cents.”

Save the draft, open **Quotes**, and find Evergreen. Open its quote, show the proposal, and choose **Mark accepted**.

“Accepting a quote also marks the sales lead as Won. That update happens in one database transaction.”

## 1:40–2:20 — Schedule and complete service

Open the accepted quote again and choose **Schedule a visit**. Select today, a team member, and Installation. Choose a time that is convenient for the demonstration.

Open **Technician view**. Show the visit’s arrival time, access instructions, and assigned technician. On a narrow browser window, the layout becomes a phone-friendly list.

Complete the visit with: “Installed and watered all eight plants. One planter needs replacement.” Check the replacement flag.

Reload the page to demonstrate persistence.

## 2:20–3:00 — Explain implementation and review

Show the repository’s test command and one domain test. Open `docs/AGENT_NOTES.md` and explain one correction you understand.

“Codex generated the initial implementation. [Describe your actual follow-up change and review here.] The automated tests cover the main workflow and invalid inputs. The hosted demo saves a separate workspace in each visitor’s browser, and the local version uses SQLite. For shared production records, my next priorities would be authentication, technician permissions, and a hosted database.”

Finish with the source link and walkthrough link once you have created them. Avoid claiming that an agent completed work you personally reviewed unless you actually performed that review.
