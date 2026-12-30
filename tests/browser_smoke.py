"""Exercise the selection desk and generated URLs offline, using the chart fixtures."""
from datetime import date
import os
from pathlib import Path
import runpy
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


def main():
    # Run the original chart suite, then use its request handler and sample slots.
    fixture = runpy.run_path(str(Path(__file__).with_name("chart_browser.py")))
    base = fixture["BASE"]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        for width in (320, 390, 840, 1280):
            page = browser.new_page(viewport={"width": width, "height": 844})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.route("**/*", fixture["serve"])
            page.goto(base)
            q = page.locator
            expect(q(".monitor")).to_be_visible()
            q(".monitor").click()
            expect(q("#example p").first).to_be_visible()
            q("#find-by-name").click()
            expect(q("#find-text")).to_be_focused()
            expect(q("#region-picker option")).to_have_count(14)
            q("#region-picker").select_option("576")
            expect(q("#type")).to_have_value("region")
            expect(q("#code")).to_have_value("576")
            for days in (1, 30, 7):
                q(f'#ranges button[data-days="{days}"]').click()
                start = date.fromisoformat(q("#from").input_value())
                end = date.fromisoformat(q("#through").input_value())
                assert (end - start).days == days - 1
                expect(q("#code")).to_have_value("576")
            q("#code").fill("575")
            expect(q("#region-picker")).to_have_value("575")
            q("#type").select_option("asn")
            expect(q("#region-picker")).to_have_value("")
            expect(q("#report")).to_be_hidden()

            q("#rogers").click()
            expect(q("#readouts article")).to_have_count(3)
            expect(q("#readouts strong")).to_have_text(["1", "40", "3"])
            # Routing has an isolated reading, a gap and a second run.
            assert q("#readouts path").first.get_attribute("d").count("M") == 2
            active = q('#readouts [data-source="ping-slash24"]')
            active.locator("button").first.click()
            expect(q("#readouts strong")).to_have_text(["No reading", "0", "2"])
            expect(q(".reading").first).to_contain_text("No measurement")
            expect(q("#selection-time")).to_have_text("2022-07-07 00:10 UTC")
            active.locator("button").last.click()
            expect(q("#readouts strong")).to_have_text(["40", "42", "4"])
            expect(q("#signals input").first).to_have_value("3")
            active.locator("a").click()
            expect(q("#signal-1")).to_be_focused()
            q("#signals input").first.press("Home")
            expect(q("#readouts strong")).to_have_text(["40", "50", "3.5"])
            q("#comparison-region").select_option("576")
            query = parse_qs(urlsplit(q("#comparison-link").get_attribute("href")).query)
            assert query == {"type":["region"], "code":["576"], "from":["2022-07-07"], "through":["2022-07-10"]}
            q("#theme").click()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            q("#region-picker").select_option("576")
            q("#submit").click()
            expect(q("#signal-count")).to_have_text("0")
            expect(q("#readings")).to_be_hidden()
            expect(q("#readouts article")).to_have_count(0)
            page.goto(base + "?region=576")
            expect(q("#region-picker")).to_have_value("576")
            page.goto(base + "eastlink/")
            expect(q("#code")).to_have_value("11260")
            expect(q(".network-note")).to_contain_text("Eastlink")
            expect(q(".provider-links [aria-current]")).to_have_text("Eastlink")
            expect(q(".monitor")).to_be_hidden()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            q('a[href$="telus/#carstairs"]').click()
            expect(q("#carstairs")).to_be_visible()
            expect(q("#carstairs")).to_be_in_viewport()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            q(".case-note summary").click()
            expect(q("#carstairs")).to_be_hidden()
            q('.network-note a[href="#carstairs"]').click()
            expect(q("#carstairs")).to_be_visible()
            q('#carstairs a[href*="code=575"]').click()
            expect(q("#region-picker")).to_have_value("575")
            expect(q("#from")).to_have_value("2026-05-19")
            expect(q("#through")).to_have_value("2026-05-20")
            page.goto(base + "?type=asn&code=812&from=2022-07-07&through=2022-07-10")
            expect(q("#readouts article")).to_have_count(3)
            assert not errors, errors
            page.close()
        browser.close()
    print("Outage Scope checks passed for dates, regions, providers, signal comparisons and shared links")


if __name__ == "__main__":
    main()
