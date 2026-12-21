"""Rebuild the checked-in zone input from BigQuery without writing cloud tables."""
import argparse
import csv
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    args = parser.parse_args()
    # NYC TLC https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv
    with (HERE / "taxi_zone_lookup.csv").open(encoding="utf-8", newline="") as stream:
        zones = [
            dict(id=int(row["LocationID"]), borough=row["Borough"], pickup_zone=row["Zone"])
            for row in csv.DictReader(stream)
        ]
    result = subprocess.run([
        "bq", f"--project_id={args.project}", "--location=US", "--format=csv",
        "--quiet", "query", "--nouse_legacy_sql", "--max_rows=300",
        "--maximum_bytes_billed=250000000",
        "--parameter=zones:ARRAY<STRUCT<id INT64,borough STRING,pickup_zone STRING>>:" + json.dumps(zones),
    ], input=(HERE / "rebuild_zones.sql").read_text(), text=True, stdout=subprocess.PIPE)
    if result.returncode:
        raise SystemExit(result.stdout or "BigQuery job failed")
    header = "borough,pickup_zone,total_trips,avg_trip_distance_miles"
    _, found, body = result.stdout.rpartition(header + "\n")
    if not found:
        raise ValueError("Missing BigQuery results header")
    rows = list(csv.reader(body.splitlines()))
    if len(rows) != 259 or sum(int(row[2]) for row in rows) != 1016954:
        raise ValueError("Unexpected pickup summary. Original file left intact.")
    target = HERE.parent / "data" / "pickup_zones_2021.csv"
    temp = target.with_suffix(".csv.tmp")
    temp.write_text(header + "\n" + body.strip() + "\n", encoding="utf-8")
    temp.replace(target)
    print(f"Verified 259 groups and 1,016,954 trips in {target}")


if __name__ == "__main__":
    main()
