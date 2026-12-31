# Using "Measles: The Long Road" in Tableau

Add a **Web Page** object with this address (keep the slash at the end):

`https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-28-measles/`

The whole page fits a 1000 x 800 dashboard with no scrolling, sources and credit included. It also fits when Tableau's padding makes the object a little smaller (checked at 980 x 760).
If your dashboard already has its own title, add `?view=hero` to hide the page's title, summary, sources and credit. In that case, credit the sources on the dashboard.

| Parameter | Values | What it does |
|---|---|---|
| `view` | `hero` | Only the story, picture and buttons |
| `year` | `1928` to `2022` | Opens at that year |
| `tab` | `map` | Opens on the map instead of the road and decades |
| `state` | A state name, e.g. `Ohio` | Shows that state |
| `measure` | `cases`, `rate` | Counts or case rates |
| `bg` | `transparent` | Clears the page background |
| `motion` | `0` | Turns off the pulse and the map zoom |

**Drive it from a sheet:** add a *Go to URL* action that targets the Web Page object, for example
`.../weeks/2026-12-28-measles/?tab=map&year=<Year>&state=<State>`

**Good to know:** Tableau Cloud and Server admins must allow web objects.
