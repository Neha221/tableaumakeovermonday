# The Ones We Lost Along the Way: lives lost in the Himalaya

A static D3 web app exploring 1,106 deaths among 76,519 expedition members on Nepal Himalayan peaks (1905–2019).
Built for GitHub Pages and for embedding as a **Web Page** object in a Tableau dashboard.

## Views
- **Guided story** plays on first load (6 scenes; skip any time, replay with “Watch the story”). Add `?story=0` to the URL to open straight into explore mode; any filter in the URL also skips it.
- **Peak zoom**: click a summit to fly into that mountain (Everest shows its South Col camps); Esc or “All peaks” zooms out. Click any dot to pin its memorial card.
- **At what height do people die?** Every death plotted at its altitude on stylised mountains whose summits sit at true heights (or on a timeline), with a marginal altitude histogram and the 8,000 m death zone. Colour by role, cause, hired, season or decade. Hover the histogram to light up an altitude band.
- **Does your role decide your odds?** Deaths and deaths per 100 members by role group, hired vs not hired, and a drill into job titles when one role is selected.
- **Trend** Deaths per year (brush to filter years, double-click to clear) and a 5-year rolling death rate.
- **Which country leads each role?** Country × role grid (deaths, members or death rate) with the leader starred.
- **How did they die?** Causes with median altitude and IQR.
- Play button animates through the years. Data table and CSV download of the filtered deaths.

## Deploy on GitHub Pages
Commit this folder to the repo (root or `/docs`), then Settings → Pages → Deploy from branch.

## Embed in Tableau
**Using it as a floating overlay on top of a dashboard (with a Show/Hide button and URL actions)? See [TABLEAU_OVERLAY.md](TABLEAU_OVERLAY.md).**

Overlay-friendly options: `?story=0&view=hero` shows only the mountain view, and `bg=transparent` drops the page background.

Add a **Web Page** object pointing at the Pages URL. Filters can be passed in the URL, so Tableau URL actions can drive the app:

```
https://<user>.github.io/<repo>/?country=<Citizenship>&years=1990-2019&role=Climber&hired=1&season=Spring&peak=Everest&cause=Avalanche&color=cause&layout=year&measure=rate&theme=light
```
`role` accepts names (Climber, Leadership, Hired HA staff, Hired support, Doctors & media, Other) or indexes 0–5, comma-separated.

## Data
`data/members.json` is built from the `.tdsx` (members.csv + peaks.csv) by `data/prep.py`:
`python3 data/prep.py <folder with the CSVs> data/members.json`.
524 raw expedition-role labels are grouped into 6 role families in `prep.py`.
Caveat: porters and base-camp staff are usually only recorded when an incident happens, so their death rate is heavily inflated.

Source: The Himalayan Database (via TidyTuesday).
