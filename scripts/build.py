"""Build the open IODA viewer and static, directly usable ISP entry pages."""
from html import escape
import json
from pathlib import Path
import shutil
from xml.etree import ElementTree as ET
from region_directory import build_directory
from search_metadata import add_search_metadata

ROOT = Path(__file__).resolve().parents[1]
out = ROOT / "dist"
if out.exists():
    shutil.rmtree(out)
shutil.copytree(ROOT / "web",out)
tool = json.loads((ROOT / "tool.json").read_text())
providers = json.loads((out / "providers.json").read_text())
regions = json.loads((out / "regions.json").read_text())
region_options = "".join(f'<option value="{r["code"]}">{escape(r["name"])}</option>' for r in regions["regions"])
template = (out / "index.html").read_text()
def build_page(provider=None):
    prefix = "../" if provider else "./"
    links = " · ".join(f'<a href="{prefix}{p["slug"]}/">{escape(p["name"])}</a>' for p in providers)
    page = template.replace("{{PROVIDERS}}",links).replace("{{BASE}}",prefix).replace("{{REGION_OPTIONS}}", region_options)
    title = tool["title"]
    desc = tool["description"]
    url = tool["url"]
    context = ""
    case_note = ""
    if provider:
        name = provider["name"]
        number = provider["asn"]
        title = f"{name} internet outage signals"
        desc = f"Check recent routing, probing and connectivity measurements for {name} AS{number} and compare with dated outage observations."
        url += provider["slug"] + "/"
        context = f'<p>{escape(provider["context"])}</p><p><a href="{provider["support"]}" rel="external noreferrer">{escape(name)} service support</a> · <a href="https://rdap.arin.net/registry/autnum/{number}" rel="external noreferrer">ARIN network registration</a></p>'
        if provider["slug"] == "telus":
            case_note = (ROOT / "scripts/carstairs.html").read_text()
            context += '<p><a href="#carstairs">Read the May 19 Alberta outage reports</a></p>'
        page = page.replace("<body ",f'<body data-asn="{number}" ').replace('src="./','src="../').replace('href="./style.css"','href="../style.css"')
        page = page.replace("Compare routing, active probing and background traffic to investigate historical connectivity disruptions.",
                            f"Loading the previous seven UTC dates for {name} AS{number}. Each source shows its own observation time.")
    page = (page.replace("{{TITLE}}",escape(title)).replace("{{DESCRIPTION}}",escape(desc,quote=True)).replace("{{CONTEXT}}",context)
            .replace("{{CASE_NOTE}}",case_note))
    directory = out / provider["slug"] if provider else out
    directory.mkdir(exist_ok=True)
    (directory/"index.html").write_text(add_search_metadata(page,{**tool,"title":title,"description":desc,"url":url}))
build_page()
for provider in providers:
    build_page(provider)

build_directory(out, tool, regions)
sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
for path in sorted(out.rglob("index.html")):
    suffix = path.relative_to(out).as_posix().removesuffix("index.html")
    ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = "https://coolcode.ca" + tool["url"] + suffix
ET.indent(sitemap)
ET.ElementTree(sitemap).write(out / "sitemap.xml", encoding="utf-8", xml_declaration=True)
