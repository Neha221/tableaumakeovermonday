"""Build data/resolutions.json (columnar) from the Makeover Monday New Year's resolutions CSV.

Usage: python data/prep.py [data/source/New_Year_Resolutions.csv]

Source: 5,002 geotagged US tweets tagged #NewYearsResolution, 21 Dec 2014 – 2 Jan 2015.
The ten source categories are grouped into six types so that each type keeps a readable shade
of the week's single hue (SKILLS.md §3). Tweet text is cleaned for display: @handles become
"@someone" and links become "(link)", so the app never surfaces a private person's account.
"""
import csv, json, os, re, sys
from datetime import date, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'source', 'New_Year_Resolutions.csv')

# type order = size order (largest first gets the strongest shade)
TYPES = ['Personal growth', 'Humour', 'Health & fitness', 'Work, money & learning', 'Fun & leisure', 'Family, friends & giving']
TYPE_OF = {
    'Personal Growth': 0, 'Humor': 1, 'Health & Fitness': 2,
    'Career': 3, 'Finance': 3, 'Education/Training': 3, 'Time Management/Organization': 3,
    'Recreation & Leisure': 4, 'Family/Friends/Relationships': 5, 'Philanthropic': 5,
}
CAT_LABEL = {
    'Personal Growth': 'Personal growth', 'Humor': 'Humour', 'Health & Fitness': 'Health & fitness',
    'Career': 'Career', 'Finance': 'Finance', 'Education/Training': 'Education & training',
    'Time Management/Organization': 'Time & organisation', 'Recreation & Leisure': 'Recreation & leisure',
    'Family/Friends/Relationships': 'Family, friends & relationships', 'Philanthropic': 'Giving back',
}
REGIONS = ['West', 'Midwest', 'South', 'Northeast']          # west to east: one digit of 2026 each
GENDERS = {'female': 'Women', 'male': 'Men'}
DAY0 = date(2014, 12, 21)


# soften strong language for a public dashboard: keep the first letter, mask the rest
MASK = re.compile(r"\b(f+u+c+k\w*|shit\w*|bitch\w*|ass(?:hole)?s?|dick\w*|cunt\w*|pussy|masturbat\w*|masterbat\w*|porn\w*|whore\w*|slut\w*|nigg\w*|fag\w*|damn)\b", re.I)


def clean(t):
    t = re.sub(r'https?://\S+', '(link)', t)
    t = re.sub(r'@\w+', '@someone', t)
    t = re.sub(r'_?\?{2,}_?|�', '', t)           # emoji lost to mojibake in the source
    t = t.replace('&amp;', '&').replace('&lt;', '<').replace('&gt;', '>')
    t = MASK.sub(lambda m: m.group(0)[0] + '•' * (len(m.group(0)) - 1), t)
    return re.sub(r'\s+', ' ', t).strip()


def main():
    rows = list(csv.DictReader(open(SRC, newline='', encoding='utf-8-sig')))
    cats = sorted(CAT_LABEL, key=lambda c: (TYPE_OF[c], -sum(r['resolution_category'] == c for r in rows)))
    states = sorted({r['tweet_state'] for r in rows}, key=lambda s: -sum(r['tweet_state'] == s for r in rows))
    out = {'n': len(rows), 'type': [], 'cat': [], 'day': [], 'region': [], 'state': [], 'gender': [], 'rt': [], 'text': [],
           'dict': {'type': TYPES, 'cat': [CAT_LABEL[c] for c in cats], 'region': REGIONS, 'state': states,
                    'gender': list(GENDERS.values()),
                    'day': [(date.fromordinal(DAY0.toordinal() + k)).strftime('%-d %b') for k in range(13)]}}
    for r in rows:
        c = r['resolution_category']
        out['type'].append(TYPE_OF[c])
        out['cat'].append(cats.index(c))
        out['day'].append((datetime.strptime(r['tweet_date'], '%m/%d/%Y').date() - DAY0).days)
        out['region'].append(REGIONS.index(r['tweet_region']))
        out['state'].append(states.index(r['tweet_state']))
        out['gender'].append(list(GENDERS).index(r['gender']))
        rt = r['retweet_count'].strip()
        out['rt'].append(int(float(rt)) if rt else None)
        out['text'].append(clean(r['text']))
    assert min(out['day']) == 0 and max(out['day']) == 12
    with open(os.path.join(HERE, 'resolutions.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
    print('wrote', out['n'], 'rows')


if __name__ == '__main__':
    main()
