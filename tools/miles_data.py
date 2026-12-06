#!/usr/bin/env python3
"""Tesla Robotaxi autonomous miles -> data/miles.json (and the FSD Supervised counters -> data/fsd.json).

What Tesla publishes (checked 6 Dec 2026):
  * tesla.com/robotaxi and tesla.com/robotaxi/safety show "Miles Driven Autonomously" in <span id="robotaxi-fsd-distance">.
    It is NOT a live feed. Tesla's page script starts from a dated anchor and adds a fixed pace:
      robotaxiMilesStart (miles) at robotaxiStartEpochTime, + robotaxiMilesPerMillisecond * elapsed ms.
    The safety page says so too: "the live mileage counter ... estimates miles driven at the fleet's current pace".
  * tesla.com/robotaxi/safety also embeds the measured Safety Results: weekly cumulative autonomous miles per city
    (react-data-tesla_robotaxi_graph_2 JSON), "As of <date>". These are real dated totals.
  * tesla.com/fsd and /fsd/safety counters (FSD Supervised fleet miles) use the same script with their own anchor.
This tool opens those pages in headed Chrome (Tesla blocks plain HTTP clients), reads the rendered counters with
our own timestamp, the anchor constants from the page script, and the weekly measured series.
Rules: never interpolate or edit points. A new anchor is appended to counter.anchors; our reading is appended to
counter.observations. Hand-curated milestones / thirdParty readings are kept verbatim.
Safe: on any failure the previous data files are left untouched (exit 1).
Needs a display: run under `xvfb-run -a` when $DISPLAY is empty (tools/refresh.sh does this).
"""
import asyncio, json, os, re, sys, datetime as dt
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'miles.json')
FSD = os.path.join(ROOT, 'data', 'fsd.json')
RIYADH = dt.timezone(dt.timedelta(hours=3))
PAGES = ['https://www.tesla.com/robotaxi', 'https://www.tesla.com/robotaxi/safety', 'https://www.tesla.com/fsd', 'https://www.tesla.com/fsd/safety']

def now_iso(): return dt.datetime.now(RIYADH).replace(microsecond=0).isoformat()
def num(s): return int(re.sub(r'[^\d]', '', s)) if s and re.search(r'\d', s) else None

async def read_page(ctx, url, scripts):
    pg = await ctx.new_page()
    async def onresp(r):
        if '/assets/js/' in r.url and r.request.resource_type == 'script':
            try:
                t = await r.text()
                if 'robotaxiMilesStart' in t or 'totalMilesStart' in t: scripts.append(t)
            except Exception: pass
    pg.on('response', onresp)
    r = await pg.goto(url, wait_until='domcontentloaded', timeout=90000)
    if not r or r.status != 200: raise SystemExit(f'{url}: HTTP {r.status if r else "none"}')
    vals = {}
    for _ in range(30):
        await pg.wait_for_timeout(1000)
        vals = await pg.evaluate("""() => { const g = id => { const e = document.getElementById(id); return e ? e.textContent : null };
          return { robotaxi: g('robotaxi-fsd-distance'), total: g('total-fsd-mileage'), city: g('city-fsd-mileage') } }""")
        if any(v and re.search(r'\d{6,}', v.replace(',', '')) for v in vals.values()): break
    t = now_iso()
    html = await pg.content()
    await pg.close()
    return t, vals, html

def parse_anchor(js):
    a = {}
    m = re.search(r'robotaxiMilesStart\s*=\s*(\d+)', js); e = re.search(r"robotaxiStartEpochTime\s*=\s*new Date\('([^']+)'\)", js)
    r = re.search(r'robotaxiMilesPerMillisecond\s*=\s*([\d.]+)', js); c = re.search(r'//\s*(DWP-\d+:[^\n]*robotaxi[^\n]*)', js, re.I)
    if m and e and r: a['robotaxi'] = {'miles': int(m.group(1)), 'at': e.group(1), 'perMs': float(r.group(1)), 'comment': c.group(1).strip() if c else None}
    m = re.search(r'totalMilesStart\s*=\s*(\d+)', js); cm = re.search(r'cityMilesStart\s*=\s*(\d+)', js); e = re.search(r"startEpochTime\s*=\s*new Date\('([^']+)'\)", js)
    tr = re.search(r'totalDistancePerMillisecondAdded\s*=\s*useKm\s*\?[^:]*:\s*([\d.]+)\s*/\s*([\d.]+)', js); cr = re.search(r'cityDistancePerMillisecondAdded\s*=\s*useKm\s*\?[^:]*:\s*([\d.]+)\s*/\s*([\d.]+)', js)
    if m and e: a['fsd'] = {'totalMiles': int(m.group(1)), 'cityMiles': int(cm.group(1)) if cm else None, 'at': e.group(1),
                           'totalPerMs': float(tr.group(1)) / float(tr.group(2)) if tr else None, 'cityPerMs': float(cr.group(1)) / float(cr.group(2)) if cr else None}
    return a

def parse_weeks(html):
    m = re.search(r'<script type="application/json" data-info="react-data-tesla_robotaxi_graph_2">(.*?)</script>', html, re.S)
    if not m: return None
    d = json.loads(m.group(1))['data']
    dates = sorted({w['date'] for c in d['cities'] for w in c['weeks']})
    tot = {x: 0 for x in dates}; cities = {}
    for c in d['cities']:
        W = {w['date']: w['totalMiles'] for w in c['weeks']}; last = 0
        for x in dates:
            if x in W: last = W[x]
            tot[x] += last
        cities[c['t_name']] = c['weeks'][-1]['totalMiles']
    weeks = [{'weekStart': x, 'cum': tot[x]} for x in dates]
    return {'asOfLabel': d.get('t_totalNote'), 'weeks': weeks, 'cities': cities,
            'stats': {s['t_label']: s['miles'] for s in d.get('stats', [])}}

async def main():
    scripts = []; reads = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='chrome', headless=False, args=['--disable-blink-features=AutomationControlled', '--no-first-run'])
        ctx = await b.new_context(viewport={'width': 1400, 'height': 900}, locale='en-US')
        for u in PAGES:
            last = None
            for attempt in range(3):
                try: reads[u] = await read_page(ctx, u, scripts); break
                except Exception as e: last = e; await asyncio.sleep(5)
            else: print('failed', u, last)
        await b.close()
    anchor = {}
    for s in scripts: anchor.update(parse_anchor(s))
    if 'robotaxi' not in anchor: raise SystemExit('robotaxi anchor constants not found in Tesla page script; keeping old data')
    rt = reads.get(PAGES[0])
    if not rt or not num(rt[1].get('robotaxi')): raise SystemExit('robotaxi counter not rendered; keeping old data')
    meas = parse_weeks(reads[PAGES[1]][2]) if PAGES[1] in reads else None

    D = json.load(open(OUT))
    C = D['counter']; A = anchor['robotaxi']
    an = {'miles': A['miles'], 'at': A['at'], 'perMs': A['perMs'], 'perDay': round(A['perMs'] * 864e5), 'comment': A['comment'],
          'firstSeen': rt[0], 'src': PAGES[0], 'kind': 'tesla-anchor'}
    if not any(x['miles'] == an['miles'] and x['at'] == an['at'] for x in C['anchors']):
        C['anchors'].append(an); C['anchors'].sort(key=lambda x: x['at']); print('NEW anchor', an['miles'], an['at'])
    obs = {'t': rt[0], 'miles': num(rt[1]['robotaxi']), 'src': PAGES[0], 'kind': 'ours'}
    if PAGES[1] in reads and num(reads[PAGES[1]][1].get('robotaxi')):
        obs['safetyPage'] = num(reads[PAGES[1]][1]['robotaxi'])
    C['observations'].append(obs); C['observations'] = C['observations'][-400:]
    C['latest'] = obs
    if meas and meas['weeks']:
        old = D['measured']['weeks']
        if meas['weeks'][-1]['cum'] < old[-1]['cum']: print('warning: measured series went down, keeping old')
        else:
            if meas['weeks'] != old: print('measured series updated, newest', meas['weeks'][-1])
            D['measured'].update(meas)
    D['checkedAt'] = rt[0]
    fs = anchor.get('fsd')
    if fs:
        D['fsdSupervised'] = {'anchor': fs, 'observed': {u: {'t': reads[u][0], 'total': num(reads[u][1].get('total')), 'city': num(reads[u][1].get('city'))} for u in PAGES[2:] if u in reads}}
    s = json.dumps(D, indent=1, ensure_ascii=False)
    if '\u2014' in s: raise SystemExit('em dash in miles.json')
    open(OUT, 'w').write(s + '\n')
    # FSD Supervised counters for the /fsd page (REFRESH.md, /fsd checklist item 6)
    try:
        F = json.load(open(FSD)); L = F['research']['official_tesla_fsd_site']['live_stats_observed']
        for row in L:
            r = reads.get(row.get('page'))
            if not r: continue
            tot, city = num(r[1].get('total')), num(r[1].get('city'))
            if tot and tot >= row.get('miles_driven', 0):
                row['miles_driven'] = tot; row['miles_driven_label'] = f'{tot:,}'; row['observed_at'] = r[0]
                if city and 'city_miles_driven' in row: row['city_miles_driven'] = city; row['city_miles_driven_label'] = f'{city:,}'
        open(FSD, 'w').write(json.dumps(F, indent=2, ensure_ascii=False) + '\n')
    except Exception as e: print('fsd.json counters not updated:', e)
    print('robotaxi counter', obs['miles'], 'at', obs['t'], '| anchor', A['miles'], A['at'], f"{an['perDay']:,}/day", '| measured', D['measured']['weeks'][-1])

asyncio.run(main())
