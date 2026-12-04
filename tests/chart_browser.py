"""Exercise chart units, linked time selection, missing values and mobile layout."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]/'dist'
BASE='https://coolcode.ca/outagescope/'
start=1657152000
series=[dict(entityType='asn',entityCode='812',datasource=name,step=600,values=values,**{'from':start})
        for name,values in [('bgp',[40,None,1,40]),('ping-slash24',[50,0,40,42]),('merit-nt',[3.5,2,3,4])]]


def serve(route):
    u=urlsplit(route.request.url)
    if u.hostname=='api.ioda.inetintel.cc.gatech.edu':
        data=[series] if '/signals/' in u.path else []
        route.fulfill(json={'data':data},headers={'Access-Control-Allow-Origin':'*'})
    elif route.request.url.startswith(BASE):
        path=ROOT/u.path.removeprefix('/outagescope/')
        route.fulfill(path=str(path/'index.html' if path.is_dir() else path))
    else:
        route.abort()


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (360,1280):
        page=browser.new_page(viewport={'width':width,'height':800})
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.route('**/*',serve)
        page.goto(BASE)
        page.locator('#rogers').click()
        expect(page.locator('.signal-canvas')).to_have_count(3)
        expect(page.locator('.axis-title').first).to_contain_text('visible IPv4 /24 blocks')
        expect(page.locator('.reading').first).to_contain_text('1 visible')
        page.locator('#signals button').nth(1).click()
        expect(page.locator('.reading').first).to_contain_text('No measurement')
        expect(page.locator('.reading').nth(1)).to_contain_text('0 responsive')
        expect(page.locator('.reading').last).to_contain_text('2 distinct source IPs per minute')
        page.locator('#zoom').check()
        page.locator('#signals input').first.press('ArrowRight')
        expect(page.locator('.reading').first).to_contain_text('1 visible')
        page.locator('.signal-table summary').first.click()
        expect(page.locator('.signal-table').first.locator('tbody tr')).to_have_count(4)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
        assert not errors,errors
        page.close()
    browser.close()
print('Linked chart checks passed')
