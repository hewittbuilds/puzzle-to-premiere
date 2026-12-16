# Puzzle to Premiere

Hewittbuilds classroom pilot — an anonymous, puzzle-gated movie vote. Cinema Crossing: two crossings, animated movie-theater marquees, three-collision angel assist, and a poster ballot. Static frontend in `docs/`, Azure managed HTTP Functions API in `api/`, Azure Table Storage for session state. No AI, student accounts, names, email addresses or school identifiers are required.

## Quick Azure deployment

1. Create a dedicated Azure resource group and Standard general-purpose v2 Storage Account (LRS). Leave anonymous blob access disabled. Table access requires the account key. Ensure networking allows your managed function to connect; do not use district resources or student records.
2. Storage account → Tables → create `classroomvotes`. Storage account → Access keys → copy a connection string to your clipboard **privately**.
3. Extract this ZIP; upload or commit its contents at the root of the `hewittbuilds/puzzle-to-premiere` GitHub repo (not inside another folder). Include all files/directories, including `.gitignore`. No connection strings or keys in GitHub.
4. In Azure Portal create **Static Web App**. Use the same personal subscription/resource group; name `puzzle-to-premiere`; choose Free if offered; select deployment source GitHub, authorize repo access, select main branch, custom build preset:
   - App location: `/docs`
   - API location: `api`
   - Output location: blank
5. Azure generates a GitHub Actions workflow. If the static build fails, edit its deploy action's `with:` block to set `skip_app_build: true` with `app_location: "/docs"`, keeping `api_location: "api"` and output_location blank. Do not set skip_api_build, because Azure needs to install the API's npm packages.
6. Static Web App → **Environment variables** (or Configuration/Application settings depending on portal) → add the following **backend** settings, and save:

| Name | Value |
|---|---|
| VOTE_STORAGE_CONNECTION_STRING | Connection string from the dedicated storage account |
| VOTE_TABLE_NAME | classroomvotes |
| TEACHER_KEY | Your own random strong secret, at least 16 characters |

Do not paste the secret into source or send it in chat. The teacher key is entered only on the trusted deployed teacher page. Disable screen sharing while typing it.

7. Wait for GitHub Actions deployment to succeed. In Azure Static Web App Overview, copy the assigned HTTPS URL; open it from the Framework.
8. Test `https://YOUR-AZURE-HOST/?view=test` from the Framework and an actual district-managed Chromebook. Click Run tests. Green frontend, storage health, and write/read confirm the full path. This diagnostic creates and deletes a temporary anonymous test row. It does not indicate compliance with district policy; verify service approval separately.
9. Open `https://YOUR-AZURE-HOST/?view=teacher` on your Framework. Enter the teacher key, select Test, create a session, then open the generated student link in another browser/profile. Cross twice, vote, and close/reveal on the Framework; confirm both screens. Use a new session per period 1, 2, 4, 5, 6.
10. Share/project the student URL and code. Start puzzle, wait for votes, then Close voting & reveal winner. Optional HTTPS links to presentations can be saved on the Framework or simply switch to the open PowerPoint manually. Ties are displayed without inventing a winner.

## Microsoft Forms fallback

1. In your district-approved Microsoft Forms account, make a one-question ballot: Pixels or Free Guy. Configure access appropriately for your students; avoid collecting names if anonymous voting is desired.
2. If you want GitHub Pages as an independent fallback, publish the public repository using Settings → Pages → Deploy from branch → main → /docs. Confirm that GitHub Pages is permitted and that the page loads on a managed Chromebook.
3. On GitHub Pages, open `?view=teacher`, expand **Microsoft Forms fallback**, paste the Forms response URL, then Create fallback student link. That link has the offline crossing game and opens the Forms ballot upon completion; voting is entirely on Forms, and the teacher shows the Forms tally manually. Do not enter the Azure teacher key on the GitHub fallback page.
4. The GitHub Pages diagnostic can optionally call an Azure API URL using `?view=test&api=https%3A%2F%2FYOUR-AZURE-HOST%2Fapi%2Fclassroom`. Direct calls need district access to that Azure URL and CORS support. The backend allows the Hewittbuilds GitHub Pages origin, but the Azure platform can impose additional restrictions; this cross-origin mode has not been deployed or tested. Prefer same-origin Azure live mode.

## Local checks

`node --check docs/app.js` and `node --check api/src/index.js`.
`node tests/api.test.js` exercises the backend with an in-memory ETag-aware storage double. It checks health, diagnostic write/read, teacher authorization, two cinema crossing completion records, 25 concurrent votes, hidden totals, one vote per anonymous browser, and winner reveal. It is not a live Azure integration test.

## Pilot limitations

Public page with session-code access. Browser UUID prevents casual duplicate voting; students can circumvent this by clearing site data or using another profile/device, so do not use it for high-stakes assessment. Teacher controls use a server-side shared key. Sessions are capped at 80 participants. A single optimistic-concurrency table row stores each session's anonymous participants; repeated conflicts are retried. Intended for a small classroom, not large events. No automatic cleanup; after the event stop using the live site or remove its resources / delete session rows in the dedicated table as appropriate. If the public diagnostic endpoint is abused, disable the site while not in use. No student PII should be entered. 

The cinema gate validates the structure of two client completion records; it does not independently replay the animation. As with browser-ID deduplication, it is intended for a low-stakes classroom poll, not a cheat-proof assessment.
