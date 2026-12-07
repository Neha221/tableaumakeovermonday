"""Build data/flights.json (columnar) from the FlightAware workbook for Makeover Monday week 49.

Usage
  python data/prep.py [data/source/airline-delays-flightaware.xlsx]

Source sheets
  Aggregates               worldwide and US totals of delayed and cancelled flights, per day
  By Airline               per day, the 100 airlines with the most cancellations
  By Origin Airport        per day, the 100 departure airports with the most cancellations
  By Destination Airport   per day, the 100 arrival airports with the most cancellations
                           (the airport sheets label the airport column "Airline")

Output (every per-row array has length n):
  days, dayLabel, totals{delays, delaysUS, canc, cancUS}
  n, day, canc, pc (% cancelled x100), dl, pd (% delayed x100), est (estimated flights that day)
  dims{region, type, airline}, dict{region, type, airline}
  ap{n, kind (0 departing, 1 arriving), day, name, canc, pc, dl, pd, region, dict{name}}
"""
import json, os, re, sys
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'source', 'airline-delays-flightaware.xlsx')

REGIONS = ['United States', 'Canada', 'Latin America & Caribbean', 'Europe', 'Asia & Pacific', 'Middle East, Africa & other']
TYPES = ['Network airline', 'Low-cost airline', 'Regional & commuter']

US = '''American Airlines|Delta Air Lines|United|Southwest|SkyWest|JetBlue|Republic|Endeavor Air (DAL)|PSA Airlines (AAL)|Envoy Air (AAL)|
Alaska Airlines|Piedmont (AAL)|GoJet (UAL)|Frontier|Horizon (ASA)|Allegiant Air|Mesa (UAL)|CommuteAir (UAL)|Breeze Airways|
Sun Country Airlines|Cape Air|Contour Airlines|Tradewind'''
CA = 'Air Canada|Air Canada Rouge (ACA)|Jazz (ACA)|WestJet|WestJet Encore|Porter Airlines|Flair Airlines|Air Borealis|Air Inuit|PAL Airlines|Pacific Coastal Airlines'
LATAM = '''AeroMéxico|Aerolineas Argentinas|Arajet|Avianca|Avianca Ecuador|Avianca El Salvador|Aviateca|Azul Brazilian Airlines|Bahamasair|
Caribbean Airlines|Copa Airlines|GOL Linhas Aéreas Inteligentes|LATAM|LATAM Airlines Ecuador|LATAM Brasil|LATAM Colombia|LATAM Peru|
VivaAerobus|Volaris|Winair|interCaribbean Airways'''
EU = '''Aer Lingus|Aeroflot|Air Dolomiti|Air Europa|Air Europa Express|Air France|Air Iceland Connect|Air Nostrum|Austrian Airlines|Azimuth|
Binter Canarias|British Airways|Brussels Airlines|Canarias Airlines|Canaryfly|Cargolux Airlines International|Cityjet|Danish Air Transport|
Eurowings|Finnair|HOP!|Iberia|Iberia Express|Icelandair|KLM|Lufthansa|Naysa|Norwegian Air Shuttle|Norwegian Air Sweden|Olympic Air|
Pegasus Airlines|Rossiya Airlines|SAS|SATA Air Açores|Scandinavian Airlines Ireland|Swiss|TAP Air Portugal|Transavia France|
Turkish Airlines|UTair|Virgin Atlantic|Vueling Airlines|Wideroe's Flyveselskap A/s|easyJet'''
MEA = '''ASKY Airlines|Air Arabia|Air Cairo|Air Senegal|Arik Air|CAA|CemAir|Egypt Air|Emirates|Etihad Airways|FlyDubai|Flynas|
Iran National Airlines Corp.|Iraqi Airways|Jordan Aviation|Kenya Airways|Lam - Linhas Aereas de Mocambique|Mahan Air|Royal Jordanian|
RwandAir|Saudia'''
# carriers whose home base we could not confirm: grouped with the smallest region and noted in the footer
UNKNOWN = 'City Airlines|Crown Airlines|Mel Air'

LOW_COST = '''Southwest|JetBlue|Frontier|Allegiant Air|Breeze Airways|Sun Country Airlines|easyJet|Vueling Airlines|Transavia France|
Eurowings|Norwegian Air Shuttle|Norwegian Air Sweden|Pegasus Airlines|FlyDubai|Air Arabia|Flynas|IndiGo|SpiceJet|Akasa Air|
Air India Express|Jetstar|Jetstar Japan|Spring Airlines|Hong Kong Express Airways|Thai AirAsia X|Thai Vietjet Air|Citilink|Batik Air|
Lucky Air|Volaris|VivaAerobus|Arajet|Flair Airlines|GOL Linhas Aéreas Inteligentes|Iberia Express|Air Canada Rouge (ACA)|Okay Airways|
China United Airlines|9 Air|Air Cairo|Air Do|StarFlyer|Airblue'''
REGIONAL = '''SkyWest|Republic|Endeavor Air (DAL)|PSA Airlines (AAL)|Envoy Air (AAL)|Piedmont (AAL)|GoJet (UAL)|Horizon (ASA)|Mesa (UAL)|
CommuteAir (UAL)|Cape Air|Contour Airlines|Tradewind|Jazz (ACA)|WestJet Encore|PAL Airlines|PAL Express|Air Borealis|Air Inuit|
Pacific Coastal Airlines|ANA Wings|Japan Air Commuter|QantasLink|HOP!|Air Nostrum|Air Europa Express|Cityjet|Wideroe's Flyveselskap A/s|
Binter Canarias|Canaryfly|Canarias Airlines|Naysa|Air Dolomiti|Fiji Link|Winair|interCaribbean Airways|Air Iceland Connect|
SATA Air Açores|Danish Air Transport|Alliance Airlines|China Express Airlines|Air Tahiti|Solomon Airlines|Olympic Air|Azimuth'''

AP_US = set('''ALB ABQ ANC AVL AUS BWI BHM LEX BOS BDL BUF CHS CLT CHO MDW ORD CVG CLE LIT CAE DAL DFW MSN HNL DEN DSM DTW ELP OMA FLL
ROC MEM FAT GRR BOI GSP MDT LAS ATL BUR IAH HSV IND JAX DAY JFK CMH SNA MCI LGA LAX MSY MVY TYS MIA MKE MSP MRY SDF ACK BNA EWR ORF
XNA OKC OAK ONT MCO PSP PHL PHX GSO PIT PDX DJT RDU DCA RNO PVD RIC SMF SLC SAT SAN SFO SJC SRQ SAV STS SEA SBN RSW GEG SGF STL SYR
TPA TEB TUS TUL IAD HPN ICT HOU SJU'''.split())
AP_LATAM = set('MEX CUN STI CGH BOG GRU GDL LIM SDQ PVR SJD NAS BGI CNF PUJ SXM SBH VCP'.split())
AP_EU = set('''MAD ARN BER BIO BRU ACE CDG AGP VDE FCO BGO FRA FUE OSL LGW LPA SOG LHR LIS IST BCN CPH SPC TOS MXP MLN MUC ORY PMI AMS
SVG SVQ TFN TFS TRD HEL VKO ZRH'''.split())
AP_MEA = set('BSR ADD DXB DOH JED DMM RUH MPM CMN LOS ABV MED ELQ SHJ AMM'.split())


def names(s):
    return {x.strip() for x in s.replace('\n', '').split('|') if x.strip()}


US, CA, LATAM, EU, MEA, UNKNOWN, LOW_COST, REGIONAL = map(names, (US, CA, LATAM, EU, MEA, UNKNOWN, LOW_COST, REGIONAL))


def airline_region(a):
    for k, s in enumerate((US, CA, LATAM, EU)):
        if a in s:
            return k
    if a in MEA or a in UNKNOWN:
        return 5
    return 4  # Asia & Pacific (checked by hand: everything left is Asian or Pacific)


def airline_type(a):
    return 2 if a in REGIONAL else 1 if a in LOW_COST else 0


def airport_region(name):
    code = re.search(r'\(([A-Z]{3})\)\s*$', name).group(1)
    if code in AP_US: return 0
    if code.startswith('Y'): return 1
    if code in AP_LATAM: return 2
    if code in AP_EU: return 3
    if code in AP_MEA: return 5
    return 4


def short_airport(name):
    # "Chicago O'Hare Intl (ORD)" stays as is; very long names are trimmed before the code
    m = re.match(r'(.*?)\s*\(([A-Z]{3})\)\s*$', name)
    base, code = m.group(1), m.group(2)
    base = base.replace(' International Airport', '').replace(' Airport', '')
    return f'{base} ({code})'


def main():
    x = pd.ExcelFile(SRC)
    agg = x.parse('Aggregates')
    agg.columns = [c.strip() for c in agg.columns]
    agg = agg.sort_values('Day')
    days = [d.strftime('%Y-%m-%d') for d in agg['Day']]
    day_ix = {d: k for k, d in enumerate(days)}
    out = {
        'days': days,
        'dayLabel': [d.strftime('%a %-d %b') for d in agg['Day']],
        'totals': {
            'delays': agg.iloc[:, 1].astype(int).tolist(),
            'delaysUS': agg.iloc[:, 2].astype(int).tolist(),
            'canc': agg.iloc[:, 3].astype(int).tolist(),
            'cancUS': agg.iloc[:, 4].astype(int).tolist(),
        },
    }
    al = x.parse('By Airline')
    air_names = sorted(al['Airline'].unique())
    air_ix = {a: k for k, a in enumerate(air_names)}

    def est(r):
        if r['% Delayed'] > 0: return round(r['# Delayed'] / r['% Delayed'])
        if r['% Cancelled'] > 0: return round(r['# Cancelled'] / r['% Cancelled'])
        return int(r['# Cancelled'] + r['# Delayed'])

    out.update({
        'n': len(al),
        'day': [day_ix[d.strftime('%Y-%m-%d')] for d in al['Date']],
        'canc': al['# Cancelled'].astype(int).tolist(),
        'pc': [round(v * 100) for v in al['% Cancelled']],
        'dl': al['# Delayed'].astype(int).tolist(),
        'pd': [round(v * 100) for v in al['% Delayed']],
        'est': [max(est(r), int(r['# Cancelled'] + r['# Delayed'])) for _, r in al.iterrows()],
        'dims': {
            'region': [airline_region(a) for a in al['Airline']],
            'type': [airline_type(a) for a in al['Airline']],
            'airline': [air_ix[a] for a in al['Airline']],
        },
        'dict': {'region': REGIONS, 'type': TYPES, 'airline': air_names},
    })
    ap_rows = []
    for kind, sheet in enumerate(('By Origin Airport', 'By Destination Airport')):
        s = x.parse(sheet)
        s['kind'] = kind
        ap_rows.append(s)
    ap = pd.concat(ap_rows, ignore_index=True)
    ap['short'] = ap['Airline'].map(short_airport)
    ap_names = sorted(ap['short'].unique())
    ap_ix = {a: k for k, a in enumerate(ap_names)}
    out['ap'] = {
        'n': len(ap),
        'kind': ap['kind'].tolist(),
        'day': [day_ix[d.strftime('%Y-%m-%d')] for d in ap['Date']],
        'name': [ap_ix[a] for a in ap['short']],
        'canc': ap['# Cancelled'].astype(int).tolist(),
        'pc': [round(v * 100) for v in ap['% Cancelled']],
        'dl': ap['# Delayed'].astype(int).tolist(),
        'pd': [round(v * 100) for v in ap['% Delayed']],
        'region': [airport_region(a) for a in ap['Airline']],
        'dict': {'name': ap_names},
    }
    dst = os.path.join(HERE, 'flights.json')
    with open(dst, 'w') as f:
        json.dump(out, f, separators=(',', ':'), ensure_ascii=False)
    print(f"wrote {dst}: {out['n']} airline-days, {out['ap']['n']} airport-days, {len(air_names)} airlines, {len(ap_names)} airports")
    for k, r in enumerate(REGIONS):
        c = [out['canc'][i] for i in range(out['n']) if out['dims']['region'][i] == k]
        print(f'  {r}: {len(c)} rows, {sum(c)} cancelled')


if __name__ == '__main__':
    main()
