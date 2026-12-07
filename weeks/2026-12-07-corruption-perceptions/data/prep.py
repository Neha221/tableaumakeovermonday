"""Build data/cpi.json (columnar) for the CPI 2020 app.

Sources (in data/source/):
  cpi_ti_fsolt.csv   Transparency International CPI scores and standard errors by country and year,
                     as compiled in github.com/fsolt/transparency-international-cpi (country, year, cpi, cpi_se).
  tile-grid-map.json World tile grid map positions (Jon Schwabish / PolicyViz, JSON by mustafasaifee42/Tile-Grid-Map).

Region follows Transparency International's six CPI regions, assigned by hand below.
Only 2012-2020 scores are kept: 2012 is the first year on the comparable 0-100 scale.

Run:  python data/prep.py
"""
import csv, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'source')
Y0, Y1 = 2012, 2020

# fsolt country names -> tile-map names where they differ
ALIAS = {
    'North Macedonia': 'Macedonia', 'St. Vincent & Grenadines': 'St. Vincent & the Grenadines',
    'United Kingdom': 'Great Britain and Northern Ireland', 'Brunei': 'Brunei Darussalam', 'Cape Verde': 'Cabo Verde',
    'Congo - Brazzaville': 'Congo', 'Congo - Kinshasa': 'Congo (Democratic Republic of the)',
    'Côte d’Ivoire': "Côte d'Ivoire", 'Czechia': 'Czech Republic',
    'Iran': 'Iran (Islamic Republic of)', 'Laos': "Lao People's Democratic Republic", 'Moldova': 'Moldova (Republic of)',
    'Myanmar (Burma)': 'Myanmar',  'Russia': 'Russian Federation',
    'São Tomé & Príncipe': 'Sao Tome and Principe', 
    'United States': 'United States of America', 'Vietnam': 'Viet Nam',
    'Eswatini': 'Swaziland', 'Gambia': 'Gambia',
}
# display names (short, humane)
DISPLAY = {'Hong Kong SAR China': 'Hong Kong', 'Congo - Brazzaville': 'Congo', 'Congo - Kinshasa': 'DR Congo', 'Myanmar (Burma)': 'Myanmar',
           'Bosnia & Herzegovina': 'Bosnia and Herzegovina',
           'Trinidad & Tobago': 'Trinidad and Tobago', 'St. Vincent & Grenadines': 'St Vincent and the Grenadines',
           'São Tomé & Príncipe': 'São Tomé and Príncipe', 'St. Lucia': 'St Lucia'}
# countries missing from the tile map: [x, y, iso3]
EXTRA_TILE = {'Hong Kong SAR China': [25, 8, 'HKG'], 'Taiwan': [26, 8, 'TWN']}

WEEU = {'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France',
        'Germany', 'Greece', 'Hungary', 'Iceland', 'Ireland', 'Italy', 'Latvia', 'Lithuania', 'Luxembourg', 'Malta',
        'Netherlands', 'Norway', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden',
        'Switzerland', 'United Kingdom'}
ECA = {'Albania', 'Armenia', 'Azerbaijan', 'Belarus', 'Bosnia & Herzegovina', 'Georgia', 'Kazakhstan', 'Kosovo',
       'Kyrgyzstan', 'Moldova', 'Montenegro', 'North Macedonia', 'Russia', 'Serbia', 'Tajikistan', 'Turkey',
       'Turkmenistan', 'Ukraine', 'Uzbekistan'}
MENA = {'Algeria', 'Bahrain', 'Egypt', 'Iran', 'Iraq', 'Israel', 'Jordan', 'Kuwait', 'Lebanon', 'Libya', 'Morocco',
        'Oman', 'Qatar', 'Saudi Arabia', 'Syria', 'Tunisia', 'United Arab Emirates', 'Yemen'}
REGIONS = ['Western Europe & EU', 'Americas', 'Asia Pacific', 'Middle East & North Africa',
           'Eastern Europe & Central Asia', 'Sub-Saharan Africa']


def region_of(name, un_region):
    if name in WEEU: return 0
    if name in ECA: return 4
    if name in MENA: return 3
    if un_region == 'Americas': return 1
    if un_region in ('Asia', 'Oceania'): return 2
    if un_region == 'Africa': return 5
    raise ValueError(f'no region for {name} ({un_region})')


def main():
    tiles = {t['name']: t for t in json.load(open(os.path.join(SRC, 'tile-grid-map.json'), encoding='utf-8'))}
    rows = list(csv.DictReader(open(os.path.join(SRC, 'cpi_ti_fsolt.csv'), encoding='utf-8')))
    names = sorted({r['country'] for r in rows if r['year'] == str(Y1)})
    hist = {}
    for r in rows:
        y = int(r['year'])
        if Y0 <= y <= Y1 and r['country'] in names:
            hist.setdefault(r['country'], {})[y] = (int(round(float(r['cpi']))), float(r['cpi_se'] or 'nan'))
    out = {'n': 0, 'name': [], 'iso3': [], 'region': [], 'score': [], 'se': [], 'rank': [], 'tx': [], 'ty': [],
           'hist': [], 'sehist': [], 'years': [Y0, Y1], 'dict': {'region': REGIONS}}
    missing = []
    for nm in names:
        if nm in EXTRA_TILE:
            x, y, iso, unr = *EXTRA_TILE[nm], 'Asia'
        else:
            t = tiles.get(ALIAS.get(nm, nm))
            if not t: missing.append(nm); continue
            (x, y), iso, unr = t['coordinates'], t['alpha-3'], t['region']
        h = hist[nm]
        out['name'].append(DISPLAY.get(nm, nm)); out['iso3'].append(iso); out['region'].append(region_of(nm, unr))
        out['score'].append(h[Y1][0]); out['se'].append(round(h[Y1][1], 2)); out['tx'].append(x); out['ty'].append(y)
        out['hist'].append([h[y][0] if y in h else None for y in range(Y0, Y1 + 1)])
        out['sehist'].append([round(h[y][1], 2) if y in h else None for y in range(Y0, Y1 + 1)])
    if missing: sys.exit(f'No tile for: {missing}')
    n = out['n'] = len(out['name'])
    # official-style rank: ties share the best rank
    order = sorted(range(n), key=lambda i: -out['score'][i])
    out['rank'] = [0] * n
    for i in order: out['rank'][i] = 1 + sum(1 for j in range(n) if out['score'][j] > out['score'][i])
    pos = {}
    for i in range(n):
        k = (out['tx'][i], out['ty'][i])
        if k in pos: sys.exit(f'Tile clash: {out["name"][i]} and {out["name"][pos[k]]}')
        pos[k] = i
    json.dump(out, open(os.path.join(HERE, 'cpi.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    from collections import Counter
    print(n, 'countries;', {REGIONS[k]: v for k, v in sorted(Counter(out['region']).items())})


if __name__ == '__main__':
    main()
