"""Reconcile the published CSV summaries without connecting to BigQuery."""

import csv
from pathlib import Path
from math import isclose
from statistics import median

OUTPUTS = Path(__file__).resolve().parent / "outputs"


def read(name):
    with (OUTPUTS / f"{name}.csv").open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def main():
    hours = read("hourly_demand_ranked")
    if sorted(int(row["pickup_hour"]) for row in hours) != list(range(24)):
        raise ValueError("Expected one row per hour")
    total = sum(int(row["total_trips"]) for row in hours)
    daily, = read("daily_demand_confidence_interval")
    days = int(daily["observations"])
    if days != 365 or not isclose(total, days * float(daily["mean_daily_trips"]), rel_tol=0, abs_tol=0.01):
        raise ValueError("Daily and hourly totals disagree or year is incomplete")
    peak = max(hours, key=lambda row: int(row["total_trips"]))
    print(f"Daily and hourly totals agree at {total:,} trips.")
    print(f"Peak hour {int(peak['pickup_hour']):02}:00 with {int(peak['total_trips']):,} trips.")
    zones = read("pickup_zone_demand_ranked")
    spatial, = read("spatial_demand_concentration")
    zone_total = sum(int(row["total_trips"]) for row in zones)
    if zone_total != float(spatial["total_trips"]) or len(zones) != int(spatial["pickup_zones_analyzed"]):
        raise ValueError("Zone ranking disagrees with spatial summary")
    print(f"Zone total {zone_total:,}. Difference from hourly total {zone_total-total:+,}.")
    if zone_total != total or total != 1_016_954:
        raise ValueError("Zone, hourly and baseline trip counts must agree")
    labels = {(r["borough"], r["pickup_zone"]): int(r["total_trips"]) for r in zones}
    if len(labels) != len(zones) or len(zones) != 259:
        raise ValueError("Expected 259 unique pickup groups")
    expected = {("Queens", "Corona"): 2863, ("Unknown", "N/A"): 440,
                ("N/A", "Outside of NYC"): 1657}
    for key, count in expected.items():
        if labels.get(key) != count:
            raise ValueError(f"Unexpected count for {key}")
    with (OUTPUTS.parents[1] / "data" / "pickup_zones_2021.csv").open(encoding="utf-8") as stream:
        source = list(csv.DictReader(stream))
    def values(rows):
        return sorted((r["borough"], r["pickup_zone"], int(r["total_trips"]),
                       float(r["avg_trip_distance_miles"])) for r in rows)
    if values(source) != values(zones):
        raise ValueError("Dashboard input differs from published ranking")
    counts = sorted(labels.values(), reverse=True)
    for n in (5, 10):
        if not isclose(sum(counts[:n]) / total * 100, float(spatial[f"top_{n}_zone_share_pct"])):
            raise ValueError(f"Top {n} share disagrees with rankings")
    if float(spatial["median_zone_trips"]) != median(counts):
        raise ValueError("Median zone volume disagrees with rankings")
    validation = next(r for r in read("dataset_validation") if r["dataset"] == "zones")
    if int(validation["rows"]) != len(zones):
        raise ValueError("Validation row count is stale")
    print("All 259 pickup groups and spatial summary checks passed.")


if __name__ == "__main__":
    main()
