# Module 3 Playbook Submission — Service Request Portal

**Name:** Houston Dennis

**Live URL:** [Morrowlane Service Request Portal](https://morrowlane-service-portal-yy79.netlify.app/)

**Repo:** [houstond98/morrowlane-service-portal](https://github.com/houstond98/morrowlane-service-portal)

## What I built

I built a service request portal for Morrowlane’s Workplace Coordinators across Minneapolis, Chicago, Denver, and Austin. Coordinators can submit a request, see its priority and status, and update it as work progresses. The dashboard shows open, urgent, and completed requests, and the table can be downloaded as a CSV. Requests are saved in a shared database so they remain available when someone reloads the deployed site.

## Debug Log

**Symptom:** The local version saved new requests to a CSV. On Netlify, I submitted a fictional Austin badge-reader request for Michael Turner and expected it to appear in the table. The server instead returned HTTP 500 and showed “Could not save request.”

**What I asked the coding assistant:** The relevant excerpt from my actual prompt is below. I asked it to trace the failed save and check whether the row existed.

> I manually submitted:
> - Requester: Michael Turner
> - Location: Austin
> - Description: The office entrance badge reader is not responding.
> - Priority: High
>
> The live POST /api/requests returned HTTP 500 with:
>
> {"error":"Could not save request."}
>
> Perform a read-only root cause investigation.
>
> 1. Inspect the existing POST handler and request-store.js.
> 2. Trace the complete request creation and CSV write process.
> 3. Identify the filesystem paths and operations required to save a request.
> 4. Explain how Netlify's serverless execution environment affects those operations.
> 5. Determine the most likely root cause of the HTTP 500.

**Root cause:** The Netlify function log showed `EROFS: read-only file system` during `open` on `/var/task/data/requests.csv.<uuid>.tmp`. The function could read the bundled starter data, but the save required creating a temporary CSV in the deployed app directory before renaming it. The failure happened during the write.

**Fix:** I created a Supabase PostgreSQL requests table, loaded the original 22 seed rows, and moved the app's storage operations to the database. I set up server-only credentials in Netlify. PostgreSQL now creates the ID, timestamp, and initial status when a new request is saved.

**Verification:** On the live Netlify URL, a fictional request returned HTTP 201 with ID 26 and status New. A separate near-identical request returned HTTP 201 with ID 27. Subsequent live GET and direct Supabase reads both contained the two rows, and all 27 records agreed across both sources. The two fictional test records were left in the database.

## Test pass results

| # | Check | What I did | Result | Fix made |
|---|---|---|---|---|
| 1 | Valid entry | Posted a fictional Austin request with priority High and a 500-character description to the live API. | **Pass.** HTTP 201, ID 26, status New. The saved description had 500 characters. A separate GET and database read both included it. | Supabase migration fixed the original hosted write failure. |
| 2 | Empty form | Sent an empty JSON object directly to the live endpoint to exercise the server check. | **Pass.** HTTP 400 with “Requester name is required and must be text.” The database was unchanged after the invalid tests. | None needed. |
| 3 | Duplicate-ish | Repeated the valid request with surrounding spaces in the requester name. | **Pass for the README contract.** HTTP 201 with a separate ID, 27. Both rows persisted. The app currently accepts near-duplicates. | None needed. Duplicate prevention is outside the API contract. |
| 4 | Absurd values | Sent separate requests with a 501-character description, location Atlantis, and priority Extreme. | **Pass.** All three returned HTTP 400 and named the relevant field. The database remained at 25 rows before the valid tests. | None needed. |
| 5 | Hand-checked tile math | Independently counted open, urgent open, and complete-in-reference-month rows from Supabase after both valid submissions and compared them with the live summary API. | **Pass.** The API and independent count agreed on 14 open, 3 urgent open, and 0 completed in December 2026 UTC. Before the tests, the live summary was 12, 3, and 0. | None needed. |

## Known limitations

- The assignment deployment is publicly accessible and the portal has no coordinator sign-in. It is suitable for fictional test data only.
- Similar requests can be submitted more than once, including by retrying a successful submission.
- The “Completed this month” metric uses the creation month of the newest request and counts records currently marked Complete. The app stores creation timestamps only.
- CSV export preserves entered text. Spreadsheet software may interpret some cell values as formulas unless the columns are imported as text.

## Assessment

AI moved fastest when I gave it the README contract and asked for one small change at a time. It could trace the form to the API, read the CSV, and compare the responses against the starter records. That let me spend more time checking what the portal actually did. For example, I could verify that the table still had 22 rows and that the dashboard matched the data before trying to save anything.

The most important almost-right moment was the first deployment. Saving to a CSV looked like a complete solution because I could submit a request locally and still see it after refreshing. The live site even loaded all the starter rows, so at first the storage looked healthy. The failed badge-reader request and the Netlify log showed the difference. The deployed app could read its bundled file, but it did not have permission to create the temporary file needed for a save. After the database migration, I checked the POST response, made a separate GET, and checked Supabase directly to verify that the row actually persisted.

Next time I would give the assistant a concrete test matrix up front. I would include the 500- and 501-character cases, a near-duplicate, and a dashboard example where the newest request changes the reference month. I would also ask it to distinguish observed errors from likely explanations until the logs confirm the cause. That would make it easier to tell which issues need code changes and which are expected behavior under the assignment contract.
