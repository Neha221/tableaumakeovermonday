# Challenge (7 Dec 2026): Through the Glass, Corruption Perceptions Index 2020

NEHA's first Tableau Public viz, ["Analysis of Global Corruption Perception Index 2020"](https://public.tableau.com/app/profile/neha.sharma.datastoryteller/viz/AnalysisofGlobalPerceptionIndex2020/2020CorruptionPreceptionIndex20202), rebuilt as a data app. Not a Makeover Monday week: it is the "turn your first viz into a data app" challenge, filed under the date it was built.

Live: https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/

- **Hero: a wall of glass.** 180 countries as hexagonal glass panes on a world tile grid. The clearer and brighter the pane, the cleaner its public sector is seen to be; low scores are frosted and cracked, the cleanest glow. Labels show ISO3 and score.
- **Score / Change**: Change shows points gained or lost between two years (default 2012 → 2020), with glowing panes for the biggest rises and cracked ones for falls.
- **Region zoom**: choosing a region (filter, region chart or trend line) animates the camera into its panes.
- **Glass card**: hover for rank, region rank, vs region average and a 2012–2020 sparkline; click (or Find) to pin a card with the 90% likely range.
- **One dock**: story (6 scenes), play (scores clear and cloud year by year, 2012–2020), click a year, drag across years to compare.
- **Supporting charts** (from the original viz): top 10 and bottom 10, regional averages with every country, biggest rises and falls, regional averages over time. Table and CSV.
- **Colour**: one hue (`CONFIG.hue`, sea glass h192 c34), shades from clouded to crystal clear.

## Rebuild the data

```bash
python data/prep.py   # reads data/source/, writes data/cpi.json
```

`data/source/cpi_ti_fsolt.csv` is Transparency International's CPI as compiled by github.com/fsolt/transparency-international-cpi; `data/source/tile-grid-map.json` is the World Tile Grid Map (Jon Schwabish, JSON by mustafasaifee42). TI's six regions are assigned in `prep.py` (counts match TI's 2020 report: 31 / 32 / 31 / 18 / 19 / 49).

See `TABLEAU_OVERLAY.md` for embedding and URL parameters.
