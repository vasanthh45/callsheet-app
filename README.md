# CallSheet

CallSheet helps a production manager or assistant director answer two questions for a shoot day: where does the team report, and when does each person need to be there? The manager sets the schedule. Cast and crew can open a read-only call sheet on their phones without signing in.

**Live demo** — [Open CallSheet](https://callsheet-app-cyan.vercel.app/)

## Getting started

Open a terminal in the project folder, alongside `package.json`. You need Node.js and npm for local development. The project was tested with Node.js 24.12.0 and npm 11.6.2. There are no packages to install or assets to build.

| Task | Windows PowerShell | macOS or Linux |
|---|---|---|
| Start the local server | `npm.cmd start` | `npm start` |
| Run the tests | `npm.cmd test` | `npm test` |

Open [CallSheet on localhost](http://127.0.0.1:4173/). Run tests in a second terminal if the server is running. Press Ctrl+C in the server terminal to stop it.

## Create and share a call sheet

1. **Set the shoot day.** Enter the date, location and general crew reporting time. Choose the hour, minute and AM/PM. Shoot details update the preview and save automatically. To explore a completed sheet, choose **Load example** for a fictional shoot in Fort Kochi, Kerala.
2. **Schedule scenes and cast.** Under **Scenes**, enter the scene number (such as 12A), description and filming time. Under **Cast**, enter the actor, character and individual call time. An actor can be called before the crew. Choose **Add** to commit an entry or **Save changes** after editing. You can also cancel an edit or delete an entry.
3. **Review the sheet.** Scenes and cast calls appear in separate sections, each ordered from earliest to latest. On narrow screens, **View call sheet** jumps to the preview. **Reset Sheet** asks for confirmation before clearing the draft. Loading the example over existing work also requires confirmation.
4. **Distribute it.** Complete the shoot details and finish any open entry. Choose **Share Call Sheet → Copy link**. If clipboard access fails, copy the selected link manually. **Print / Save as PDF** opens the browser’s print dialog from either the editor or the shared viewer.

## Design and technologies

A single editable draft and a snapshot link cover the daily workflow. Keeping both in the browser removes the need for accounts, a database, or a running application server in production. The optional AI scene importer was left out to keep entry and validation simple.

| Technology | Purpose |
|---|---|
| HTML5 and CSS3 | Labeled forms and a native share dialog support data entry. Grid, Flexbox and media queries place the preview beside the editor or below it on smaller screens. Print rules lay out the sheet for A4 portrait. |
| Vanilla JavaScript, ES modules and the DOM API | Handle form events and render user text with `textContent`. Browser-generated UUIDs keep edits attached to the correct entry when its time changes. Internally, fixed-width 24-hour times sort chronologically and display in AM/PM. |
| Web Storage API and JSON | Serialize the draft to `localStorage` and validate it on restore. Partial shoot details survive a refresh. A failed save displays a warning. |
| URL API, Compression Streams and Base64URL | The browser compresses UTF-8 JSON with DEFLATE and puts the URL-safe result in a `#sheet=v2.` fragment. The viewer validates the snapshot and preserves the recipient’s draft. Complete percent-encoded v1 links still open. |
| Clipboard and Window Print APIs | Copy a snapshot link and open the standard print or PDF workflow. |
| Node.js and npm | Run the local static server and test commands. The built-in `node:test` runner and `node:assert/strict` assertions check the logic without additional dependencies. |

## Project structure

| Path | Contents |
|---|---|
| `index.html`, `styles.css` | Editor, viewer, dialogs, responsive layout and print styling |
| `js/app.js` | Browser events, preview rendering, draft storage, clipboard and print actions |
| `js/logic.js` | Time conversion, validation, sorting, entry updates, example data and snapshot encoding |
| `tests/logic.test.js`, `tests/share.test.js` | Tests for time handling, draft records and shared schedules |
| `server.js`, `package.json` | Local server, ES module configuration and npm scripts |
| `.gitignore` | Exclusions for local environment files, logs, dependencies and hosting metadata |

## Testing

**17 tests passed, 0 failed, 0 skipped.** The suite checks all 1,440 minutes of a day, incomplete time selections, ordering and draft validation. Sharing tests cover Tamil and accented text, empty and larger schedules, legacy links, truncation, corruption, invalid entries and the PDF fallback.

## Limitations and future work

The editor supports one calendar day. The draft belongs to the current browser and site. Clearing site data removes it. Scene and cast form changes are committed when you add or save the entry.

Anyone with the link can read the snapshot. Encoding provides no encryption. Send a fresh link after edits. A localhost link requires access to the local server.

Send the link as a separate message. A link transferred through WhatsApp to Brave arrived cut off at 766 characters during testing. CallSheet limits new URLs to 750 characters as a precaution. Messaging apps may still shorten links. If the sheet is too large, the browser lacks compression support or the recipient gets an incomplete link, choose **Print / Save as PDF** and send the file.

Multiple shoot days would be a practical next step. If teams need live revisions, centralized storage could support a shared schedule that updates in place. Optional production details could follow feedback from teams using the sheet.

## AI assistance and personal contributions

I used ChatGPT for requirement analysis, planning and technical explanations. I used OpenAI Codex to help implement the application, refine the UI, debug issues, write and run tests, and prepare the documentation.

I reviewed the requirements, chose AM/PM entry, gave feedback on the editor and mobile reading experience, and kept the scope focused on a daily sheet. I manually tested editing, draft restoration, example loading, reset, sharing in Chrome Incognito and print preview. Changing the original location from Fort Kochi to Munnar while the older link still showed Fort Kochi confirmed the snapshot behavior.

During manual QA, I found ten form warnings in Chrome DevTools. With guidance, I made two code changes myself. I gave each generated hour, minute and period selector a unique ID based on its fieldset and label, resolving nine warnings. I added `autocomplete="off"` to **Actor name** because a manager enters other people’s names. I checked DevTools again and confirmed the warnings were gone.
