#!/usr/bin/env python3
"""Check the Robotaxi miles chart (#miles on /): status, console errors, overflow at 1440 and 390, live counter ticking,
tooltips (hover on desktop, tap on mobile), scale/range/projection buttons. Writes shots/miles-desktop.png and miles-mobile.png.
Usage: python3 tools/miles_shot.py <base url> <outdir>"""
import asyncio, sys, os
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'https://fsdriving.com/').rstrip('/') + '/'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'shots'
async def run(p, name, vw, vh, mobile):
    b = await p.chromium.launch(channel="chrome", headless=True)
    ctx = await b.new_context(viewport={'width': vw, 'height': vh}, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'cloudflareinsights' not in m.text and 'googletagmanager' not in m.text else None)
    r = await pg.goto(BASE, wait_until='networkidle', timeout=90000)
    sec = pg.locator('#miles'); await sec.scroll_into_view_if_needed(); await pg.wait_for_timeout(900)
    a = await pg.locator('#milive').text_content(); await pg.wait_for_timeout(1200); b2 = await pg.locator('#milive').text_content()
    pts = await pg.evaluate('window.__miles && window.__miles.pts')
    ov = await pg.evaluate('document.documentElement.scrollWidth - window.innerWidth')
    box = await pg.locator('#misvg').bounding_box()
    # tooltip on the last measured point area (~ 78% across) and on the right end
    tips = []
    for fx in (0.6, 0.97):
        px, py = box['x'] + box['width'] * fx, box['y'] + box['height'] * 0.3
        if mobile: await pg.touchscreen.tap(px, py)
        else: await pg.mouse.move(px, py)
        await pg.wait_for_timeout(250)
        tips.append((await pg.locator('#mitip').is_visible(), (await pg.locator('#mitip').inner_text()).replace('\n', ' | ')[:140]))
    await pg.locator('.mi-pj button').nth(1).click(force=True); await pg.wait_for_timeout(300)
    pj = await pg.locator('#misvg .miline.p').count()
    await pg.locator('.mi-sc button[data-sc=log]').click(); await pg.wait_for_timeout(200)
    await pg.locator('.mi-sc button[data-sc=lin]').click(); await pg.locator('.mi-pj button[data-g="0"]').click(force=True); await pg.wait_for_timeout(300)
    pj0 = await pg.locator('#misvg .miline.p').count()
    if pj0: errs.append('projection did not switch off')
    # tooltip for the shot (re-measure: the layout can move after the button clicks)
    await pg.add_style_tag(content='.top{position:static!important}')
    await pg.locator('#misvg').scroll_into_view_if_needed(); await pg.wait_for_timeout(200)
    box = await pg.locator('#misvg').bounding_box()
    px, py = box['x'] + box["width"] * (0.9 if mobile else 0.965), box["y"] + box["height"] * 0.3
    if mobile: await pg.touchscreen.tap(px, py)
    else: await pg.mouse.move(px, py)
    await pg.wait_for_timeout(300)
    on = await pg.locator('.mi-pj button.on').get_attribute('data-g')
    if on != '0': errs.append('projection button state changed by the tooltip tap')
    os.makedirs(OUT, exist_ok=True)
    await sec.screenshot(path=os.path.join(OUT, f'miles-{name}.png'))
    print(name, 'status', r.status, 'counter', a, '->', b2, 'ticking', a != b2, 'points', pts, 'overflow', ov, 'tips', tips, 'projection lines', pj, 'errors', errs)
    await b.close()
    return r.status == 200 and a != b2 and pts and ov <= 1 and all(t[0] for t in tips) and pj >= 1 and not errs
async def main():
    async with async_playwright() as p:
        ok = [await run(p, 'desktop', 1440, 1000, False), await run(p, 'mobile', 390, 844, True)]
    sys.exit(0 if all(ok) else 1)
asyncio.run(main())
