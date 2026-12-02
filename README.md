# Outage Scope

<!-- coolcode:guide -->
Choose one of nine ISP network pages, including Northwestel, SaskTel, Vidéotron and Cogeco, or open a province or territory from the regional directory. Each preloads the recent IODA window and pairs it with a separately dated, attributed daily Radar capture. Try the July 2022 Rogers AS812 example and compare routing visibility, probing and background traffic over the same UTC window. Missing samples or an empty detection list do not establish network health; follow the linked source evidence.
<!-- /coolcode:guide -->

A static viewer of Georgia Tech IODA’s published Internet connectivity signals and outage detections. Find a country, subnational region or network by name, or enter a known code. Select a window of at most 30 UTC days. Try the July 2022 Rogers AS812 example to compare routing visibility, active probing and background traffic.

## Build and test

```sh
python3 scripts/build.py
node --test tests/*.test.mjs
python3 -m http.server --directory dist 8000
```

The tool fetches data directly from the [IODA API v2](https://api.ioda.inetintel.cc.gatech.edu/v2/docs), in two bounded requests for each history view, plus an optional entity-directory request. It uses native Canvas charts and HTML tables. The requested date range and entity can be copied as a shareable link, and official dashboard and endpoint links accompany each report. Shared links run live queries when opened. The project bundles no IODA datasets and serves no data mirror.

Detections are inferences from independent signals. One disruption can affect several signals, and there can be gaps and uneven coverage. Plots share a time range while scales vary by signal. Intervals shaded on plots describe detections linked to that signal. A missing or empty result does not establish network health. See [IODA at Georgia Tech](https://ioda.inetintel.cc.gatech.edu/) and its [signal explanations](https://ioda.inetintel.cc.gatech.edu/reports/watch-iodas-animation-videos-understanding-internet-connectivity-one-signal-at-a-time/).

## Canadian regions and providers

The [provincial and territorial directory](https://coolcode.ca/outagescope/regions/) opens a rolling seven-date IODA region query for each of the ten provinces and three territories. A completed lookup can open another region in a second tab using exactly the same date fields. Network-wide measurements may span several provinces. Region codes identify the geographic aggregate assigned by IODA.

The directory’s dated signal-availability example is a manually reviewed reference. Each row links to its exact public IODA request. The per-series sample limit was two. A signal is listed if its response had at least one non-null numeric value. Open a current query for other dates and sampling detail. Provider pages link to the registered ASN and the operator’s own local service notices or support page. The application reads published observations and sends no measurement traffic to an ISP.
