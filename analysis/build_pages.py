"""Validate the historical extracts and build a browser-only dashboard."""
import csv
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def rows(name):
    with (ROOT / 'data' / (name + '.csv')).open(encoding='utf8', newline='') as f:
        return list(csv.DictReader(f))


def build(target):
    days = [(dt.date(2021, 1, 1) + dt.timedelta(days=i)).isoformat() for i in range(365)]
    hours = {day: [0]*24 for day in days}
    seen = set()
    for r in rows('hourly'):
        key = r['d'], int(r['h'])
        d, h = key
        if key in seen or not 0 <= h < 24 or int(r['n']) < 1:
            raise ValueError(key)
        seen.add(key)
        hours[d][h] = int(r['n'])
    w, money = rows('weather'), rows('revenue')
    if any([x['trip_date'] for x in table] != days for table in [w, money]):
        raise ValueError('Daily extracts must cover each day of 2021 exactly once')
    for d, r, m in zip(days, w, money):
        if sum(hours[d]) != int(r['total_trips']) or r['weather_condition'] != m['weather_condition']:
            raise ValueError('Demand or weather mismatch on ' + d)
        r.update(hours=hours[d], charged=int(m['total_trips']),
                 gross=float(m['gross_customer_charges_usd']), tips=float(m['total_tips_usd']))
    zones = rows('pickup_zones_2021')
    if sum(sum(v) for v in hours.values()) != sum(int(z['total_trips']) for z in zones):
        raise ValueError('Zone and daily totals differ')
    if sum(x['charged'] for x in w) != 1016903 or round(sum(x['gross'] for x in w), 2) != 24535113.49:
        raise ValueError('Review the 2021 financial extract')
    with (ROOT/'analysis/outputs/hourly_demand_ranked.csv').open() as f:
        for r in csv.DictReader(f):
            if sum(v[int(r['pickup_hour'])] for v in hours.values()) != int(r['total_trips']):
                raise ValueError('Inconsistent hourly ranking')
    by_name = {(z['borough'], z['pickup_zone']): i for i, z in enumerate(zones)}
    with (ROOT/'sql/taxi_zone_lookup.csv').open() as f:
        lookup = {int(r['LocationID']): (r['Borough'], r['Zone']) for r in csv.DictReader(f)}
    matrix = {d: [0]*len(zones) for d in days}
    for row in rows('daily_zones'):
        matrix[row['d']][by_name[lookup[int(row['id'])]]] += int(row['n'])
    for r in w:
        r['counts'] = matrix[r['trip_date']]
        if sum(r['counts']) != int(r['total_trips']):
            raise ValueError('Zone counts disagree on ' + r['trip_date'])
    for i, zone in enumerate(zones):
        if sum(day[i] for day in matrix.values()) != int(zone['total_trips']):
            raise ValueError('Incorrect annual total for ' + zone['pickup_zone'])
    shutil.copytree(ROOT/'dashboard', target, dirs_exist_ok=True)
    (target/'snapshot.js').write_text('const snapshot=' + json.dumps(
        dict(days=w, zones=zones), separators=(',', ':'), allow_nan=False) + ';\n')


if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'_site')
