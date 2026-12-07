# Week 49 (7 Dec 2026): Grounded & Delayed: Four Days of Global Flight Disruptions

FlightAware delays and cancellations for 11–14 November 2026, the days around the nationwide US ground stop on Friday 13 November.

Live: https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/

- **Departures board** (the only main view): a split-flap airport screen listing each airline, or each departing/arriving airport, per day for the chosen days, most first. Pages turn on their own and pause on hover; airline names are shaded by type or region.
- KPI cards are uniform split-flap tiles that flip when the numbers change.
- Tooltips carry small charts: the day-by-day bars for an airline or airport, its flights split into cancelled / late / on time, and for each day in the dock the US share and the five airlines with the most.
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
