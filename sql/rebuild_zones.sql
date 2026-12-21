-- BigQuery Standard SQL. Run through rebuild_zones.py to supply the TLC lookup.
CREATE TEMP TABLE zone_map AS SELECT * FROM UNNEST(@zones);
ASSERT (SELECT COUNT(*) = 265 AND COUNT(DISTINCT id) = 265
        AND MIN(id) = 1 AND MAX(id) = 265 FROM zone_map)
  AS 'Expected one TLC label per location ID from 1 through 265';

CREATE TEMP TABLE by_id AS
SELECT CAST(pickup_location_id AS INT64) AS id,
       COUNT(*) AS trips, SUM(trip_distance) AS miles
FROM `bigquery-public-data.new_york_taxi_trips.tlc_green_trips_2021`
WHERE DATE(pickup_datetime) BETWEEN '2021-01-01' AND '2021-12-31'
  AND trip_distance BETWEEN 0.1 AND 100
  AND fare_amount > 0
GROUP BY id;

ASSERT NOT EXISTS (SELECT 1 FROM by_id LEFT JOIN zone_map USING (id) WHERE zone_map.id IS NULL)
  AS 'Unmapped pickup ID. Review the TLC lookup before publishing';

-- Multiple IDs can share a label. Weight distance by trips, including both Corona IDs.
CREATE TEMP TABLE candidate AS
SELECT borough, pickup_zone, SUM(trips) AS total_trips,
       ROUND(SUM(miles) / SUM(trips), 2) AS avg_trip_distance_miles
FROM by_id JOIN zone_map USING (id)
GROUP BY borough, pickup_zone;

ASSERT (SELECT SUM(total_trips) FROM candidate) = (SELECT SUM(trips) FROM by_id)
  AS 'Zone grouping changed trip count';
ASSERT (SELECT SUM(total_trips) FROM candidate) = 1016954
  AS '2021 source changed. Review the snapshot before publishing';
ASSERT (SELECT SUM(total_trips) FROM candidate) =
       (SELECT SUM(total_trips) FROM mobility_analytics.hourly_trip_summary_2021)
  AS 'Hourly and zone trip totals disagree';

SELECT * FROM candidate ORDER BY total_trips DESC, borough, pickup_zone;
