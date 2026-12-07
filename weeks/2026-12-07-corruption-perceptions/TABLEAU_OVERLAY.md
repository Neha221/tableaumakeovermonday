# Using "Through the Glass" as an overlay on a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object, floating on top of your dashboard, toggled with a Show/Hide button and driven by your dashboard's actions.

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/
```

## 1. Pick the URL

Recommended: `…/weeks/2026-12-07-corruption-perceptions/?story=0&view=hero`

| Parameter | What it does |
|---|---|
| `story=0` | Skips the intro story. |
| `view=hero` | Only the summary board, filters, glass map and year dock. The map grows to fill the panel. |
| `theme=light` | Light page (the map and summary board stay dark glass). |
| `bg=transparent` | Removes the page background. |
| `hue=192&chroma=34` | Overrides the single hue. |
| `country=DNK` | Pins a country's card, by ISO3 code or name. |
| `region=weeu` | Zooms into a region: `weeu`, `ame`, `ap`, `mena`, `eca`, `ssa` (or the full name). |
| `band=frosted` | Clarity band: `crystal`, `clear`, `hazy`, `frosted`, `clouded`, `opaque`. |
| `year=2016` | Year shown (2012–2020, default 2020). |
| `measure=change&base=2012` | Shows points changed from `base` to `year`. |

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
