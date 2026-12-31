"""Rebuild measles.json from source/measles.csv (US reported measles cases by state and year).

Columnar output, 1928-2022: `cases` and `rate` (per 100,000) are state x year matrices, null where nothing was reported.
The view starts in 1928: before that only some states reported, and the national total jumps from 134k (1927) to 615k (1928).
DC and Puerto Rico have no rate in the source; the other territories have only a few years.
Rates are the source's own case_rate values; nothing is estimated.
Usage: python3 prep.py
"""
import csv, json
from pathlib import Path

HERE = Path(__file__).parent
Y0, Y1 = 1928, 2022
REGION = {
    "Northeast": "Connecticut CT|Maine ME|Massachusetts MA|New Hampshire NH|Rhode Island RI|Vermont VT|New Jersey NJ|New York NY|Pennsylvania PA",
    "Midwest": "Illinois IL|Indiana IN|Michigan MI|Ohio OH|Wisconsin WI|Iowa IA|Kansas KS|Minnesota MN|Missouri MO|Nebraska NE|North Dakota ND|South Dakota SD",
    "South": "Delaware DE|Florida FL|Georgia GA|Maryland MD|North Carolina NC|South Carolina SC|Virginia VA|West Virginia WV|Alabama AL|Kentucky KY|Mississippi MS|Tennessee TN|Arkansas AR|Louisiana LA|Oklahoma OK|Texas TX",
    "West": "Arizona AZ|Colorado CO|Idaho ID|Montana MT|Nevada NV|New Mexico NM|Utah UT|Wyoming WY|Alaska AK|California CA|Hawaii HI|Oregon OR|Washington WA",
}  # US Census Bureau regions
INFO = {x[:-3]: (x[-2:], reg) for reg, v in REGION.items() for x in v.split("|")}
rows = list(csv.DictReader(open(HERE / "source/measles.csv", encoding="utf-8")))
names = sorted({r["country"] for r in rows if Y0 <= int(r["year"]) <= Y1})
at = {n: i for i, n in enumerate(names)}
n = Y1 - Y0 + 1
cases = [[None] * n for _ in names]
rate = [[None] * n for _ in names]
for r in rows:
    y = int(r["year"])
    if Y0 <= y <= Y1:
        if int(r["case_count"]) == 0 and y < 1963:
            continue  # Mississippi 1937-45 and Nevada 1940: zeros in years of mass illness are missing reports
        cases[at[r["country"]]][y - Y0] = int(r["case_count"])
        rate[at[r["country"]]][y - Y0] = round(float(r["case_rate"]), 5) if r["case_rate"] else None
out = dict(y0=Y0, y1=Y1, places=names, abbr=[INFO.get(x, ("", ""))[0] for x in names],
           region=[INFO.get(x, ("", ""))[1] for x in names], cases=cases, rate=rate)
(HERE / "measles.json").write_text(json.dumps(out, separators=(",", ":")))
tot = [sum(c[j] or 0 for c in cases) for j in range(n)]
print(len(names), "places; total", sum(tot), "; 1938:", tot[1938 - Y0], "; mean 1928-62:", round(sum(tot[:35]) / 35))
