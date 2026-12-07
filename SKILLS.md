# SKILLS.md: dashboard and visualisation guide

These are the house rules for every Makeover Monday app in this repo. They come from what worked on `weeks/2026-11-30-himalaya-deaths/` (see CLAUDE.md) and from established dataviz practice. `template/` already implements most of them, so start there.

---

## 1. Before drawing anything

1. **Find the one sentence.** Write the single finding a viewer should leave with, for example "Hired staff are lost at 1.6× the rate of the clients they support." Every view must serve that sentence or a question that follows from it.
2. **Name the human unit.** Decide what one mark is: a person, a trip, a product, a day. Draw that unit, not an abstraction of it, whenever the count allows. 1,106 people became 1,106 flowers.
3. **Pick a metaphor stage only if it carries meaning.** The Himalaya used mountains because altitude was a real axis. Don't add decoration whose x and y mean nothing, and drop it when the layout changes, as with the Timeline layout.
4. **List the questions** the owner asked and give each one a view. Then add one deeper "understanding" section for people who want detail.
5. **Check the data honestly.** Note gaps, under-recording and small denominators, and say so in the footer or a tooltip. For example: rates hidden below 30 members, and porters inflated by recording bias.

## 2. Layout: hero first, depth below

- **Masthead:** title, a one-line humane subtitle, and 4–5 KPI tiles at most.
- **One sticky filter toolbar** of compact dropdown pills (`Label  Value (count) ▾`), a "Clear all" link that appears only when something is filtered, and a theme toggle on the right.
- **The hero stage** runs full width and takes most of the first screen. The order inside it is:
  - Chart bar: layout toggle, "Colour by", and the legend.
  - The chart itself.
  - The dock: story button, play button, and year brush over a sparkline.
  - A one-line note about anything not drawn.
- **Insight sentence:** generated from the current filters, placed directly under the hero.
- **Understanding section:** a 2-column grid of supporting charts, each with a question as its title and a hint saying how to interact.
- **Footer:** source, definitions and caveats.
- **Legend position:** it lives next to the chart it explains, never in a far corner. It shows counts and supports hover-to-highlight and click-to-filter.
- **Responsive:** test at 1400×860, 1000×620 (Tableau panel) and 800×600. Filters may wrap to two rows below about 1,000 px.

## 3. Colour system: one hue per week, in shades

Every app uses **one hue, chosen to fit that week's dataset**. All colours are shades of that hue. Categories are never shown as different colours; they are different **lightness steps of the same hue**, tuned to the theme (dark or light).

**Choosing the hue.** Take it from the subject, so the colour itself says something:

| Dataset theme | Hue idea | HCL h / c |
|---|---|---|
| Remembrance, loss, mountains (Himalaya, week 1) | Marigold amber | 72 / 62 |
| Oceans, water, climate | Deep sea blue | 230 / 40 |
| Forests, farming, nature | Moss green | 140 / 40 |
| Coffee, food, earth | Roast brown | 55 / 35 |
| Health, care, blood | Rose crimson | 12 / 55 |
| Night, space, sleep | Dusk violet | 295 / 40 |

These are starting points. Pick what suits the story, avoid a hue with a strong conflicting meaning (for example cheerful green for a tragedy), and show the owner 2–4 candidates in a preview before committing (see below).

**Building the shades:**

- Lightness steps, generated in HCL from the one hue:
  - Dark theme: L = 90, 78, 67, 57, 47, 38.
  - Light theme: L = 26, 36, 46, 56, 66, 75.
  - Reduce chroma about 20% on the end steps. If a colour is out of gamut, lower chroma rather than shifting hue.
- **Category order means emphasis:**
  - The most important or largest category gets the shade with the most contrast: the lightest on dark, the darkest on light.
  - Order categories by meaning or size, never alphabetically.
  - Binary splits use steps 0 and 2.
  - Keep a colourable dimension to six categories or fewer. Group the rest into "Other".
  - Spread the steps when there are few categories: 3 categories use steps 0, 2, 4 and 4 use 0, 2, 3, 5. Adjacent steps are too close to tell apart on small marks.
- **Derive everything at runtime** from the hue as CSS variables:
  - `--accent`: L62 on dark, L48 on light.
  - `--zone-line` for the highlight band and trend line.
  - `--zone` (8% alpha), `--glow`, and `--flower-core` (near-white tint).
  - `--on-accent`: dark text when the accent's L is above 58.
- **Keep neutrals neutral:** backgrounds, cards, grid lines and stage art stay grey-blue. The hue is reserved for data and interaction.
- **Sequential measures** (decades, intensity) use the same hue from dim to bright.
- **Never rely on colour alone:** pair it with position, labels, legend counts and hover highlight. Shades of one hue make this mandatory.
- **Never hard-code hex colours in chart code.** Use `pal()`, `colorOfKey()` or the CSS variables, so one change to `CONFIG.hue` recolours the whole app.

**Preview before deciding.** Publish a comparison page with 2–4 hue candidates. For each, include dark and light hero screenshots, a crop of the supporting charts, and the six swatches. Recommend one, with the reason tied to the subject. The template accepts `?hue=NNN&chroma=NN` so candidates can be screenshotted without code changes.

## 4. Marks

- **People as flowers:** five pointed petals and a pale centre, about 5 px radius at rest. Give each a slight random rotation from a seeded RNG, and a hairline stroke for separation.
- **Unit marks for counts** (week 49 planes): each mark is a fixed number of units, chosen per view from 1, 2, 5, 10, 20, 25, 50, 100 so the tallest column has about 1,000 marks or fewer. Allocate marks by cumulative rounding within a column so column totals stay honest, and always state "Each plane is N flights" under the chart.
- **Bars:** rounded ends, value labels at the bar tips, and an "average" reference line. Break and annotate outliers (`68.69*`) instead of letting them flatten everything else.
- **Lines:** 2 px, with an end-of-line value label and no markers unless they are interactive.
- **Grids and heatmaps:** shade within each column when columns have different scales. Mark the leader (★).
- **Procedural art** (mountains, waves, terrain) must use a **seeded RNG**, so the shapes are stable across loads and screenshots.

## 5. Interactivity patterns

| Pattern | How we do it |
|---|---|
| **Crossfilter** | One state object `S`. Each chart scans rows with `pass(i, exclude)` so it ignores its own dimension. Re-render everything on change. |
| **Cascading filters** | Each dropdown lists only values that have rows under the *other* filters, with counts in the option label. The current value is kept even when its count is 0. |
| **Hover** | A tooltip with a title and a small table. Use humane labels such as "Lives lost", not field names. |
| **Pin** | Clicking a mark pins a detail card (the "memorial card"). Esc or clicking empty space unpins. |
| **Zoom** | Click a group (a summit) to animate a camera transform into it, with richer labels inside. Esc zooms out. |
| **Brush** | A year range brush on a per-year sparkline in the dock. Double-click clears it. |
| **Play** | Animates the year forward. Marks appear as their year arrives. |
| **Legend** | Hover highlights the category and dims the rest to about 15%. Click filters. |
| **Layout toggle** | Switches between the "metaphor" stage and an abstract stage (Timeline). The backdrop changes to suit. |
| **Table and CSV** | Every app offers "View the records" and a CSV download of the filtered rows. |
| **URL state** | Every piece of state is read from and written to the URL (`#hash`), so links, Tableau actions and tests can reproduce any view. |

Performance: keep the data columnar, do one pass per chart, and render marks with `<use href="#symbol">`. Up to roughly 5k SVG marks is fine. Beyond that, switch to canvas.

## 6. Storytelling approach

- **A guided story on first load:** 5–6 scenes, then hand over control ("Remember them", or "Now explore"). `?story=0` or any filter in the URL skips it.
- **Scene shape:** a short title, 1–2 sentences with **numbers computed live from the data**, and a highlight of the relevant marks with everything else dimmed. Segmented progress bars, with Next and Skip.
- **Arc:**
  1. The scale ("1,106 lives").
  2. Where it concentrates.
  3. The extreme condition.
  4. The surprising cause.
  5. The inequity.
  6. Your turn.
- **Story and playback share one dock.** Never build two separate story or timeline controls.
- **Insight sentence:** a generated sentence that reacts to the current filters, sitting under the hero.

## 7. Voice

- **Write about people, not data points:** "Lives lost", "people did not come home", "lost per 100 people", "Typical altitude". Not "Deaths", "Death rate" or "Median death altitude".
- **Avoid violent or sporting metaphors** for tragedies: no "killer", "takes the most", "toll" or "†".
- **Chart titles are questions:** "Who carries the greatest risk?", "What took them", "Where did they come from?".
- **Keep technical terms** only where they are the standard name, for example "death zone" for altitudes above 8,000 m.
- **Name the unsung:** where the data shows inequity (for example hired staff), say plainly who carries the cost.
- **Keep it short:** hints are one line, and tooltips use short labels.

## 8. Tableau embedding

- Host on GitHub Pages and embed through a **Web Page** object. The URL should be the full folder URL with a trailing slash.
- **Embed params:**
  - `view=hero` shows only the hero (masthead KPIs, filters, stage, dock).
  - `story=0` skips the story.
  - `bg=transparent` clears the page background.
  - Also `theme`, `hue`, and every filter.
- **Overlay recipe:**
  - Use a floating Web Page object inside a floating container with **Add Show/Hide Button**.
  - Recommended panel size is 900×560 or larger.
  - Drive it from sheets with **Go to URL** actions that target the Web Page object, for example `?story=0&view=hero&country=<Citizenship>`.
- **Gotchas:**
  - Tableau Desktop needs *Enable Web View* and *Enable JavaScript*.
  - Cloud and Server admins must allow web objects.
  - Transparency is respected in web viewers, not always in Desktop.
  - CSV download may be blocked in Desktop's browser.
- Copy `weeks/2026-11-30-himalaya-deaths/TABLEAU_OVERLAY.md` into each week's folder and adapt the parameter table.

## 9. Accessibility

- Text contrast is at least 4.5:1, and mark contrast against the stage at least 3:1. Check both themes for every palette.
- All controls are real `<button>`, `<select>` or `<label>` elements with visible `:focus-visible` rings in `--accent`. Esc closes cards and zoom.
- The SVG stage has an `aria-label` summarising what is drawn. The data table is the accessible equivalent of every chart.
- Respect `prefers-reduced-motion`: skip animations and drop-in transitions.
- Don't encode meaning by colour alone (see §3). Hover highlight, labels and counts carry it too.

## 10. Quality checklist before showing the owner

- [ ] No console errors at 1400×860, 1000×620 and 800×600, in both themes.
- [ ] Every filter combination you try shows a humane empty state, not a blank chart.
- [ ] Labels don't overlap (check zoomed states and the longest names).
- [ ] The story runs end to end, and numbers in the scenes match the KPIs.
- [ ] `?view=hero&story=0` looks right at 1000×620.
- [ ] Asset version (`?v=N`) bumped.
- [ ] Preview artifact republished, with screenshots attached when asking for a decision.
