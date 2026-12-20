# Outage Scope

<!-- coolcode:guide -->
Try Rogers in July 2022. Select the low point on active probing and compare the other charts at the same time. Routing and probing count IPv4 address blocks. Background traffic counts distinct source addresses per minute. A drop cannot tell you how many customers lost service. Open a provider or region for recent readings.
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

The Canadian region picker fills the IODA code for any province or territory. The date shortcuts keep the selected entity and include the current UTC date. Choose **Load history** to run the lookup. **Low** and **Last** in the comparison panel select the earliest minimum or final available reading of one signal and update every chart. Gaps stay visible in the overview and detail charts.

## Reading the charts

The vertical axes use [IODA’s signal definitions](https://ioda.inetintel.cc.gatech.edu/asn/812) and its [description of telescope counts per minute](https://ioda.inetintel.cc.gatech.edu/reports/a-comparative-look-at-internet-shutdowns-in-iran-2019-2022-2025-and-2026/). IODA can aggregate observations into longer slots. Fractions are possible. Zero is retained, null is missing. The median uses all non-null displayed slots with equal weight and averages the middle pair for even counts. Relative change is 100 × (value − median) / median and is omitted for zero medians. This is a descriptive comparison independent of IODA’s detection algorithm. The first occurrence wins tied lows. Each chart selects the nearest sample within half its own interval, including missing slots. The table preserves the underlying values.

Run `python3 tests/chart_browser.py` after building with Playwright and Chromium installed. Set CHROMIUM_PATH to use a local executable. Push main for the existing Pages deployment and verify the [Rogers example](https://coolcode.ca/outagescope/?type=asn&code=812&from=2022-07-07&through=2022-07-10).

## Canadian regions and providers

The [provincial and territorial directory](https://coolcode.ca/outagescope/regions/) opens a rolling seven-date IODA region query for each of the ten provinces and three territories. A completed lookup can open another region in a second tab using exactly the same date fields. Network-wide measurements may span several provinces. Region codes identify the geographic aggregate assigned by IODA.

The directory’s dated signal-availability example is a manually reviewed reference. Each row links to its exact public IODA request. The per-series sample limit was two. A signal is listed if its response had at least one non-null numeric value. Open a current query for other dates and sampling detail. Provider pages link to the registered ASN and the operator’s own local service notices or support page. The application reads published observations and sends no measurement traffic to an ISP.

### Navigation on subpages

Keep the CoolCode tool home link and search on independently opened records
and guides. Pages without the shared layout use `/assets/tool-finder.js` alone,
which adds no visit counter. After editing a template, run
`python3 scripts/build.py` and publish through the existing main branch
workflow. Check a nested page on CoolCode after deployment.
