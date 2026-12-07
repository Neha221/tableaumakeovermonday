# Using "When the Sky Went Quiet" as an overlay on a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object. An overlay is a *floating* Web Page object that sits on top of your dashboard. You can toggle it with a Show/Hide button, and your dashboard's own actions can drive it.

App URL (GitHub Pages):

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/
```

## 1. Pick the URL for the overlay

Recommended starting point:

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/?story=0&view=hero
```

| Parameter | What it does |
|---|---|
| `story=0` | Skips the intro story. Leave it out if you want the story to play when the overlay opens. |
| `view=hero` | Shows only the KPIs, filters, the main chart and the day dock. The hero grows to fill the panel height. Best for overlays. |
| `theme=light` | Light theme (the default is dark). |
| `bg=transparent` | Removes the page background. See the note in step 5. |
| `hue=250&chroma=40` | Overrides the week's single hue (for previews or matching a dashboard). |
| `layout=scatter` | Opens on "Late or cancelled" (share delayed vs share cancelled) instead of "The wall". |
| `layout=board` | Opens the split-flap **Departures board**: one row per airline (or airport) per day for the chosen days, pages turning every few seconds. |
| `board=dep` / `board=arr` | Board lists departing or arriving airports instead of airlines. |
| `measure=dl` | The wall counts delayed flights instead of cancelled ones. |
| `color=region` | Colours by home region instead of airline type (`color=type`, the default). |
| `days=13` / `days=13-14` / `days=fri` | Day or day range, by day of the month (11–14) or weekday. One day on the wall shows that day's airlines. |
| `region=United States` | Home region: `United States`, `Canada`, `Latin America & Caribbean`, `Europe`, `Asia & Pacific`, `Middle East, Africa & other`. |
| `type=Regional & commuter` | Airline type: `Network airline`, `Low-cost airline`, `Regional & commuter`. |
| `airline=Southwest` | Airline, spelled as in the data (`American Airlines`, `Delta Air Lines`, `United`, `SkyWest`, …). |
| `airports=arriving` | The airport chart lists arriving instead of departing flights (full page only). |

Any filter, day or layout in the URL also skips the story automatically.

## 2. Add the floating Web Page object

1. In the **Objects** pane, hold **Shift** and drag **Web Page** onto the dashboard (or select **Floating** first).
2. Paste the URL from step 1 and click **OK**.
3. In the **Layout** pane, size it. Recommended: **1000 × 620 px** or larger. It works down to about 800 × 560; the filters wrap onto two rows below roughly 1,000 px wide.
4. Name it in the Item hierarchy, for example *Flights overlay*.

## 3. Make it toggle on and off (Show/Hide button)

1. Drag a floating **Vertical** container with the same position and size as the overlay.
2. Drag the Web Page object into it.
3. Container menu ▾ → **Add Show/Hide Button**, and style it ("Show flights" / "Hide flights").
4. Choose whether it starts hidden, then save. In Desktop, **Alt/Option + click** toggles it while authoring.

## 4. Drive the overlay from your dashboard (optional)

1. **Dashboard → Actions → Add Action → Go to URL…**
2. **Source:** your sheet(s). **Run action on:** Select.
3. **URL**, for example:
   ```
   https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/?story=0&view=hero&airline=<Airline>
   ```
   or, from a date axis, `&days=<DAY(Date)>`. Airline values must match the app's names (they are the source workbook's names).
4. **URL Target:** *Web Page Object* → the overlay object. Keep **URL Encode Data Values** checked.

## 5. Notes and gotchas

- **Web Page objects must be allowed:** in Desktop, *Help ▸ Settings and Performance ▸ Set Dashboard Web View Security* → **Enable Web View** and **Enable JavaScript**. On Cloud or Server the site admin must allow web objects.
- **Transparent background** is respected in web viewers (Cloud, Server, Public) but often not in Desktop. If it doesn't show through, set the object's Background to match your dashboard instead.
- **Interactions** (hover a plane, click to pin, click a day's name to see its airlines, drag or click days in the dock, play) all work in the object. Esc closes a pinned card or returns to all days once the overlay has focus.
- **CSV download** may be blocked inside Desktop's embedded browser.
- **Size:** one 35 KB JSON file, so the overlay appears almost instantly.
- **Updating:** pushes to `main` update the overlay; GitHub Pages caches for about 10 minutes, so refresh if nothing changed.
