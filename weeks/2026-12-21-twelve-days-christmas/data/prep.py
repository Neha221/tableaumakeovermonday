"""Build data/gifts.json from the Makeover Monday workbook.

Source: data/source/twelve_days_of_christmas.xlsx (Sheet1: Day, Gift Received,
2026 Estimated Value). The value is the cost of that day's whole gift (for
example all five golden rings), in US dollars.

Output is columnar JSON: one array per field, indexed by day - 1.
Run: python3 data/prep.py  (from the week folder)
"""
import json
import re
from pathlib import Path

import openpyxl

HERE = Path(__file__).resolve().parent
SRC = HERE / "source" / "twelve_days_of_christmas.xlsx"
OUT = HERE / "gifts.json"

# Short names and the noun for one gift, written by hand for labels.
SHORT = ["Partridge", "Turtle doves", "French hens", "Calling birds", "Golden rings",
         "Geese", "Swans", "Maids milking", "Ladies dancing", "Lords leaping",
         "Pipers", "Drummers"]
ONE = ["partridge in a pear tree", "turtle dove", "French hen", "calling bird",
       "golden ring", "goose a-laying", "swan a-swimming", "maid a-milking",
       "lady dancing", "lord a-leaping", "piper piping", "drummer drumming"]

wb = openpyxl.load_workbook(SRC, data_only=True)
rows = [r for r in wb.active.iter_rows(min_row=2, values_only=True) if r[0] is not None]
rows.sort(key=lambda r: int(r[0]))
assert [int(r[0]) for r in rows] == list(range(1, 13)), "expected days 1-12"

day = [int(r[0]) for r in rows]
gift = [re.sub(r"\s+", " ", str(r[1])).strip() for r in rows]
value = [round(float(r[2]), 2) for r in rows]

data = {
    "source": "PNC Christmas Price Index via Makeover Monday: 2026 estimated cost of one set of each gift",
    "day": day,
    "count": day,  # the song's number is the number of gifts on that day
    "gift": gift,
    "short": SHORT,
    "one": ONE,
    "value": value,
    # Times each day's gift is sent if every verse is sung: day d appears in verses d..12.
    "repeats": [13 - d for d in day],
}
OUT.write_text(json.dumps(data, separators=(",", ":")))
print(f"wrote {OUT.name}: total ${sum(value):,.2f}; whole song "
      f"${sum(v * (13 - d) for v, d in zip(value, day)):,.2f}, "
      f"{sum(d * (13 - d) for d in day)} gifts")
