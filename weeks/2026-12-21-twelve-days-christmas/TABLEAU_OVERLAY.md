# Using "78 Gifts on the Tree" in a Tableau dashboard

The app is a normal web page, so Tableau shows it through a **Web Page** object (Dashboard → Objects → Web Page). It is sized for a 1000 × 800 object: the tree and its dock fit the window with no scrolling.

App URL (GitHub Pages):

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-21-twelve-days-christmas/
```

Recommended for a dashboard object:

```
https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-21-twelve-days-christmas/?view=hero
```

## URL parameters

| Parameter | What it does |
|---|---|
| `view=hero` | Title, totals, the tree and the dock only (hides the charts and table below). |
| `story=0` | Hides the story button. |
| `scene=1` … `scene=7` | Opens the story at that scene. |
| `mode=song` | Counts every verse of the song (364 gifts, $223,603) instead of one set of each gift. |
| `day=1` … `day=12` | Shows the tree up to that day. |
| `gift=1` … `gift=12` | Opens the card for that day's gift. |
| `theme=light` | Light page (the default is dark). |
| `bg=transparent` | No page background, for floating over a dashboard. |
| `hue=NNN&chroma=NN` | Tries another single hue (the default is cranberry, `hue=18&chroma=58`). |

## Driving it from Tableau

Use a **Go to URL** action with the Web Page object as the target, for example
`https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-21-twelve-days-christmas/?view=hero&gift=<Day>`
on a sheet that has the `Day` field, so clicking a day in Tableau opens that gift's card on the tree.

For a floating overlay, place the Web Page object as Floating, put it in a container and add a Show/Hide button to the container.
