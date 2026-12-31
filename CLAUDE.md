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

## Week 49: flight delays ("Grounded & Delayed: Four Days of Global Flight Disruptions", first titled "When the Sky Went Quiet")

Folder: `weeks/2026-12-07-flight-delays/`. Data: FlightAware workbook (`data/source/airline-delays-flightaware.xlsx`), 11–14 November 2026. Sheets: worldwide/US totals per day, plus per day the 100 airlines, 100 departure airports and 100 arrival airports with the most cancellations. The story is the nationwide US ground stop on Friday 13 November (more than four hours, after an air traffic control equipment fault): cancellations went from 1,724 on Thursday to 9,938 on Friday (93% US), and delays peaked on Saturday (26,880).

### What we built

- **Hero, two layouts (the owner picked option "D": both):**
  - *The wall*: four day columns of plane marks, each plane a fixed number of flights (10 cancelled flights unfiltered). Clicking a day's name (or one day in the dock) regroups the planes by airline for that day. Measure toggle: cancelled or delayed.
  - *Late or cancelled*: airline-days placed by share delayed vs share cancelled (sqrt y), sized by estimated flights, with lines following the 12 largest airlines day to day.
- *Departures board* (the owner's idea, added after the first preview; then the owner asked for **this style only**, so the wall and scatter were removed and the board became the sole hero): a split-flap airport TV listing airline-days or airport-days for the chosen days, most first, auto-paging every 7 s with a flap animation. It is always a dark screen, even in the light theme, with text in light steps of the week's hue (`--board-hi`, `--board-num`).
- Dock: story, play (days build up cumulatively), day brush where a click selects one day.
- Story: ordinary Wednesday → Friday the 13th → who stayed on the ground → the regional airlines → Saturday late not cancelled → explore. Scenes set layout and days.
- Supporting charts: worldwide totals by day (US vs elsewhere), hardest-hit airlines (count and share), share cancelled for the six largest airlines by day, busiest airports (departing/arriving).
- Region and airline type are assigned by hand in `prep.py` (three carriers with unknown home base go under "Middle East, Africa & other", noted in the footer).

### Lessons

- **The owner's own idea won.** After seeing three views the owner asked for the airport-board style only, uniform KPI cards, and "other chart types as tooltips". Tooltips now carry mini bar charts, a cancelled/late/on-time split bar and a top-5 list. Expect the owner to prefer one strong themed view over several layouts.
- **"Let the animation be like how letters flip on the board":** random-letter scrambling wasn't enough. Tiles are now four halves (static top/bottom plus two flaps) and each step folds the top flap down and drops the bottom one (Web Animations API, no reflow), walking through the character drum from the old letter to the new one, capped at 6 steps, staggered by row and column. New pages flip from the letters already showing.
- **"Change the look and feel, especially the top KPI board":** every data surface became a dark airport screen in both themes (`.screen` class resets the colour variables; `pal()` always uses the dark ramp). The four KPI cards became one summary board with a header, day-range clock, uppercase labels, flap digits and a worldwide/context line per cell. Light theme now only lightens the page around the screens.
- **Label counts by what they count.** The owner read the board's "FLIGHTS 62 / LATE 193" for China Eastern as wrong; the numbers matched the source (62 cancelled, 193 delayed on Wed 11), but "FLIGHTS" looked like total flights. Headers now say CANCELLED / % CANC. / LATE (swapped in Delayed mode).
- **A story card over a table hides the rows it explains:** the story is a banner between the chart bar and the board.

- **Proposing before building worked again:** a decision card with four hero options and a recommendation got an answer ("LETS DO D") within minutes. Option letters: the owner refers to card options by letter (A–D), so number or letter them consistently.
- **Aggregated data has no "person" mark.** A unit chart (one plane = N flights) kept the human scale. Pick N per view and say it under the chart.
- **Few categories need spread shades:** three airline types on adjacent lightness steps were indistinguishable on 8 px planes. Use steps 0, 2, 4 (now in SKILLS.md §3).
- **The first scatter had 399 points and every trail:** unreadable. Fade earlier days and draw trails only for the largest airlines.
- **`view=hero` at 1000×620 hid the dock below the fold.** Size the hero from the viewport in hero-only mode (`calc(100vh - 318px)`).
- **Story card placement:** at the bottom-left it covered the column it was highlighting. Put it top-left and move other controls (the "All days" button) to the right.
- Artifacts can't be published from `/tmp`: copy preview files under `/home/user` first.
- **After the first merge (PR 6):** TV bezels around the screens, a Share delayed KPI, a bold "flight alert" story banner with a headline figure per scene (the owner loved the glow: favour bold, glowing styling), and the new title.
- **Two totals confuse people.** The workbook's worldwide totals (895 cancelled on Wed) and the sum of its top-100 airlines (853) both appeared, and the owner read them as wrong, then read 853 as the US. Fix: every count says whose it is (a scope tag on the summary board, "worldwide · US" context lines, and story scenes that give both figures).
- **One airline-day must show the same % everywhere.** Shares built from an estimated flight total drifted 1 point from the source's own %; single rows now use the source %, and estimates are shown rounded ("roughly 227,000").
- **Don't write claims the data can't back** (a "longest in 25 years" line was removed in QA).

## Challenge: first viz as a data app ("The Integrity Exchange", CPI 2020; first shipped as "Through the Glass")

Folder: `weeks/2026-12-07-corruption-perceptions/` (not a Makeover Monday week; filed under the build date). Source viz: NEHA's first Tableau Public workbook, "Analysis of Global Corruption Perception Index 2020" (top 10, bottom 10, rank within region, regional average). Data: Transparency International CPI 2012–2020 for 180 countries, from github.com/fsolt/transparency-international-cpi (the container can't reach transparency.org or Tableau Public; raw.githubusercontent.com works). The workbook's .hyper could only be downloaded on NEHA's computer, and the folder prompt was hard to find, so public data was used instead.

- **Hero (NEHA picked option A from four):** a wall of glass. Countries are hex panes on the World Tile Grid Map; clarity = score (brighter, glowing for clean; frosted with seeded cracks for low). Score / Change toggle, region camera zoom, glass card with sparkline and 90% range, one dock (story, play 2012→2020, click a year, drag to compare).
- **Map, screen and KPI board are always dark glass** in both themes (pane colours use a fixed dark ramp); panels below follow the theme.
- TI's six regions are hand-assigned in `prep.py`; counts must match TI (31/32/31/18/19/49). Averages match TI's report (global 43, 121 below 50).
- Palette preview offered three hues (sea glass recommended, emerald, amethyst).
- **v1 glass map (PR 7) was merged, then NEHA said "I don't like it that much".** Mock-ups of four new directions on one page (drawn from the real data) got a pick within minutes: **A, the Index Exchange**. Lesson: show mock-ups, not just one-line descriptions, before building a hero; NEHA asked "can you show me how they look like?".
- **v2 (PR 8): a trading-floor board**: ticker tape, paging leaderboard (Highest / Lowest / Risers / Fallers / A–Z), quote panel with candlesticks (open = previous year, close = this year, wick = 90% range from the CPI standard error). Terminal green h148. Grades AAA–C as score-band shorthand (footer says they are not credit ratings).
- **Averages over a changing set of countries jump** (Caribbean islands unscored in 2015 dropped the Americas average 4 points). Quotes for the world/region are chain-linked through countries scored in both years, anchored to the real average in the shown year.
- Board text uses its own lightness ramp (93→53) so the lowest grade still reads on the dark screen.

## Week of 14 Dec 2026: New Year's resolutions ("The Start Line: 5,002 Promises for a New Year")

Folder: `weeks/2026-12-14-new-year-resolutions/`. Data: Makeover Monday CSV (`data/source/New_Year_Resolutions.csv`), 5,002 geotagged US tweets tagged #NewYearsResolution, 21 Dec 2014 – 2 Jan 2015: gender, 10 categories, state, region, retweets, text. Ten categories are grouped into six types in `prep.py`.

- **NEHA's brief:** a movie-trailer style viz with zoom in/out, inspired by a photo of a running track with 2026 painted above a START line. Grains fill the text 2026, one grain per resolution, coloured by type, and everything glows when the fill finishes.
- **Preview first:** a concept page offered two dimension ideas (A: grains arrive by tweet day, the countdown; B: each digit is a region, grains layered by type) and four palettes, including an explicit "exception: six hues" option, because "coloured by type" conflicts with the one-hue rule.
- **Hero:** a `<canvas>` stage (5,002 grains, too many for SVG). Digit shapes are sampled from the Anton glyphs (vendored woff2, OFL) on an offscreen canvas; targets are stable per layout with a seeded RNG, filters only show or hide grains, so the fill level is honest. Grains fly from the start line on quadratic arcs, lower targets first so the year fills from the bottom. The bloom is the grain layer drawn again with `ctx.filter = blur()` and `lighter` compositing; it ramps up once nothing is in flight. Camera = `d3.zoom` on the canvas (wheel, pinch, drag, buttons); the trailer pulls back from a close-up of the start line. The render loop stops when idle.
- **NEHA's picks:** idea B only (four regions, four digits: West, Midwest, South, Northeast; grains layered by type, largest type at the bottom), so the countdown layout toggle was removed; days still drive play. **Palette: six firework hues**, a one-off exception to the one-hue rule that NEHA chose because six shades of one coral blurred together on small glowing grains ("are you sure region and categories are coloured?"). Hues skip marigold; `?palette=mono` returns to shades. Lesson: with many small glowing marks, shades of one hue read as a single colour, so preview the grain view with the real palette before recommending it.
- **"The year is 2015":** NEHA asked for the digits to show the data's own year rather than 2026 (the photo's year). The South (largest region) lands in the narrow "1". NEHA then asked for **one grain size everywhere, with density the only difference**: the radius is set so the most crowded digit (the "1") just fills, and the other digits are sparser.
- **"Just the 2015 visual, the trailer, the story and the headline; make it look like fireworks":** KPIs, filter bar, insight and the charts below are hidden with CSS (their code stays, so URL filters still work for Tableau). Grains now launch as firework shells: neighbouring grains (70 px cells) share a rocket that climbs from the start line with a gradient trail, bursts with a flash ring, and sprays its grains to their places with spark streaks; later shells come faster. Night sky with seeded twinkling stars; settled grains twinkle on a throttled 70 ms idle loop (off under reduced motion and in hidden tabs).
- **"Make them sparkle":** settled grains take turns to flare a white four-point glint (each grain about 4.5% of a 2.6 s cycle, phase from its seeded jitter), and every burst throws flickering glitter that drifts down. Idle loop at 40 ms.
- **"Make the headline look different from our earlier dashboards":** a centred movie-poster lockup replaced the left-aligned title: a spaced credit line between hairlines, "THE START LINE" in Anton caps filled with a slowly shimmering gradient of the six firework hues (`--fw`, set from `FIREWORK` at runtime), and a letter-spaced billing line.
- **"Make the background subtle real fireworks", then "animate the fireworks more real looking":** a small particle system (`shell`, `physics`, `drawSparks`): background shells every 0.9–2.9 s (seeded) climb with sputtering sparks, then burst as peony, willow, ring, crossette (splits in four) or palm. Sparks have drag and gravity, a short position history drawn as a fading trail, go white-hot → colour → ember, and crackle before dying; each burst briefly lights the sky. Every data shell also bursts into sparks of its colour. All of it is additive on the main canvas under the grains, never data; off under reduced motion; capped at 3,200 sparks.
- **Tweets are shown** in hover cards and an "In their own words" panel, with @handles replaced by "@someone", links by "(link)", and strong language masked in `prep.py`.

## Week of 21 Dec 2026: Twelve Days of Christmas ("78 Gifts on the Tree")

Folder: `weeks/2026-12-21-twelve-days-christmas/`. Data: PNC Christmas Price Index via Makeover Monday (`data/source/twelve_days_of_christmas.xlsx`), 12 rows: day, gift, 2026 cost of one set of that day's gifts. Total $52,983; every verse of the song = 364 gifts, $223,603.

- **NEHA's brief:** dollars as a bar per day where the song's number is the number of marks (5 golden rings = 5 pieces). A mock-up page of four ideas (unit bars, stacked presents, the song repeating, a tree of 78 ornaments) got a pick in minutes: **D, the tree**, plus "a picture and number of each gift", then "can the picture move or do a 360 spin?".
- **Hero:** row d of a Christmas tree holds d ornaments; ornament area is one gift's price (sqrt scale, min radius 9 so the four cheapest pictures stay visible; the footer says so). Twelve hand-drawn SVG gift pictures in `icons.js` (24-unit box, `class="cut"` holes filled with the bauble colour). Ornaments sway on their threads (CSS) and turn a full 360° (scaleX 1 → 0 → −1 → 0 → 1, Web Animations) on hover and a few at a time on a seeded timer; off under reduced motion.
- One set vs every verse toggle, play (rows drop in day by day), 7-scene story (banner sits low for early scenes so it never covers the rows it explains), cards with share of one set, bars and table below. No D3 needed: plain SVG.
- Palette: cranberry red h18 c58 (offered with evergreen pine and frost blue on the mock-up page; NEHA didn't object). Hero fits 1000 × 800 by measuring the window (`fit()`).
- NEHA added PNC's own context (the index since 1984, mirrors the US CPI): credit "PNC Christmas Price Index" and use "one set of each gift".
- Later asks: plain-English explainer of "one set" vs "every verse" next to the toggle; a "What the numbers say" findings row (hover lights the rows on the tree, click pins); "more glitter and snow falling": `sparkle.js` draws snow and four-point glints (on ornaments, branches and around the star) on a canvas over the hero that ignores the pointer. `fit()` reruns after text changes so the dock stays on screen at 1000 × 800.
- **"Make the border as thin Christmas greenery" (PR 15):** the tree frame is a pine garland with berries: `garland.svg`, a 60 px 9-slice tile (12 px band) generated by `garland.py` (seeded needles in five greens, twig line, berries with a glint), used as `border-image: url(garland.svg) 12 round`. NEHA then asked for it **as a dashboard frame** (later removed: NEHA said "lose the border", so after PR 15 the page has no garland; `garland.svg`/`garland.py` stay in the folder unused): the garland now rings the whole page edge (`body::before`, fixed, 12 px, ignores the pointer) and the tree panel is back to a plain rounded border; `fit()` leaves 20 px at the foot so the dock clears the bottom band. "The numbers say cards together should match the tree visual": the column is set to the hero's `offsetHeight` and the four cards share it equally (flex, no scroll), so the last card's foot meets the tree panel's foot; a pinned card swaps its title for its sentence instead of growing.
- **"Make the dollar values as price tags":** each row's price (one gift, and the day's set or the every-verse total) sits on a cream paper swing tag with a punched hole, cranberry ink and a short thread, swinging gently (CSS `tagSwing`, off with `?motion=0`).
- **"Move what the numbers say to the right of the tree":** the four findings are a 262 px column beside the hero (`.heroRow` grid, `#side` matched to the hero height in `fit()`), compact (figure, title, bar); clicking one keeps its gifts lit and opens its sentence. Below 900 px it drops under the tree. It shows in `view=hero` too.
- **"Make the ornaments Christmas colours", then minutes later "let it be the original colors":** cranberry shades by price are the default again; the red/green/gold version stays behind `?palette=xmas`. It was a one-off exception to the one-hue rule (as with the fireworks week). Colour now encodes the kind of gift: red = hired people (days 8–12), green = birds and animals, gold = golden rings (`XC`, `KIND()` in app.js), with a key at the foot of the tree and the same colours in the bars and the "People cost the most" finding. Cranberry stays the UI accent.
- **"How about the ornaments are 3D":** each bauble is a glass sphere: per-gift radial gradient lit from the top left, the picture clipped to the ball with a shading layer over it (so it looks printed on the curve), a specular highlight and rim light, a silver cap with a wire loop and a drop shadow. The spin now moves the picture round the sphere (slides to the edge, foreshortens, hides on the far side, returns from the other edge) instead of flipping the whole ball.
- **"I don't think the animations are working":** NEHA's Windows had animation effects off, so `prefers-reduced-motion: reduce` stopped every sway, spin, drop-in and the snow. Motion is now on by default with a "Pause snow" dock button and `?motion=0`. Lesson: when motion is the feature the owner asked for, don't gate it silently on the OS setting; give a visible pause instead.
- **"The look and feel is similar to previous posts. Make titles Christmas looking"** (after merge, PR 14): script kicker from the song in Great Vibes, title in Mountains of Christmas with a holly sprig and snowy text-shadow, a candy-cane rule under the masthead, KPIs shaped as gift tags, section and card headings in the festive face. Numbers stay in Fraunces: Mountains of Christmas has quirky old-style digits ("$223,6o3") that read badly. Lesson: give each week a headline face from its own theme, not the house serif.

## Week of 28 Dec 2026: measles ("Measles: The Long Road")

Folder: `weeks/2026-12-28-measles/`. Data: Makeover Monday CSV (`data/source/measles.csv`), reported US measles cases and rate per 100,000 by state, 1888 to 2022 (the `country` column is really the state). The app starts in 1928, because earlier years cover fewer states (134k cases in 1927, 615k in 1928).

- **The route here:** mock-ups, then "The Flames That Went Still" as a TV report ("too much happening"), then a calm rebuild, then "let's start over". It clicked when NEHA sent an infographic (winding dotted timeline, big years, round pictures). Lesson: when two directions miss, ask for or wait for a reference picture. The earlier versions are in this branch's history. Reference art is never reused; the pictures are drawn in `art.js`.
- **One panel that shares a year and a state:** the *Road* (each dot is a year, sized by cases; nine stops) and the *Decades* grid (one tile per year in four story chapters) sit side by side and light up together. The *Map* opens over both, out of whatever was clicked, and folds back into it; a straight road strip underneath drags between years. Road and Decades were separate tabs at first; NEHA asked for them on one page after the first merge. Apricot shades on navy, Archivo Black.
- **"Users don't know how to navigate it":** a good transition is not a cue. Added a pulsing ring with a "Click a picture to see its map" label, a map badge on each picture, buttons that name their destination ("Next: 1954"), and "Stop 2 of 9". A second round ("make UI better for showing how to move to maps") replaced the view tabs with one pale button in a fixed place ("Open the 1954 map" / "Back to road and decades"), a hover card with a small map of that year, and the same click on every picture, dot and tile.
- **"Don't do your own calculations":** a national case rate worked out from Census populations was rejected. Rates are only the file's `case_rate`; the US view shows the highest state rate. Totals, averages and shares of `case_count` were kept.
- **"The values should change when a state is selected":** every number, sentence, dot and the summary follow the state.
- **"Space the KPI cards better":** four equal cards with the same three lines each (label, number, note), labels short enough never to wrap, lined up with the grid below.
- **Measure SVG paths once.** `getPointAtLength` on every render made year changes slow; the road's shape is cached per layout.
- **"A long table is less suited for Tableau":** a compact tile grid replaced a 95-row table, with a CSV download.
- **"Get it to fit in 1000 and 800":** the footer counts too. A page that scrolls inside a Tableau Web Page object looks broken, so on wide screens the body is a full-height column, the picture takes the height left over, credits are one line, and "About the data" opens over the page. Test at 980 x 760 as well, because Tableau adds padding.
- **A summary of what the data is belongs at the top.**
- **No data beyond the file's last year (2022).** Story points come from the Our World in Data article NEHA supplied, credited in the footer.
- Zeros for Mississippi (1937 to 1945) and Nevada (1940) are treated as missing reports. The file undercounts 1989 to 1991 against the CDC's final figures. Both are noted in the footer.
- **Credit line NEHA wants:** "Designed by Neha Sharma using Claude + Data Apps".
