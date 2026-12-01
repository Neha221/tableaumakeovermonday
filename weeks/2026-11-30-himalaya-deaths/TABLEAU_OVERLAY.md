# Using the Himalaya deaths app as an overlay on a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object. An overlay is a *floating* Web Page object that sits on top of your dashboard. You can toggle it with a Show/Hide button, and your dashboard's own actions can drive it.

App URL (GitHub Pages). The older address `https://neha221.github.io/tableaumakeovermonday/himalaya-deaths/` still works: it forwards here and keeps any URL parameters.

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-11-30-himalaya-deaths/
```

## 1. Pick the URL for the overlay

Add URL parameters to choose what the overlay shows. Recommended starting point:

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-11-30-himalaya-deaths/?story=0&view=hero
```

| Parameter | What it does |
|---|---|
| `story=0` | Skips the intro story so the overlay opens straight into the explorer. Leave it out if you want the story to play when the overlay opens. |
| `view=hero` | Shows only the mountain view: KPIs, filters, mountain and timeline dock. The page title and the "Understanding the loss" charts are hidden. This is best for overlays. |
| `theme=light` | Light theme, to match a light dashboard (the default is dark). |
| `bg=transparent` | Removes the page background so the dashboard can show through behind the mountain. See the note in step 5. |
| `palette=rhododendron` | Colour family. The default is `marigold`; also `rhododendron`, `glacier`, `dusk`, or `classic` for the original multi-colour palette. |
| `layout=year` | Opens in the Timeline layout instead of Mountains. |
| `color=role` / `cause` / `hired` / `season` / `decade` | Sets what the flowers are coloured by. |
| `years=1990-2019` | Year range. |
| `role=Climber` | Role filter. Also accepts `Leadership`, `Hired HA staff`, `Hired support`, `Doctors & media`, `Other`, or `0`–`5`, comma-separated. |
| `hired=1` / `hired=0` | Hired staff only, or not-hired only. |
| `season=Spring` | Season filter. |
| `country=Nepal` | Citizenship filter. |
| `peak=Everest` | Peak filter. In the Mountains layout this zooms into that peak. |
| `cause=Avalanche` | Cause filter: `Avalanche`, `Fall`, `Altitude sickness (AMS)`, `Exposure, illness & exhaustion`, `Crevasse, ice & rockfall`, `Disappeared / other`. |
| `measure=rate` | Measure for the country grid (only used when `view=hero` is off). |

Any filter in the URL also skips the story automatically.

## 2. Add the floating Web Page object

1. Open your dashboard in Tableau Desktop (or in web authoring on Tableau Cloud or Server).
2. In the **Objects** pane, hold **Shift** and drag **Web Page** onto the dashboard. Alternatively, select **Floating** at the bottom of the Objects pane before you drag, so the object floats.
3. Paste the URL from step 1 and click **OK**.
4. In the **Layout** pane, set its position and size. Recommended sizes:
   - **Full overlay:** cover the whole dashboard, for example x = 0, y = 0, w = dashboard width, h = dashboard height.
   - **Panel overlay:** at least **900 × 560 px**. The app works down to about 760 × 520, but the filters wrap onto two rows below roughly 1,000 px wide.
5. Give it a clear name in the Item hierarchy (for example *Himalaya overlay*), so it's easy to find later.

## 3. Make it toggle on and off (Show/Hide button)

1. Drag a **Vertical** container onto the dashboard as **Floating**, using the same position and size as the overlay.
2. Drag the Web Page object into that container. In the Item hierarchy it should sit inside the container.
3. Select the container, open its drop-down menu ▾ and choose **Add Show/Hide Button**.
4. Style the button. In **Edit Button…** choose *Text button*, for example "Show mountain" / "Hide mountain", or use an image of a mountain.
5. Choose whether the overlay starts hidden or shown when you publish, then save. In Desktop, use **Alt/Option + click** on the button to toggle it while authoring.

## 4. Drive the overlay from your dashboard (optional)

You can make a click on a mark in your Tableau sheets filter the overlay:

1. **Dashboard → Actions → Add Action → Go to URL…**
2. **Source:** your sheet(s). **Run action on:** Select.
3. **URL:** the app URL with the clicked field inserted, for example:
   ```
   https://neha221.github.io/tableaumakeovermonday/weeks/2026-11-30-himalaya-deaths/?story=0&view=hero&country=<Citizenship>
   ```
   Use **Insert ▸** to add fields such as `<Peak Name>`, `<Season>` or `<Year>`. Field values must match the app's names: country names as in the data (`Nepal`, `USA`, `S Korea`, …) and peak names (`Everest`, `Ama Dablam`, …).
4. **URL Target:** *Web Page Object* → choose the overlay object.
5. Leave **URL Encode Data Values** checked.

## 5. Notes and gotchas

- **Web Page objects must be allowed.**
  - In Tableau Desktop, go to *Help ▸ Settings and Performance ▸ Set Dashboard Web View Security* and make sure **Enable Web View** and **Enable JavaScript** are on.
  - On Tableau Cloud or Server, the site admin must allow Web Page objects on dashboards. If the overlay shows a blank box, check this first.
  - Tableau Public also supports Web Page objects for `https://` URLs.
- **Transparent background:** `bg=transparent` makes the app's own page background clear. Whether your dashboard actually shows through depends on where you view it. Tableau Desktop's embedded browser usually paints the object white or the object's own background, while web viewers on Cloud, Server or Public generally respect it. Test where your audience will view it. If it doesn't show through, set the Web Page object's **Background** to match your dashboard and leave `bg=transparent` off.
- **Interactions inside the overlay** (hover cards, click a summit to zoom, drag the year range, play) all work inside the Web Page object. Esc zooms back out or closes a pinned card, once the overlay has keyboard focus.
- **CSV download** depends on the browser. It works in web viewers but may be blocked inside Tableau Desktop's embedded browser.
- **Performance:** the app loads one ~2.3 MB JSON file. GitHub Pages compresses it to about 190 KB, so the overlay usually appears in under a second.
- **Updating the app:** pushes to `main` update the overlay automatically. Viewers may need to refresh, because GitHub Pages caches files for about 10 minutes.
