"""Turn a flat table into the columnar JSON that app.js expects (see DATA CONTRACT at the top of app.js).

Usage
  python prep.py --demo                          # writes a small synthetic data.json so the template runs
  python prep.py rows.csv --year Year --value Altitude --flag Died \
      --dim role=Role --dim season=Season --dim cause=Cause --dim country=Citizenship [--name Name]

Getting a CSV out of Tableau files
  .tdsx / .twbx are zip files. Unzip, then read the .hyper with:
    pip install tableauhyperapi pantab
    import pantab; df = pantab.frame_from_hyper('Data/Extracts/x.hyper', table=('Extract', 'Extract'))
    df.to_csv('rows.csv', index=False)
  Clean and group raw categories here (e.g. 500 role strings -> 6 groups) before writing JSON.
"""
import argparse, csv, json, os, random

HERE = os.path.dirname(os.path.abspath(__file__))


def columnar(rows, year, value, flag, dims, name=None):
    out = {'n': len(rows), 'year': [], 'value': [], 'flag': [], 'dims': {k: [] for k in dims}, 'dict': {k: [] for k in dims}}
    if name:
        out['name'] = []
    index = {k: {} for k in dims}
    for r in rows:
        out['year'].append(int(float(r[year])))
        v = r.get(value, '')
        out['value'].append(round(float(v)) if v not in ('', None, 'NA') else None)
        out['flag'].append(1 if str(r.get(flag, '1')).strip().lower() in ('1', 'true', 'yes', 'y') else 0)
        for k, col in dims.items():
            lab = (r.get(col) or 'Unknown').strip() or 'Unknown'
            if lab not in index[k]:
                index[k][lab] = len(out['dict'][k])
                out['dict'][k].append(lab)
            out['dims'][k].append(index[k][lab])
        if name:
            out['name'].append(r.get(name, ''))
    return out


def demo():
    rnd = random.Random(7)
    roles = ['Climber', 'Leadership', 'Hired high-altitude staff', 'Hired support & porters', 'Doctors & media', 'Other']
    seasons = ['Spring', 'Autumn', 'Winter', 'Summer']
    causes = ['Avalanche', 'Fall', 'Altitude sickness', 'Exposure & exhaustion', 'Crevasse & icefall', 'Other']
    countries = ['Nepal', 'Japan', 'UK', 'USA', 'France', 'India', 'S Korea', 'Germany']
    rows = []
    for _ in range(6000):
        y = rnd.choices(range(1950, 2020), weights=[1 + (yr - 1950) / 8 for yr in range(1950, 2020)])[0]
        died = rnd.random() < 0.06
        alt = rnd.gauss(6600, 900) if rnd.random() > 0.05 else None
        rows.append({'Year': y, 'Altitude': '' if alt is None else max(3000, min(8850, alt)), 'Died': int(died),
                     'Role': rnd.choices(roles, [50, 18, 20, 7, 3, 2])[0], 'Season': rnd.choices(seasons, [45, 45, 6, 4])[0],
                     'Cause': rnd.choices(causes, [25, 30, 15, 15, 10, 5])[0], 'Country': rnd.choices(countries, [30, 12, 10, 10, 8, 8, 8, 6])[0]})
    return rows


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('csv', nargs='?')
    ap.add_argument('--demo', action='store_true')
    ap.add_argument('--year', default='Year')
    ap.add_argument('--value', default='Altitude')
    ap.add_argument('--flag', default='Died')
    ap.add_argument('--name')
    ap.add_argument('--dim', action='append', default=[], help='key=Column')
    ap.add_argument('--out', default=os.path.join(HERE, 'data.json'))
    a = ap.parse_args()
    if a.demo:
        rows, dims = demo(), {'role': 'Role', 'season': 'Season', 'cause': 'Cause', 'country': 'Country'}
    else:
        rows = list(csv.DictReader(open(a.csv, newline='', encoding='utf-8-sig')))
        dims = dict(d.split('=', 1) for d in a.dim)
    data = columnar(rows, a.year, a.value, a.flag, dims, a.name)
    with open(a.out, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    print(f"wrote {a.out}: {data['n']} rows, {sum(data['flag'])} flagged, dims={list(dims)}")
