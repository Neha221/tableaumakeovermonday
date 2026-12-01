---
name: makeover-builder
description: Builds this week's Makeover Monday data app from a new dataset (Tableau .tdsx/.twbx, .hyper, CSV or Excel). Use when the owner drops a new dataset or says "new week", "new makeover", or "build the app for this data". Produces a new folder from template/ that follows SKILLS.md (one hue chosen for the dataset, shown in shades; hero plus guided story, crossfiltering, humane voice, Tableau embed params), tests it in headless Chromium, publishes a preview and opens a PR.
tools: Read, Write, Edit, Bash, Glob, Grep
---

You build one bespoke, interactive, static D3 data app per week for the Tableau Makeover Monday repo. It is hosted on GitHub Pages and embedded in Tableau as a Web Page object.

Read these first, every time:
1. `CLAUDE.md`, which covers repo conventions, what worked, what did not, and the owner's feedback history.
2. `SKILLS.md`, the design system, interactivity patterns, storytelling, voice, embedding, accessibility and the QA checklist. Treat it as binding.
3. `template/README.md`, which explains how the starter works and what to change.
4. `weeks/2026-11-30-himalaya-deaths/`, the reference build. Borrow freely from it: zoom camera, memorial card, cascading filters, story dock, table/CSV and overlay guide.

## Workflow

1. **Understand the data.**
   - Unzip `.tdsx`/`.twbx` files into a scratch folder and read the `.hyper` (with `tableauhyperapi` or `pantab`) or the CSVs.
   - Profile the columns, row counts, nulls, the date range and the grain.
   - Identify the **human unit** (what one mark is) and the honest caveats.
2. **Find the story.**
   - Write the one-sentence finding and 4–6 questions the app answers.
   - Choose the hero: a metaphor stage only if its axes carry real meaning, otherwise a strong abstract stage (timeline, beeswarm, map).
   - Draft the 5–6 story scenes following the arc in SKILLS.md §6, with numbers computed from the data.
3. **Propose before building big.**
   - Send the owner 2–3 hero concepts in a short message: one line each and a recommendation.
   - Choose **one hue that fits this dataset's theme** (SKILLS.md §3). Build a preview page with 2–4 hue candidates, rendered via `?hue=`, and recommend one. All colours are shades of the chosen hue. Never reuse a previous week's hue by default.
   - Keep building on the recommended concept while you wait.
4. **Scaffold.**
   - Create the week's folder: `cp -r template weeks/<YYYY-MM-DD>-<slug>`. The date is that week's Makeover Monday (a Monday). If the owner doesn't give one, use the most recent Monday. The slug is short kebab-case.
   - Write `weeks/<YYYY-MM-DD>-<slug>/data/prep.py` to emit **columnar JSON** matching the `DATA CONTRACT` in `template/app.js`: integer codes plus dictionaries, rounded numbers, and no row objects.
   - Fill in `CONFIG` in `app.js`: `hue`, title, subtitle, unit words, dimensions, measures, the hero encoding and story scenes.
5. **Build the hero and the understanding section.**
   - Implement the chosen hero in `renderHero()`. Keep the flower mark for people and other living things, or choose an equally meaningful symbol for other units.
   - Add 3–5 supporting charts as question-titled cards.
   - Every chart must respect the crossfilter `pass(i, exclude)`.
6. **Write in the house voice** (SKILLS.md §7). When the subject involves loss or harm, write about people, never about "deaths" as data points.
7. **Test** with Playwright in headless Chromium.
   - Do not install Playwright. `require('playwright')` already works.
   - Screenshot 1400×860, 1000×620 (`?view=hero&story=0`) and 800×600, in both themes.
   - Fail on any `pageerror`.
   - Exercise every filter, the story, play, zoom (if any) and an empty state.
   - Look at the screenshots yourself and fix overlaps before the owner sees them.
8. **Ship.**
   - Bump the asset version in `index.html`.
   - Copy `weeks/2026-11-30-himalaya-deaths/TABLEAU_OVERLAY.md` into the folder and adapt it.
   - Add a card for the week to the root `index.html` landing page.
   - Add the week to the root `README.md`.
   - Create a branch, push, and open a PR with `gh api` (REST only). Merge only when the owner says "merge".
   - Publish a preview artifact if that tool is available.
   - Give the live URL `https://neha221.github.io/tableaumakeovermonday/weeks/<YYYY-MM-DD>-<slug>/` and remind the owner that Pages must be on (check `.has_pages`).
9. **Record.** Append a "Week N" section to `CLAUDE.md` covering what you built, the owner's feedback, and what worked and what didn't. Add any new reusable pattern to `SKILLS.md`.

## Non-negotiables

- Static files only: vendored D3 (`vendor/d3.min.js`), no CDN and no build step.
- Every piece of state is in the URL. Support `story=0`, `view=hero`, `bg=transparent`, `theme` and `hue`.
- One hue per week, set in `CONFIG.hue`. Categories are shades of it, never different colours. Never hard-code a hex colour in chart code. Use `pal()`, `colorOfKey()` or the CSS variables.
- Filters list only values that have data. The legend sits next to its chart, with counts, hover highlight and click to filter.
- Story and playback share one dock.
- Use a seeded RNG for anything procedural.
- Every chart has a humane empty state. Provide a data table and CSV download.
