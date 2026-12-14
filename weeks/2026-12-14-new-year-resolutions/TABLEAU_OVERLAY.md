# Using "The Start Line: 5,002 Promises for a New Year" as an overlay on a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object. An overlay is a *floating* Web Page object that sits on top of your dashboard. You can toggle it with a Show/Hide button, and your dashboard's own actions can drive it.

App URL (GitHub Pages):

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-14-new-year-resolutions/
```

## 1. Pick the URL for the overlay

Recommended starting point:

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-14-new-year-resolutions/?story=0&view=hero
```

| Parameter | What it does |
|---|---|
| `story=0` | Skips the trailer story. The countdown still plays once (grains fly into the four region digits day by day, then the year glows). Leave it out to play the full trailer when the overlay opens. |
| `anim=0` | Shows the finished, glowing year straight away, with no fly-in. |
| `view=hero` | Shows only the filters, the 2015 stage and the dock. The stage grows to fill the panel height. Best for overlays. |
| `color=region` / `color=gender` | Colours grains (and the charts) by region or by women/men instead of by type (`color=type`, the default). |
| `palette=mono` | Shades of one hue instead of this week's six firework hues. |
| `days=31dec` / `days=29dec-1jan` | Day or day range, written as day + month (`21dec` … `2jan`). |
| `type=Humour` | Type of promise: `Personal growth`, `Humour`, `Health & fitness`, `Work, money & learning`, `Fun & leisure`, `Family, friends & giving`. |
| `cat=Finance` | Source category, for example `Career`, `Finance`, `Education & training`, `Giving back`. |
| `region=South` | `West`, `Midwest`, `South`, `Northeast`. |
| `state=TX` | Two-letter state code (DC included). |
| `gender=Women` | `Women` or `Men`. |
| `theme=light` | Light theme for the page around the stage. The stage itself is always a dark cinema screen. |
| `bg=transparent` | Removes the page background. See the note in step 5. |
| `hue=32&chroma=62` | Overrides the week's single hue (for previews or matching a dashboard). |

Any filter, day or colour in the URL also skips the trailer story automatically. The page shows no filter controls (NEHA kept only the headline, the fireworks and the story), so URL parameters are the way to filter it from a dashboard.

## 2. Add the floating Web Page object

1. In the **Objects** pane, hold **Shift** and drag **Web Page** onto the dashboard (or select **Floating** first).
2. Paste the URL from step 1 and click **OK**.
3. In the **Layout** pane, size it. Recommended: **1000 × 800 px**. The page fits itself to the object with no scrolling: the headline, the trailer banner and the controls keep their size and the fireworks screen takes the rest of the height. With `view=hero` the headline and source line are dropped and the screen grows. Below about 560 px tall the page scrolls instead.
4. Name it in the Item hierarchy, for example *Promises overlay*.

## 3. Make it toggle on and off (Show/Hide button)

1. Drag a floating **Vertical** container with the same position and size as the overlay.
2. Drag the Web Page object into it.
3. Container menu ▾ → **Add Show/Hide Button**, and style it ("Show the year" / "Hide the year").
4. Choose whether it starts hidden, then save. In Desktop, **Alt/Option + click** toggles it while authoring.

## 4. Drive the overlay from your dashboard (optional)

1. **Dashboard → Actions → Add Action → Go to URL…**
2. **Source:** your sheet(s). **Run action on:** Select.
3. **URL**, for example:
   ```
   https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-14-new-year-resolutions/?story=0&view=hero&region=<Tweet Region>
   ```
   or `&state=<Tweet State>` from a map, or `&gender=<Gender>`. Region and state values match the source columns. For categories, use `cat=` with the app's names (see the table).
4. **URL Target:** *Web Page Object* → the overlay object. Keep **URL Encode Data Values** checked.

## 5. Notes and gotchas

- **Web Page objects must be allowed:** in Desktop, *Help ▸ Settings and Performance ▸ Set Dashboard Web View Security* → **Enable Web View** and **Enable JavaScript**. On Cloud or Server the site admin must allow web objects.
- **Transparent background** is respected in web viewers (Cloud, Server, Public) but often not in Desktop. If it doesn't show through, set the object's Background to match your dashboard instead.
- **Interactions** all work in the object: scroll or pinch to zoom, drag to pan, the + / − / ⤢ buttons, hover a grain to read the promise, click to pin it, drag or click days in the dock, play the countdown. Esc closes a pinned card or the story.
- **The glow** uses canvas blur filters. Older embedded browsers without them still show the grains, only without the bloom.
- **CSV download** may be blocked inside Desktop's embedded browser.
- **Size:** one 540 KB JSON file (about 165 KB gzipped) with every promise's text, so the overlay needs a moment on slow connections.
- **Updating:** pushes to `main` update the overlay; GitHub Pages caches for about 10 minutes, so refresh if nothing changed.
