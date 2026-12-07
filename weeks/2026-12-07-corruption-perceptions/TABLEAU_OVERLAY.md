# Using "The Integrity Exchange" as an overlay on a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object, floating on top of your dashboard, toggled with a Show/Hide button and driven by your dashboard's actions.

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/
```

## 1. Pick the URL

Recommended: `…/weeks/2026-12-07-corruption-perceptions/?story=0&view=hero`

| Parameter | What it does |
|---|---|
| `story=0` | Skips the intro story. |
| `view=hero` | Only the summary board, filters, trading board and year dock. The board grows to fill the panel. |
| `theme=light` | Light page (the trading board and summary board stay dark screens). |
| `bg=transparent` | Removes the page background. |
| `hue=148&chroma=44` | Overrides the single hue. |
| `country=DNK` | Charts a country in the quote panel, by ISO3 code or name. |
| `region=weeu` | Filters to a region: `weeu`, `ame`, `ap`, `mena`, `eca`, `ssa` (or the full name). |
| `band=bb` | Grade: `aaa`, `aa`, `a`, `bb`, `b`, `c` (the old `crystal` … `opaque` names still work). |
| `year=2016` | Year shown (2012–2020, default 2020). |
| `board=up` | Board tab: `top` (default), `bottom`, `up` (risers), `down` (fallers), `az`. `measure=change` still works and means `board=up`. |
| `base=2016` | First year for change (default 2012). |

Any of these in the URL also skips the story.

## 2. Add the floating Web Page object

Shift-drag **Web Page** onto the dashboard, paste the URL, and size it **1000 × 620 px** or larger (works down to about 800 × 560).

## 3. Show/Hide

Put it in a floating container → container menu ▾ → **Add Show/Hide Button**.

## 4. Drive it from a sheet

**Dashboard → Actions → Add Action → Go to URL…**, source: your map or bar sheet, URL:

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/?story=0&view=hero&country=<ISO3>
```

(or `&region=<Region>` with the full region name). **URL Target:** Web Page Object → the overlay.

## 5. Notes

- Desktop needs *Enable Web View* and *Enable JavaScript*; Cloud/Server admins must allow web objects.
- Transparency is respected in web viewers, not always in Desktop.
- CSV download may be blocked in Desktop's embedded browser.
- One 15 KB JSON file, so it loads instantly. Pages caches for about 10 minutes after a push.
