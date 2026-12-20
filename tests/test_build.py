"""Check the static controls on every network-specific entry page."""
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest


ROOT = Path(__file__).resolve().parents[1]


class HistoryPages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        subprocess.run([sys.executable, "scripts/build.py"], cwd=ROOT, check=True)
        cls.pages = [ROOT/"dist/index.html"]
        for provider in json.loads((ROOT/"web/providers.json").read_text()):
            cls.pages.append(ROOT/"dist"/provider["slug"]/"index.html")

    def test_region_controls(self):
        regions = json.loads((ROOT/"web/regions.json").read_text())["regions"]
        expected = [(r["code"],r["name"]) for r in regions]
        for page in self.pages:
            for name in ["region-picker","comparison-region"]:
                form = page.read_text().split('id="'+name+'">')[1].split("</select>")[0]
                self.assertEqual(re.findall(r'<option value="(\d+)">([^<]+)</option>',form),expected,page)

    def test_scope_assets(self):
        for page in self.pages:
            html = page.read_text()
            self.assertNotIn("{{",html)
            for asset in ["scope.css","app.mjs"]:
                ref = re.search(r'(?:href|src)="([^"]*?'+re.escape(asset)+r')(?=[?"])',html)
                self.assertIsNotNone(ref,page)
                self.assertEqual((page.parent/ref[1]).resolve(),ROOT/"dist"/asset)
