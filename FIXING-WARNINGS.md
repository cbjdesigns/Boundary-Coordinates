# Boundary Point Finder: how to fix the red "Update needed" warnings

This guide goes in the GitHub project next to the app. Anyone who works on the app later, whether a person or an AI helper, can follow it.

## Where everything lives

- **GitHub:** cbjdesigns/boundary-coordinates holds the code.
  - `index.html` is the whole app.
  - `netlify/functions/read-deed.mjs` is the deed reader, which reads photos and PDFs.
- **Netlify:** builds the site from GitHub and serves it at boundarycoordinates.com. When a new file is uploaded to GitHub, Netlify puts it live on its own in a minute or two.
- **Anthropic API key:** the deed reader uses Claude through an API key. The key is stored in Netlify as the setting `ANTHROPIC_API_KEY`. It is never kept in the code.

## How the warnings work

- They show only on a phone where owner warnings are turned on. To turn them on or off, go to Menu → About and tap the line "Program version" five times.
- When something is due, a red "Update needed" box shows at the top of every page.
- "Remind me tomorrow" hides the box for the rest of that day only.
- Warnings only come when there is something you can do about it. The magnetic warning date is `MAG_WARN` in `index.html`. The reader warnings come from the reader itself.

---

## Warning 1: "The new magnetic model should be out now"

**What it means:** The Which north? page uses a built-in magnetic model, IGRF-14, to work out compass north for a survey year. That model is good from 1900 through 2029. A new model, IGRF-15, is expected around the end of 2029, so the warning starts on Jan 1, 2030, when the new one should be ready to download. Until then the built-in model is fine.

**How to fix it:**
1. Get the new IGRF coefficient file. NOAA and IAGA publish it. The file is usually named something like `IGRF15.shc` or `igrf15coeffs.txt`.
2. Give that file to Claude or a developer and ask them to put the new model into `index.html`. In the code, the model is the table named `IGT` (the years) and `IGC` (the numbers), and the math is in the function `igDecl`. Only the table changes; the math stays the same.
3. Change these in `index.html`:
   - `MAG_WARN` to the first day after the new model's last year (for IGRF-15, 2035-01-01).
   - The About page line "Magnetic model: good through 2029".
   - The Help line that says "It covers 1900 to 2030 for now".
4. Check it. In Kentucky, a recent year should come out a few degrees west, shown as a minus number. The old years should give the same answers as before.
5. Upload the new `index.html` to GitHub.

---

## Warning 2: "The deed reader's AI model has been retired"

**What it means:** The deed reader uses a Claude AI model named in `read-deed.mjs`. Right now it is `const MODEL = 'claude-sonnet-5-5'`, near the top of the file. Each time the app opens, the reader asks Anthropic (for free) whether that model still exists. If it has been retired, this warning shows. Anthropic usually emails the account that owns the API key a few months ahead, so you can switch early: a newer model is always out by then.

**How to fix it:**
1. Look up the current models at https://docs.claude.com (the Models page), or check for a notice email from Anthropic.
2. In `netlify/functions/read-deed.mjs`, change the `const MODEL =` line to the newest Sonnet model name.
3. At the top of the same file, change `READER_VERSION` to the new date, so About shows the new reader.
4. Upload the file to GitHub, into the `netlify/functions` folder.
5. Test it: read one deed photo in the app.

---

## Warning 3: "The deed reader is not answering"

**What it means:** The app tried to reach the reader on boundarycoordinates.com and got no good answer.

**Check these in order:**
1. **Internet:** is the phone online? The warning can also show with a weak signal.
2. **Netlify:** did the last deploy finish? The Netlify site's Deploys page shows this, and the function log shows any errors.
3. **API key:** is `ANTHROPIC_API_KEY` still set in Netlify? Is the key still active, and does the Anthropic account still have billing or credit?
4. **Model:** has the model been retired? If so, follow Warning 2.
5. **Reader code:** if `READER_CODE` is set in Netlify, people have to type that code before they can read photos.

---

## If you're asking an AI helper for help

Paste this guide in along with the warning text, and say which files you have. The project notes (NEXT-STEPS.md) describe every version and how each part of the app works.
