# Challenge (7 Dec 2026): The Integrity Exchange, Corruption Perceptions Index 2020

NEHA's first Tableau Public viz, ["Analysis of Global Corruption Perception Index 2020"](https://public.tableau.com/app/profile/neha.sharma.datastoryteller/viz/AnalysisofGlobalPerceptionIndex2020/2020CorruptionPreceptionIndex20202), rebuilt as a data app. Not a Makeover Monday week: it is the "turn your first viz into a data app" challenge, filed under the date it was built.

Live: https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/

- **Hero: a trading-floor board** (always a dark screen, terminal-green phosphor):
  - *Ticker tape* of every country's score and its move since the previous year (pauses on hover).
  - *Leaderboard* with tabs (Highest, Lowest, Risers, Fallers, A–Z), rank, symbol (ISO3), grade, score, change, and an eight-year sparkline. Pages flip every 8 s; hover pauses.
  - *Quote panel*: the hovered or pinned country (or the world/region average) with its price, moves, rank, region rank, grade, high/low, 90% likely range, and a **candlestick chart** 2012–2020 (open = previous year, close = this year, wick = 90% range, dashed region average).
- **Grades** AAA–C are the app's shorthand for score bands (80+, 65+, 50+, 35+, 25+, below 25), not credit ratings.
- **One dock**: story (6 scenes), play 2012→2020, click a year, drag across years to compare (switches to Risers).
- **Supporting charts** (from the original viz): top 10 and bottom 10, regional averages with every country, biggest rises and falls, regional averages over time. Table and CSV.
- **Colour**: one hue (`CONFIG.hue`, terminal green h148 c44).
- World/region quotes are chain-linked through countries scored in both years, so the changing set of scored countries doesn't create false jumps.

## Rebuild the data

```bash
python data/prep.py   # reads data/source/, writes data/cpi.json
```

`data/source/cpi_ti_fsolt.csv` is Transparency International's CPI (scores and standard errors) as compiled by github.com/fsolt/transparency-international-cpi. TI's six regions are assigned in `prep.py` (counts match TI's 2020 report: 31 / 32 / 31 / 18 / 19 / 49). `tile-grid-map.json` is only used for ISO3 codes (it drove the first, glass-map version).

See `TABLEAU_OVERLAY.md` for embedding and URL parameters.
