# Using "The Flames That Went Still" in Tableau

Add a **Web Page** object with this address (keep the slash before `?`):

`https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-28-measles/?view=hero`

It fits a 1000 x 800 dashboard without scrolling. `view=hero` hides the extra findings and the footer.

| Parameter | Values | What it does |
|---|---|---|
| `view` | `hero` | Only the headline, picture and buttons |
| `scene` | `1` to `5` | Opens at that step |
| `state` | A state name, e.g. `Ohio` | Shows that state |
| `theme` | `light`, `dark` | Page theme |
| `bg` | `transparent` | Clears the page background |
| `motion` | `0` | Holds the flame completely still |

**Drive it from a sheet:** add a *Go to URL* action that targets the Web Page object, for example
`.../weeks/2026-12-28-measles/?view=hero&state=<State>`

**Good to know:** Tableau Cloud and Server admins must allow web objects.
