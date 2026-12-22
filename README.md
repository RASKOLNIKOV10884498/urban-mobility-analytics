# Urban Mobility | NYC green taxi demand and weather

[**Open dashboard ↗**](https://raskolnikov10884498.github.io/urban-mobility-analytics/) · [Project guide](GUIDE.md) · [Analysis code](analysis/statistical_analysis.py) · [GitHub checks](https://github.com/RASKOLNIKOV10884498/urban-mobility-analytics/actions/workflows/reconcile.yml)

BigQuery · Python · SQL · Statistical analysis

**How much of daily taxi demand can weather explain?** Temperature, precipitation, snowfall and wind explained **9.6% of daily trip variation** across 365 days in 2021. I would test weekday and seasonal patterns before using the model to plan staffing.

[![Urban Mobility showing a green taxi pickup map and hourly demand during 2021](assets/overview.png)](https://raskolnikov10884498.github.io/urban-mobility-analytics/)

## What the numbers show

| Measure | 2021 result |
| --- | ---: |
| Green taxi pickups | 1,016,954 |
| Busiest hour | 10–11 am |
| Pickups in that hour | 74,342 |
| Strongest linear weather relationship | Snowfall, r = −0.283 |

[Compare weather and charges](https://raskolnikov10884498.github.io/urban-mobility-analytics/#weather) or [explore pickup areas](https://raskolnikov10884498.github.io/urban-mobility-analytics/#areas). The results describe one year. The model has yet to be tested on later dates.

## Pickup zone reconciliation

The original geographic join overstated demand by **274 trips**. Duplicate matches in Corona inflated the count while three missing location IDs reduced it. I grouped by pickup ID before joining the location lookup. The hourly, daily and geographic totals now agree.

[Correction by location ID](GUIDE.md#pickup-zone-reconciliation) · [Rebuild SQL](sql/rebuild_zones.sql) · [Model results](analysis/outputs/multivariate_weather_model.csv) · [Saved analysis](analysis/outputs)

## Verify locally

Check the committed aggregates with Python 3. No BigQuery credentials are needed for this step.

```sh
python3 analysis/check_snapshot.py
```

[Run the Pages dashboard](GUIDE.md#run-the-github-pages-dashboard) · [Original Streamlit gallery](GALLERY.md) · [Streamlit setup](GUIDE.md#run-the-original-streamlit-application) · [Technical reference](TECHNICAL_GUIDE.md)

[Run the dashboard accessibility and keyboard checks](.github/browser/README.md)
