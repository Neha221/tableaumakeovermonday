# Week 49 (7 Dec 2026): When the Sky Went Quiet

FlightAware delays and cancellations for 11–14 November 2026, the days around the nationwide US ground stop on Friday 13 November.

Live: https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/

- **The wall** (default): four day columns of plane marks, each plane a fixed number of flights (10 cancelled flights with no filters). Click a day's name to see that day's airlines side by side.
- **Late or cancelled**: each airline-day placed by share of flights delayed vs share cancelled, sized by flights; lines follow the largest airlines from day to day.
- **Departures board**: a split-flap airport screen listing each airline (or departing/arriving airport) per day for the chosen days, most cancelled first; pages turn on their own and pause on hover.
- One dock: story (6 scenes), play, and a day brush.
- Supporting charts: worldwide totals by day (US vs elsewhere), hardest-hit airlines, share cancelled for the largest airlines by day, and the busiest airports (departing / arriving).
- Colour: one hue (`CONFIG.hue` in `app.js`), categories as lightness steps of it.

## Rebuild the data

```bash
python data/prep.py            # reads data/source/airline-delays-flightaware.xlsx, writes data/flights.json
```

Home regions and airline types are assigned by hand in `prep.py`.

## Caveats

The airline and airport sheets hold only each day's 100 with the most cancellations, so delay counts per airline are incomplete; the worldwide totals come from the Aggregates sheet. Flights per airline are estimated from the reported (rounded) shares.

See `TABLEAU_OVERLAY.md` for embedding and URL parameters.
