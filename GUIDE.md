[← Project overview](README.md)

# Urban Mobility | Weather and NYC green taxi demand

[**Open the live dashboard**](https://raskolnikov10884498.github.io/urban-mobility-analytics/) · [Compare weather and charges](https://raskolnikov10884498.github.io/urban-mobility-analytics/#weather) · [Search pickup areas](https://raskolnikov10884498.github.io/urban-mobility-analytics/#areas)

**How much does weather explain daily taxi demand?** Across 365 days in 2021, a model using temperature, precipitation, snowfall and wind explained **9.6% of the variation in daily trips**. I would use weather as one input to staffing decisions and test whether weekdays and seasonal patterns improve the estimate.

[![Urban Mobility showing 1,016,954 pickups and the 10 am peak](assets/dashboard.png)](https://raskolnikov10884498.github.io/urban-mobility-analytics/)

[Original Streamlit gallery](GALLERY.md) · [Statistical analysis](analysis/statistical_analysis.py) · [Saved results](analysis/outputs) · [Technical guide](TECHNICAL_GUIDE.md)

## What the data shows

| Question | Finding | Evidence |
| --- | --- | --- |
| When did pickups peak? | 10–11 am, with 74,342 trips over the year | [Hourly ranking](analysis/outputs/hourly_demand_ranked.csv) |
| Which weather variable had the strongest linear association with trips? | Snowfall, with a Pearson correlation of −0.283 | [Weather comparisons](analysis/outputs/weather_correlations.csv) |
| How well did all four variables fit together? | R² of 0.096 and adjusted R² of 0.086 | [Model results](analysis/outputs/multivariate_weather_model.csv) |

The model describes the observed year. A useful next test would train on earlier months and compare predictions for later weeks against a weekday baseline. The association with snowfall alone cannot establish why trip counts changed.

## Check the published numbers

Run the following from the repository root with Python 3. The check reads the saved CSV files locally and needs no cloud account.

```sh
python3 analysis/check_snapshot.py
```

### Pickup zone reconciliation

The hourly, daily and pickup summaries agree on **1,016,954 trips**. The [ranking](analysis/outputs/pickup_zone_demand_ranked.csv) includes 257 named areas plus two special TLC labels. Both special groups count toward total trips. The dashboard counts only named areas in its pickup zone metric.

The previous geometry join returned 1,017,228 trips. Two errors partly cancelled each other.

| Location ID | What happened | Correction |
| --- | --- | ---: |
| 56 | Two geometry rows matched each Corona trip | −2,617 |
| 57 | The second Corona ID had no match | +246 |
| 264 | Unknown location was dropped | +440 |
| 265 | Outside NYC was dropped | +1,657 |
| **Net change** | | **−274** |

The [rebuild query](sql/rebuild_zones.sql) groups trips by pickup ID, checks the [NYC TLC lookup](https://d37ci6vzurychx.cloudfront.net/misc/taxi_zone_lookup.csv) for unique IDs and rejects unmapped trips. It combines the two Corona IDs into 2,863 trips and divides total mileage by total trips for each group.

Both the dashboard and the analysis read the [verified 2021 input](data/pickup_zones_2021.csv). The legacy BigQuery table `pickup_zone_summary_2021` contains the earlier geometry join and is excluded from the application. The original Streamlit app uses BigQuery for the remaining reports. The public dashboard reads only the checked-in aggregates.

To refresh the zone input, use an authenticated BigQuery CLI with access to the US dataset and the hourly summary. The script reads the public trip records and updates only the local CSV after validation. Run the statistical report with the project dependencies and warehouse access to regenerate the derived outputs.

```sh
python3 sql/rebuild_zones.py --project YOUR_PROJECT_ID
python3 analysis/statistical_analysis.py
python3 analysis/check_snapshot.py
```

## Run the GitHub Pages dashboard

The [Pages workflow](.github/workflows/pages.yml) checks the snapshot and publishes the generated `_site` directory. Run these commands from the project root with Python 3 to preview it locally. Open `http://127.0.0.1:8000/`.

```sh
python3 analysis/check_snapshot.py
python3 analysis/build_pages.py
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

The [source extracts](data) contain daily weather, charges and counts by hour and pickup ID. Select a month, day type or weather condition to update the map and charts together. Zoom with the map controls and drag to pan. The pickup area directory lists full-year figures.

The map uses BigQuery’s public NYC taxi zone boundaries simplified to 40 metres. The build groups TLC location IDs by borough and name before attaching boundaries for display. Unknown and outside-NYC trips remain in totals and have no map polygons. The build checks all 365 dates and every hourly total. The financial sample counts 1,016,903 trips because it requires fares and total charges between $1 and $500. The demand sample includes all positive fares. Both use distances of 0.1 to 100 miles.

## Run the original Streamlit application

[BigQuery](bigquery.py) supplies summary tables to the [data loader](data_loader.py). The [Streamlit app](app.py) uses these tables for the executive dashboard, weather analysis and geographic breakdowns.

Running the app requires access to the configured BigQuery tables. To use your own warehouse, review the project and dataset settings in `bigquery.py` and the required table names in `data_loader.py` first. Installing the Python packages alone will not populate those tables.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
gcloud auth application-default login
streamlit run app.py
```

The [technical guide](TECHNICAL_GUIDE.md) covers the warehouse, weather ingestion, statistical methods and dashboard design.

## Deployment

GitHub Pages publishes the static dashboard from the main branch after the snapshot and browser checks pass. Pull requests run checks without publishing. The previous Cloud Build push trigger for Cloud Run is disabled. The Streamlit and container files remain available for manual use.
