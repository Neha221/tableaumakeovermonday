# Using "The Flames That Went Still" in Tableau

Add a **Web Page** object with this address (keep the slash before `?`):

`https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-28-measles/?view=hero`

It fits a 1000 x 800 dashboard without scrolling. `view=hero` hides the data desk charts below the TV screen.

| Parameter | Values | What it does |
|---|---|---|
| `view` | `hero` | Only the title, filters, TV screen and dock |
| `story` | `0` | Skips the TV report and opens in explore mode |
| `scene` | `1` to `10` | Starts the report at that segment |
| `layout` | `flames`, `map`, `line` | Picture on screen |
| `region` | `Northeast`, `Midwest`, `South`, `West` | Region filter |
| `state` | A state name, e.g. `Ohio` | State filter |
| `year` | `1928` to `2022` | Year shown |
| `theme` | `light`, `dark` | Page theme (the TV screen is always dark) |
| `palette` | `mono` | Shades of one rose instead of fire and ice |
| `bg` | `transparent` | Clears the page background |
| `motion` | `0` | Holds the flames still and removes the transitions |

**Drive it from a sheet:** add a *Go to URL* action that targets the Web Page object, for example
`.../weeks/2026-12-28-measles/?view=hero&story=0&state=<State>`

**Good to know:** the voice button uses the browser's own speech, so it may be missing in Tableau Desktop. CSV download may also be blocked there. Tableau Cloud and Server admins must allow web objects.
