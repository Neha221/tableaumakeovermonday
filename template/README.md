# Makeover Monday starter template

A working, static D3 app that already follows [SKILLS.md](../SKILLS.md). It includes:

- a one-hue colour system: set the week's hue in `CONFIG.hue`, and every colour is a shade of it (preview others with `?hue=`)
- dark and light themes
- a hero stage of flower marks
- legend hover-highlight and click-to-filter
- cascading filter pills
- one dock that holds the story button, play button and year brush
- a guided story with numbers computed from the data
- a pinned record card
- count and rate bars, and a stacked trend
- a records table and CSV download
- URL state, and embed modes (`view=hero`, `bg=transparent`, `story=0`)

It runs on a synthetic demo dataset, so you can see everything before plugging in real data.

## Start a new week

```bash
cp -r template weeks/2026-12-07-coffee-prices    # weeks/<YYYY-MM-DD of that Monday>-<slug>
cd weeks/2026-12-07-coffee-prices
python data/prep.py path/to/rows.csv --year Year --value Price --flag Event \
    --dim region=Region --dim type=Type          # writes data/data.json
python -m http.server 8000                       # open http://localhost:8000
```

## What to change

1. **`CONFIG` at the top of `app.js`:**
   - **`hue`**: the one hue that fits this dataset's theme (SKILLS.md §3)
   - title, subtitle, unit words, event wording and value label/format
   - the `dims` list (one filter pill each; `color: true` adds it to "Colour by")
   - footer source and caveats
   - the `story` scenes
2. **`renderHero()`:** replace the default year × value field with the week's concept. Keep the conventions:
   - draw from `scan(null, …)`
   - colour with `colorOf(i)`
   - dim via `highlight()`
   - open the pinned card on click
   - use a seeded `rng()` for anything procedural
3. **Supporting charts:** add question-titled `.panel` cards in `index.html` and `render*()` functions that respect `pass(i, exclude)`. Call them from `renderAll()`.
4. **`data/prep.py`:** group raw categories into 4–8 meaningful buckets before writing JSON. Keep the output columnar.
5. **Before shipping:**
   - bump `?v=` on `app.js` and `style.css` in `index.html`
   - copy and adapt `../weeks/2026-11-30-himalaya-deaths/TABLEAU_OVERLAY.md`, and add the week to the root `index.html` and `README.md`
   - run the QA checklist in SKILLS.md §10

The reference build with more advanced patterns (camera zoom, procedural mountains, memorial card, insight sentence) is `../weeks/2026-11-30-himalaya-deaths/`.
