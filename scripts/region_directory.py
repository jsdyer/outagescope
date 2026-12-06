"""Build one source-backed regional directory with date-independent lookup links."""
from datetime import date, datetime, time, timezone
from html import escape

from search_metadata import add_search_metadata


def build_directory(output, tool, capture):
    title = "Internet connectivity by Canadian province and territory"
    description = "Check public internet connectivity measurements for all 13 Canadian provinces and territories. Select a region to open its latest seven UTC dates."
    rows = []
    sample_date = date.fromisoformat(capture["sample_date"])
    start = int(datetime.combine(sample_date, time(), timezone.utc).timestamp())
    end = start + 86400
    for region in capture["regions"]:
        code = region["code"]
        name = escape(region["name"])
        labels = {"bgp": "Routing", "ping-slash24": "Probing", "merit-nt": "Background traffic"}
        samples = ", ".join(labels[key] for key in region["signals"])
        source = f"https://api.ioda.inetintel.cc.gatech.edu/v2/signals/raw/region/{code}?from={start}&amp;until={end}&amp;maxPoints=2"
        rows.append(f'<tr><th scope="row"><a href="../?region={code}">{name}</a></th>'
                    f'<td><a href="https://ioda.inetintel.cc.gatech.edu/region/{code}">{code}</a></td>'
                    f'<td>{samples} · <a href="{source}" aria-label="Source sample for {name}">Source</a></td></tr>')
    page = f"""<!doctype html><html lang="en-CA"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="{description}">
<title>{title} · Outage Scope</title><link rel="stylesheet" href="../style.css"><script defer src="/assets/tool-finder.js" referrerpolicy="no-referrer"></script></head>
<body><a class="skip" href="#regions">Skip to regions</a>
<header class="mast"><div class="wrap"><a class="brand" href="/">CoolCode.ca</a><a href="../">Outage Scope</a></div></header>
<main><section class="hero"><div class="wrap"><div><p class="eyebrow">Outage Scope</p><h1>{title}</h1></div>
<p class="lead">{description}</p></div></section><div class="wrap bench">
<section id="regions" class="panel"><div class="panel-head"><h2>Choose a region</h2>
<p>Open a region for recent measurements, then choose another province or territory to compare the same dates.
Each region code also links directly to Georgia Tech’s IODA dashboard.</p></div>
<div class="table-wrap"><table><caption>Signal types with a returned sample on {sample_date.strftime('%B %d, %Y')} (UTC)</caption>
<thead><tr><th scope="col">Province or territory</th><th scope="col">IODA code</th><th scope="col">Signals in the dated check</th></tr></thead>
<tbody>{"".join(rows)}</tbody></table></div></section><section class="panel"><div class="panel-head"><h2>Reading regional signals</h2></div>
<div class="panel-body"><p>The dated check requested up to two points per series. Each row lists the primary signals with at least one numeric value in that response. Coverage can change between dates.</p>
<p>Regional measurements combine networks assigned to a geographic area. A provider’s network can cross provincial boundaries. A small local interruption may have little effect on a province-wide signal. A missing measurement leaves the state of the connection unknown.</p>
<p><a href="https://ioda.inetintel.cc.gatech.edu/reports/ioda-further-localizes-connectivity-signals/">How IODA assigns signals to regions and networks</a></p>
</div></section></div></main><footer class="footer"><div class="wrap"><a href="../">Check an individual ISP</a></div></footer></body></html>"""
    folder = output / "regions"
    folder.mkdir()
    (folder / "index.html").write_text(add_search_metadata(page, {**tool, "title": title, "description": description,
                                                                 "url": tool["url"] + "regions/"}))
