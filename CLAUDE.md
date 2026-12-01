# CLAUDE.md: Tableau Makeover Monday

This repo holds one bespoke, interactive data app per Makeover Monday dataset. Each app is a static D3 page, served by GitHub Pages and shown in a Tableau dashboard through a Web Page object.

- Live site: `https://neha221.github.io/tableaumakeovermonday/` lists every week. Each app is at `https://neha221.github.io/tableaumakeovermonday/weeks/<YYYY-MM-DD>-<slug>/`.
- **Each week gets its own folder:** `weeks/<YYYY-MM-DD>-<slug>/`, where the date is that week's Makeover Monday (a Monday) and the slug is short kebab-case. Example: `weeks/2026-11-30-himalaya-deaths/`.
- Start new weeks from `template/` using the `makeover-builder` agent (`.claude/agents/makeover-builder.md`).
- Design and build rules live in [SKILLS.md](SKILLS.md). Read it before you write any chart code.

## Repo conventions

- **One folder per week:** `weeks/<YYYY-MM-DD>-<slug>/` holds `index.html`, `style.css`, `app.js`, `data/prep.py`, `data/<name>.json`, and `vendor/d3.min.js`.
- **No build step and no CDN:** vendor D3 into the folder, so the app works offline and inside Tableau's embedded browser.
- **Data comes from the Tableau source:**
  - Unzip the `.tdsx` or `.twbx`, then extract the `.hyper` or CSV.
  - `data/prep.py` turns it into **columnar JSON**: integer codes and dictionaries, not row objects. This kept 76k rows at 2.3 MB raw and about 190 KB gzipped.
  - Commit `prep.py` so the JSON can be rebuilt.
- **Version asset URLs** in `index.html` (`app.js?v=N`, `style.css?v=N`) and bump N on every visual change. GitHub Pages lets browsers cache files for about 10 minutes, and the owner will report that "nothing changed".
- **Branches and PRs:** branch, open a PR, and merge only when the owner says "merge". Squash-merge.
- **`.nojekyll`** stays at the root.
- **Root `index.html`** is the landing page listing every week. Add a card for each new week.
- **Never break a published URL.** If a folder moves, leave an `index.html` at the old path that forwards with `location.replace(newPath + location.search + location.hash)`, so Tableau URL parameters survive. `himalaya-deaths/` is such a redirect.

## Week 1: Himalayan expedition deaths ("The Ones We Lost Along the Way")

Folder: `weeks/2026-11-30-himalaya-deaths/` (moved from `himalaya-deaths/`, which now redirects, because that URL is in published posts and the Tableau dashboard). Data: Himalayan Database members and peaks, 1905–2019, 76,519 expedition members and 1,106 lives lost.

### What we built

- **Hero view:** a stylised range of the top 13 peaks.
  - Silhouettes use midpoint-displacement ridges (`crag`), with a seeded RNG so the shapes are stable.
  - Peaks have lit and shaded faces, dripping snow caps, gullies, far ranges and a mist band.
  - Each lost life is a small five-petal **flower** placed at its true altitude.
  - The death zone band sits above 8,000 m.
  - A marginal altitude histogram runs on the right.
- **Peak zoom:** click a summit to animate the camera into that peak. It shows camp ledges, the band where most lives were lost, and labels.
- **Memorial card:** hover a flower to see the person's role, country, year, cause and altitude. Click to pin the card.
- **Guided story:**
  - Six scenes, each highlighting a subset of flowers with a sentence of context.
  - The story control and timeline playback were **merged into one dock**: a story button, a play button, and a year brush over a per-year sparkline.
- **Layouts:** a Mountains/Timeline toggle. The Timeline layout drops the mountains and plots year against altitude.
- **Crossfiltering:**
  - Six dropdown filters (role, hired, season, cause, country, peak) plus the year brush. Each chart excludes its own dimension.
  - Filters **only list values that still have data** under the other filters (cascading options, with counts in each label).
- **Charts below the hero ("Understanding the loss"):**
  - Role counts and rates.
  - Hired vs not-hired.
  - Trend by year, plus a 5-year rolling rate.
  - A country × role grid.
  - Cause by typical altitude.
  - A data table with CSV download.
- **Embedding:**
  - URL params drive every state: `years, role, hired, season, country, peak, cause, color, layout, measure, theme, palette, story=0, view=hero, bg=transparent`.
  - `TABLEAU_OVERLAY.md` explains floating Web Page objects, Show/Hide containers and Go to URL actions.

### The owner's feedback loop (in order). Anticipate these next time

1. "Make the peaks more stylised": they started too literal.
2. "How can we focus on the most stunning part?" The owner picked four ideas: a full-bleed hero, a guided story, peak zoom, and richer marks.
3. "Make the circles flowers": dots felt clinical for people.
4. "The story at the top and the timeline above the mountain feel disconnected. Make flowers smaller and nicer." Fix: **one dock** for story, playback and year range.
5. "Refine filter and legend placement." Fix: one sticky filter toolbar of compact dropdown pills. The legend sits directly above the chart it explains, next to the "Colour by" control.
6. "In the timeline, mountains don't make sense." Fix: **change the backdrop to fit the layout**.
7. "Filters should only show values with data." Fix: cascading options.
8. "Make the text more humane, deaths is very sad." Fix: write about people and lives lost, never "deaths" as data points. See SKILLS.md § Voice.
9. Title: the owner chose **"The Ones We Lost Along the Way"**.
10. "Use one colour family, and show me a preview before deciding." Fix: four single-hue options on a comparison page with dark and light screenshots. The owner chose **Marigold** for this week.
11. For future weeks: **don't reuse Marigold.** Pick one hue that fits each dataset's theme and show every category as shades of it, tuned to the theme. See SKILLS.md §3.

### What worked

- **Columnar JSON plus one in-memory scan per render.** Fast enough for 76k rows with full crossfiltering and no backend.
- **A seeded RNG for every procedural shape.** Peaks look the same on every load and in screenshots.
- **Testing each change in headless Chromium.** We took screenshots at 1400×860 and 800×600, checked for console errors, and drove hover, click and select through Playwright. This caught overlaps, stage-height bugs and oversized snow drips before the owner saw them.
- **A preview artifact for every iteration.** We republished it after each change, so the owner could react within minutes.
- **Offering options with a recommendation.** Ideas 1–4 for focus and four palettes with a preview let the owner decide quickly.
- **URL state for everything.** It made Tableau URL actions, the overlay modes and screenshot testing trivial.
- **A single-hue palette generated in HCL.** Six lightness steps came from one hue and chroma. Accent, highlight band, focus rings and the flower centre all derive from it at runtime, so changing the hue is one line (`CONFIG.hue` in the template).

### What did not work, and the fixes

- **Literal mountain outlines** looked like a line chart. Stylised, layered, lit peaks were far better.
- **Separate story and timeline controls** felt like two products. Merge them.
- **Showing mountains in the Timeline layout** was meaningless, because the x-axis is years.
- **Filter lists full of empty values** were frustrating.
- **Clinical wording** ("deaths", "killer", "takes the most", "†") was upsetting for this subject.
- **Multi-hue categorical colours** were busy. The owner preferred one colour family.
- **GitHub access from the cloud session:**
  - The repo first had to be connected, and the Claude GitHub App had to be given access before any push worked. A 403 on push meant the app lacked access to that repo.
  - Only `gh api` REST works from here. `gh pr` and GraphQL do not.
  - The Pages settings API is blocked, and `github.io` can't be fetched from the container.
  - **The owner must turn Pages on themselves:** Settings → Pages → Deploy from a branch → `main` / root.
  - Check state with `gh api repos/Neha221/tableaumakeovermonday --jq .has_pages` and the `pages build and deployment` workflow runs.
  - Pages was found switched off once after it had deployed, so check `has_pages` before assuming it is a cache problem.
- **The root URL showed a 404** because the app lives in a subfolder. Link the full folder URL, or add a root `index.html` redirect.
- **Stale colours after a merge** came from the browser cache. Fix with versioned asset URLs and a hard refresh.
- **Tooling gotchas:**
  - In Playwright, hover was blocked by elements on top. Move the mouse to bounding-box coordinates instead. `selectOption` with a regex fails, so set `.value` and dispatch `change`.
  - A Python `R = s.replace` alias silently kept only the last replacement. Use a function that mutates the string and asserts the target exists.
  - Bash heredocs containing `.remove()` can be blocked. Write files with the editor tools instead.
