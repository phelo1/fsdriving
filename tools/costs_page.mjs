// Builds dist/costs/index.html. Data: data/costs.json (sourced, labelled) and data/economics.json (Tesla fare benchmark).
// Client script: tools/costs_client.js (inlined). Every number is tagged company, analyst, press, derived or tracked.
import fs from 'node:fs'; import path from 'node:path';
export function costsHtml({ C, E, esc, headTags, topHeader, footerHtml, css, root }) {
  const CLIENT = fs.readFileSync(path.join(root, 'tools/costs_client.js'), 'utf8');
  const U = C.ubs, A = C.ark, T = C.tesla, M = C.ms, H = C.human;
  const rt = E.benchmarks.find(b => b.id === 'rt-90d');
  const usd = v => '$' + v.toFixed(2), usd0 = v => '$' + Math.round(v).toLocaleString('en-US');
  const a = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  const tag = (k, t) => `<span class="ctag ${k}">${esc(t || C.kinds[k])}</span>`;
  const L = Object.fromEntries(C.lines.map(l => [l.k, l]));
  const SCALE = 1.8;
  // chart rows -------------------------------------------------------------
  const seg = (lines, who) => C.lines.filter(l => lines[l.k] > 0).map(l => `<i class="cseg" data-k="${l.k}" data-v="${lines[l.k].toFixed(3)}" data-who="${esc(who)}" style="--w:${(lines[l.k] / SCALE * 100).toFixed(3)}%;--c:${l.color}" tabindex="0" aria-label="${esc(l.label)} ${usd(lines[l.k])}"></i>`).join('');
  const row = ({ label, sub, kind, total, lines, approx, who, flag }) => `<div class="crow${lines ? '' : ' tot'}"><div class="crl"><b>${esc(label)}</b><span>${esc(sub || '')}</span>${tag(kind)}</div><div class="crb"><div class="crt">${lines ? seg(lines, who || label) : `<i class="cseg one" style="--w:${(total / SCALE * 100).toFixed(3)}%" aria-label="${esc(label)} ${usd(total)}"></i>`}<em>${approx ? '~' : ''}${usd(total)}</em></div></div>${flag ? `<p class="crf">${flag}</p>` : ''}</div>`;
  const ubsRows = U.years.map((y, i) => {
    const lines = {}; for (const l of ['dep', 'ins', 'maint', 'clean', 'energy', 'reg', 'pay', 'remote']) lines[l] = U.perMile[l][i];
    return row({ label: `Tesla Network ${y}`, sub: 'UBS, per mile', kind: 'analyst', total: U.perMile.total[i], lines, who: `UBS ${y}`, flag: y === 2040 ? 'The chart in the X post. Total as printed; cents are rounded, so the parts can differ from the total by a cent.' : '' });
  }).join('');
  const arkNames = [['Waymo 5th gen 2025E', 'ARK, early launch'], ['Refreshed Model Y 2025E', 'ARK, early launch'], ['Waymo 6th gen 2030E', 'ARK, at scale'], ['Cybercab 2030E', 'ARK, at scale']];
  const arkRows = A.models.map((m, i) => row({ label: arkNames[i][0], sub: arkNames[i][1] + ', per mile', kind: 'analyst', total: m.total, lines: m.lines, approx: true, who: `ARK ${arkNames[i][0]}` })).join('');
  const msRows = C.morganStanley.map(m => row({ label: m.label, sub: `Morgan Stanley, ${m.date}`, kind: m.kind, total: m.total })).join('');
  const aa = H.aaa, n15 = aa.milesPerYear;
  const aaaLines = { dep: aa.dep / n15, ins: aa.insurance / n15, maint: aa.maintPerMile, energy: aa.fuelPerMile, reg: aa.reg / n15, fin: aa.finance / n15 };
  const humanRows = row({ label: 'Average new car, owner-driven', sub: 'AAA 2026, 15,000 miles a year', kind: 'derived', total: aa.total15, lines: aaaLines, who: 'AAA 15k miles' })
    + row({ label: 'Same car at 20,000 miles a year', sub: 'AAA 2026, total only', kind: 'analyst', total: aa.total20 })
    + row({ label: 'IRS business mileage rate', sub: 'Jul to Dec 2026, a tax rate, not a cost study', kind: 'company', total: H.irs });
  const tgtRows = row({ label: "Tesla's cost target", sub: 'CFO, per paid Robotaxi mile, Q3 call', kind: 'company', total: T.target })
    + row({ label: "Musk's Cybercab figure", sub: 'Via Teslarati, Jan 2026, "full considered"', kind: 'press', total: T.muskPerMile });
  const legend = C.lines.map(l => `<button type="button" class="clg" data-k="${l.k}" style="--c:${l.color}" aria-pressed="false"><i></i>${esc(l.label)}</button>`).join('');
  const lineX = v => (v / SCALE * 100).toFixed(3);
  const chart = `<div class="cchart" id="cchart">
  <div class="clegend" role="group" aria-label="Highlight a cost line">${legend}<button type="button" class="clg clr" id="clr" hidden>Clear</button></div>
  <div class="cplot" style="--t:${lineX(T.target)}%;--m:${lineX(T.muskPerMile)}%">
    <div class="cmarks" aria-hidden="true"><div class="cmark" style="left:${lineX(T.muskPerMile)}%"><span>$0.20 Musk</span></div><div class="cmark tg" style="left:${lineX(T.target)}%"><span>$0.30 Tesla target</span></div></div>
    <h3 class="cgh">UBS: Tesla Network cost per mile, 2027 to 2040 ${tag('analyst')}</h3>${ubsRows}
    <h3 class="cgh">ARK Invest: cost per mile, 2025E and 2030E ${tag('analyst')}</h3>${arkRows}
    <h3 class="cgh">Morgan Stanley: totals only, no split published</h3>${msRows}
    <h3 class="cgh">Human-driven cars, for contrast</h3>${humanRows}
    <h3 class="cgh">What Tesla has said</h3>${tgtRows}
  </div>
  <div class="caxis" aria-hidden="true"><div class="cax">${[0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8].map(v => `<span style="left:${lineX(v)}%">${v === 0 ? '$0' : usd(v)}</span>`).join('')}</div></div>
  <div class="ctip" id="ctip" hidden></div>
</div>`;
  // line by line -----------------------------------------------------------
  const ui = i => U.perMile; const pv = k => U.perVehicle[k];
  const mile = (k, i) => usd(U.perMile[k][i]);
  const cards = [
    { k: 'dep', t: 'Depreciation', big: `${usd(U.perMile.dep[0])} to ${usd(U.perMile.dep[3])}`, sub: 'UBS per mile, 2027 to 2040',
      li: [`UBS per vehicle: ${usd0(pv('dep')[0])} a year in 2027, ${usd0(pv('dep')[3])} in 2040 ${tag('analyst')}`,
        `ARK: about $0.02 for Cybercab 2030E, $0.11 for Waymo 6th gen 2030E, $0.36 for Waymo 5th gen 2025E ${tag('analyst')}`,
        `Purchase price inputs: Tesla's vehicle about ${usd0(M.teslaVehicle)} and Waymo's about ${usd0(M.waymoVehicle)}, per ${a(M.janUrl, 'Morgan Stanley (Jan 2026)')} and ${a(M.podcastUrl, 'Morgan Stanley (Aug 2026)')} ${tag('analyst')}`,
        `Cybercab invite-only sale price ${usd0(T.cybercabPrice)} plus ${usd0(T.cybercabSub)} a month, per ${a(T.cybercabUrl, 'Electrek')}. That is what buyers pay, not what it costs Tesla to build. Tesla has not published a Cybercab build cost ${tag('company', 'Company price')}`,
        `Lifespan in miles: no source gives one for Tesla. UBS's per vehicle and per mile figures imply the fleet averages about 65,000 miles a year in 2027 and about 134,000 in 2040 ${tag('derived')}`,
        `Human car for contrast: AAA counts ${usd0(aa.dep)} a year of lost value, about ${usd(aa.dep / n15)} a mile at 15,000 miles ${tag('derived')}`],
      f: 'Cost per mile = (price minus resale value) divided by lifetime miles. Higher utilisation does not change this, it only means the car reaches its mileage cap sooner.' },
    { k: 'ins', t: 'Insurance', big: '$0.01 to $0.30', sub: 'the spread between sources',
      li: [`UBS: ${usd(U.perMile.ins[0])} a mile in every year, ${usd0(pv('ins')[0])} per vehicle in 2027 rising to ${usd0(pv('ins')[3])} in 2040 ${tag('analyst')}`,
        `ARK: about $0.01 for Cybercab 2030E, $0.03 for Waymo 6th gen 2030E ${tag('analyst')}`,
        `Morgan Stanley: "about 30 cents per mile on our estimate", called one of the largest cost buckets, in ${a(M.podcastUrl, 'its Aug 2026 podcast')} ${tag('analyst')}`,
        `Human car: AAA full-coverage ${usd0(aa.insurance)} a year, about ${usd(aa.insurance / n15)} a mile at 15,000 miles ${tag('derived')}`,
        `Cybercab buyers: Tesla's subscription agreement makes the owner responsible for registration, insurance, parking, charging and cleaning, per ${a(T.cybercabUrl2, '24/7 Wall St')} ${tag('press')}`],
      f: 'The biggest disagreement on the page: about a thirty-fold gap between the lowest and the highest estimate.' },
    { k: 'energy', t: 'Charging or fuel', big: usd(U.perMile.energy[3]), sub: 'UBS per mile, every year',
      li: [`UBS: ${usd(U.perMile.energy[0])} a mile, ${usd0(pv('energy')[0])} per vehicle in 2027 and ${usd0(pv('energy')[3])} in 2040 ${tag('analyst')}`,
        `ARK: about $0.02 for Cybercab 2030E, $0.03 for Waymo 6th gen, $0.07 for Waymo 5th gen ${tag('analyst')}`,
        `AAA prices EV charging at 18 cents a kWh and petrol cars at 17.3 cents a mile in 2026 ${a(H.aaaUrl, 'AAA')} ${tag('analyst', 'Published study')}`,
        `At 18 cents a kWh, $0.05 a mile works out to about 0.28 kWh per mile ${tag('derived')}`],
      f: 'Cost per mile = kWh per mile times price per kWh.' },
    { k: 'clean', t: 'Cleaning', big: usd(U.perMile.clean[3]), sub: 'UBS per mile, every year',
      li: [`UBS: ${usd(U.perMile.clean[0])} a mile, ${usd0(pv('clean')[0])} per vehicle in 2027 and ${usd0(pv('clean')[3])} in 2040 ${tag('analyst')}`,
        `In every year UBS sets cleaning exactly equal to charging, so the two always match ${tag('derived')}`,
        `Tesla's CFO named cleaning, fleet management and pickup and drop-off as costs "being dialed in" on the ${a(T.targetUrl, 'Q3 2026 call')} ${tag('company')}`,
        `ARK and the AAA human-car study have no cleaning line`],
      f: 'No operator publishes a cleaning cost. Treat every cleaning number as a model input.' },
    { k: 'maint', t: 'Maintenance and tires', big: usd(U.perMile.maint[3]), sub: 'UBS per mile, every year',
      li: [`UBS: ${usd(U.perMile.maint[0])} a mile, ${usd0(pv('maint')[0])} per vehicle in 2027 and ${usd0(pv('maint')[3])} in 2040 ${tag('analyst')}`,
        `In every year UBS sets maintenance exactly equal to insurance ${tag('derived')}`,
        `ARK: about $0.01 for Cybercab 2030E, $0.04 for Waymo 6th gen, $0.10 for Waymo 5th gen ${tag('analyst')}`,
        `Human car: AAA maintenance, repair and tires 11.7 cents a mile ${a(H.aaaUrl, 'AAA 2026')} ${tag('analyst', 'Published study')}`],
      f: '' },
    { k: 'reg', t: 'Registration and tax', big: `${usd(U.perMile.reg[0])} to ${usd(U.perMile.reg[3])}`, sub: 'UBS "AV registration"',
      li: [`UBS: ${usd0(pv('reg')[0])} per vehicle every year, so the per mile figure falls as miles rise ${tag('analyst')}`,
        `ARK has a "Tax" line, about $0.02 for Cybercab 2030E and $0.05 for Waymo 6th gen. ARK does not define it ${tag('analyst')}`,
        `Human car: AAA licence, registration and taxes ${usd0(aa.reg)} a year, about ${usd(aa.reg / n15)} a mile ${tag('derived')}`],
      f: 'A flat yearly fee spread over more miles gets cheaper per mile as utilisation rises.' },
    { k: 'pay', t: 'Payment processing', big: `${usd(U.perMile.pay[0])} to ${usd(U.perMile.pay[3])}`, sub: 'UBS per mile',
      li: [`UBS: ${usd0(pv('pay')[0])} per vehicle in 2027, ${usd0(pv('pay')[3])} in 2040 ${tag('analyst')}`,
        `Only UBS has this line. ARK and Morgan Stanley do not break it out`,
        `Card fees scale with fares, not miles, so a lower fare per mile (UBS has Tesla's price per mile falling from $1.80 in 2026 to $1.07 in 2040, per ${a(U.allInUrl, 'AktienCheck')}) shrinks this line ${tag('press')}`],
      f: '' },
    { k: 'remote', t: 'Remote supervision and ops support', big: `${usd(U.perMile.remote[0])} to ${usd(U.perMile.remote[3])}`, sub: 'UBS "teleoperations"',
      li: [`UBS: ${usd0(pv('remote')[0])} per vehicle in 2027, ${usd0(pv('remote')[3])} in 2040 ${tag('analyst')}`,
        `ARK "operations support": about $0.24 for Waymo 5th gen and Model Y 2025E, about $0.03 for Cybercab and Waymo 6th gen 2030E ${tag('analyst')}`,
        `Morgan Stanley says remote-assistance ratios have moved from about 1 operator per 20 to 40 vehicles to 50 to 60, and could reach 1 per 100. It said this while discussing Chinese operators ${a(M.podcastUrl, 'Aug 2026')} ${tag('analyst')}`,
        `Payments cost 2.7 times as much as supervision in UBS's 2040 column: ${usd0(pv('pay')[3])} against ${usd0(pv('remote')[3])} per vehicle ${tag('derived')}`],
      f: 'This is the line that falls fastest in both models: UBS from $0.06 to $0.01, ARK from about $0.24 to about $0.03.' },
    { k: 'park', t: 'Parking and depot', big: '$0.02 to $0.05', sub: 'ARK per mile',
      li: [`ARK: about $0.02 for Cybercab 2030E, $0.02 for Waymo 6th gen, $0.04 for Waymo 5th gen ${tag('analyst')}`,
        `Morgan Stanley lists parking among its cost lines but gives no figure`,
        `UBS Figure 8 has no parking line`],
      f: '' },
    { k: 'over', t: 'Software and overhead', big: usd(U.allInPerMile['2040'] - U.perMile.total[3]), sub: 'implied by UBS, 2040',
      li: [`Not on UBS's Figure 8. AktienCheck reports UBS's all-in cost per mile as $2.55 (2027), $1.06 (2030), $0.76 (2035) and $0.60 (2040) ${tag('press')}`,
        `The gap to Figure 8's totals is about $1.88, $0.43, $0.20 and $0.12 a mile. We assume both use the same basis, which we could not confirm ${tag('derived')}`,
        `The same report says UBS has general operating costs per vehicle falling from about $389,000 in 2026 to about $52,000 in 2028 ${a(U.allInUrl, 'AktienCheck')} ${tag('press')}`,
        `Morgan Stanley says its Tesla and Waymo figures leave out the large up-front cost of building the driving software ${a('https://sherwood.news/tech/robotaxis-are-the-new-millennial-lifestyle-subsidy/', 'Sherwood')} ${tag('press')}`],
      f: 'In UBS\'s model overhead falls fast as the fleet grows, from about $1.88 a mile in 2027 to about $0.12 in 2040.' }
  ];
  const cardHtml = cards.map(c => `<article class="cln" id="l-${c.k}"><div class="clnh"><span class="clsw" style="background:${(L[c.k] || { color: '#ff9f43' }).color}"></span><h3>${esc(c.t)}</h3></div><p class="clbig"><b>${c.big}</b><span>${esc(c.sub)}</span></p><ul>${c.li.map(x => `<li>${x}</li>`).join('')}</ul>${c.f ? `<p class="clf">${c.f}</p>` : ''}</article>`).join('');
  // checking the post ---------------------------------------------------------
  const r = (x, y) => (x / y).toFixed(2);
  const verdicts = [
    ['By 2040, insuring a robotaxi costs 4x as much as depreciation', `${usd0(pv('ins')[3])} against ${usd0(pv('dep')[3])} per vehicle is ${r(pv('ins')[3], pv('dep')[3])}x. Per mile it is $0.15 against $0.04, 3.75x on the rounded cents.`, 'ok', 'Checks out, with a catch: this is UBS expecting it, not Tesla.'],
    ['Depreciation is just 8% of total fleet cost', `${usd0(pv('dep')[3])} of ${usd0(pv('total')[3])} is ${(pv('dep')[3] / pv('total')[3] * 100).toFixed(1)}%.`, 'ok', 'Checks out on the chart.'],
    ['It costs as much to clean a robotaxi as to charge one', `Both are ${usd0(pv('clean')[3])} a vehicle and $0.05 a mile in 2040.`, 'part', 'True on the chart, but UBS sets the two equal in every year (2027, 2030, 2035 and 2040), so it is a modelling choice, not a finding.'],
    ['Payments cost nearly 3x as much as remote supervision', `${usd0(pv('pay')[3])} against ${usd0(pv('remote')[3])} per vehicle is ${r(pv('pay')[3], pv('remote')[3])}x. On the rounded per mile cents it is $0.02 against $0.01, 2x.`, 'ok', 'Checks out per vehicle.'],
    ['Insurance is half of Tesla\'s $0.30 per mile cost target', `$0.15 divided by $0.30 is 50%. But inside UBS's own 2040 total of $0.48, insurance is ${(pv('ins')[3] / pv('total')[3] * 100).toFixed(0)}%.`, 'part', 'The arithmetic works, but it sets a UBS 2040 insurance estimate against a Tesla target. The two are not the same scope, and UBS prints $0.48 for the running costs alone.'],
    ['$0.30 per mile is Tesla\'s own cost target', `Tesla's CFO on the Q3 2026 call: "${T.targetQuote}" Later he calls it "our $0.30 target".`, 'ok', 'Confirmed as a company target. He said it is per paid Robotaxi mile, and that Tesla is not there today. Tesla has not published a breakdown of it.'],
    ['Proving the cars are safer may matter more than building them cheaper', 'An opinion, not a figure.', 'opin', 'Not checkable. For what it is worth, Morgan Stanley names utilisation and insurance as its two biggest drivers, and ARK says vehicle cost dominates early and utilisation at scale.']
  ];
  const vrows = verdicts.map(([c, ev, v, note]) => `<tr><th>${esc(c)}</th><td>${ev}</td><td><span class="cv ${v}">${{ ok: 'Holds', part: 'Partly', opin: 'Opinion' }[v]}</span> ${note}</td></tr>`).join('');
  // calculator markup -------------------------------------------------------------
  const sl = (id, label, min, max, step, hint) => `<label class="esl"><span class="esl-h"><span>${label}</span><output id="o-${id}" for="s-${id}"></output></span><input type="range" id="s-${id}" min="${min}" max="${max}" step="${step}" data-k="${id}"><small>${hint}</small></label>`;
  const presets = [['ubs27', 'UBS 2027'], ['ubs30', 'UBS 2030'], ['ubs35', 'UBS 2035'], ['ubs40', 'UBS 2040'], ['arkw5', 'ARK Waymo 2025'], ['arkmy', 'ARK Model Y 2025'], ['arkw6', 'ARK Waymo 2030'], ['arkcc', 'ARK Cybercab 2030']].map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="false">${l}</button>`).join('');
  const cfg = {
    lines: C.lines.map(l => ({ k: l.k, label: l.label, color: l.color })).concat([{ k: 'over', label: 'Software and overhead', color: '#ff9f43' }]),
    ubs: U.years.map((y, i) => ({ id: 'ubs' + String(y).slice(2), lines: Object.fromEntries(['dep', 'ins', 'maint', 'clean', 'energy', 'reg', 'pay', 'remote'].map(k => [k, U.perMile[k][i]])), total: U.perMile.total[i] })),
    ark: A.models.map((m, i) => ({ id: ['arkw5', 'arkmy', 'arkw6', 'arkcc'][i], lines: m.lines, total: m.total })),
    target: T.target, musk: T.muskPerMile, ubs40: U.perMile.total[3], msTesla: 0.74, msWaymo: 1.36,
    fare: rt.tesla.fare, trip: rt.tesla.trip, farePM: rt.tesla.perMile, human15: aa.total15
  };
  const body = `<main>
<section class="chero ehero cohero">
  <p class="ekick"><span class="hxlive"></span>Cost per mile · analyst models, not company data</p>
  <h1 class="hxh">What does a robotaxi <em>cost to run</em>, mile by mile?</h1>
  <p class="clede">Insurance, depreciation, charging, cleaning, remote supervision and the rest, side by side from UBS, ARK and Morgan Stanley, against what Tesla has actually said and what a human-driven car costs. Then run your own numbers.</p>
  <div class="ejump"><a href="#compare">Side by side</a><a href="#lines">Line by line</a><a href="#check">The UBS 2040 chart</a><a href="#calc">Calculator</a><a href="#sources">Sources</a><a href="/economics/">Fleet revenue estimator</a></div>
  <p class="elbl fact">Headline numbers</p>
  <div class="efacts">
    <div class="ef"><b>${usd(T.target)}</b><span>Tesla's cost target per paid Robotaxi mile. Not reached yet, says the CFO, ${a(T.targetUrl, 'Q3 2026 call')} ${tag('company')}</span></div>
    <div class="ef"><b>${usd(U.perMile.total[3])}</b><span>UBS's 2040 running cost per mile for Tesla's network, down from ${usd(U.perMile.total[0])} in 2027, ${a(U.chartUrl, 'chart')} ${tag('analyst')}</span></div>
    <div class="ef"><b>$1.36 to $1.43</b><span>Morgan Stanley's Waymo cost per mile today, against $0.74 to $0.81 for Tesla, ${a('https://sherwood.news/tech/robotaxis-are-the-new-millennial-lifestyle-subsidy/', 'Sherwood')} ${tag('analyst')}</span></div>
    <div class="ef"><b>${usd(rt.tesla.perMile)}</b><span>Tesla's median fare per paid mile on rider receipts, 90 days to 26 Nov 2026, ${a(rt.source.url, 'Robotaxi Tracker')} ${tag('tracked')}</span></div>
  </div>
</section>
<section class="csec ccmp" id="compare" aria-labelledby="c-h">
  <p class="elbl est">Analyst projections</p>
  <h2 id="c-h" class="ch2">Every model on one scale</h2>
  <p class="cnote">Each bar is cost per mile, stacked by line. Hover or tap a segment for its value, or pick a line in the legend to follow it down the page. ARK publishes no data labels, so its splits are measured from the chart bars and are good to about a cent. Bars with no split are totals only. The dashed lines are Tesla's own $0.30 target and the $0.20 figure Musk has been quoted on.</p>
  ${chart}
  <p class="emeta">Read with care: UBS and ARK define "per mile" in their own way, Tesla's $0.30 is per <i>paid</i> mile, and none of these include every company cost. Morgan Stanley's two April 2026 Tesla figures ($0.74 and $0.81) and its two Waymo figures ($1.36 and $1.43) are reported differently by different outlets and we could not reconcile them, so both are shown.</p>
</section>
<section class="csec" id="lines" aria-labelledby="l-h">
  <p class="elbl est">Line by line</p>
  <h2 id="l-h" class="ch2">What each source says about each cost</h2>
  <div class="clns">${cardHtml}</div>
</section>
<section class="csec" id="check" aria-labelledby="k-h">
  <p class="elbl fact">Fact-check</p>
  <h2 id="k-h" class="ch2">Checking the UBS 2040 chart that went round on X</h2>
  <p class="cnote">${a(U.postUrl, 'Shay Boloor (Futurum Group), 11 Dec 2026')} posted ${a(U.chartUrl, 'this table')}, credited "UBSe" (UBS estimates). Its content, a Tesla Network fleet of Tesla-owned and contributed cars, fits UBS's ${a(U.noteUrl, '24 Nov 2026 note by Joseph Spak')}, summarised by ${a(U.summaryUrl, 'Proactive Investors')}. UBS research is not public, so we could not open the note and cannot confirm that this exact figure comes from it. We only use what the chart prints.</p>
  <div class="ctw"><table class="ctab"><thead><tr><th>Claim in the post</th><th>What the chart gives</th><th>Verdict</th></tr></thead><tbody>${vrows}</tbody></table></div>
</section>
<section class="csec ccalc" id="calc" aria-labelledby="x-h">
  <div class="emh"><div><p class="elbl est">Modelled estimate</p><h2 id="x-h" class="ch2">Your own cost per mile</h2></div>
  <div class="eps ccps" role="group" aria-label="Load a source's numbers">${presets}<span class="ecustom" hidden>Custom</span></div></div>
  <p class="epwhy" id="cwhy"></p>
  <div class="ekpis" aria-live="polite">
    <div class="ek hi"><span>Cost per vehicle mile</span><b id="k-vm"></b><small id="k-vm-s"></small></div>
    <div class="ek"><span>Cost per paid mile</span><b id="k-pm"></b><small id="k-pm-s"></small></div>
    <div class="ek"><span>Margin per trip</span><b id="k-mt"></b><small id="k-mt-s"></small></div>
    <div class="ek"><span>Contribution per car per year</span><b id="k-yr"></b><small id="k-yr-s"></small></div>
  </div>
  <div class="egrid cgrid">
    <div class="ectl">
      <p class="cgl">Vehicle and use</p>
      ${sl('price', 'Vehicle cost', 15000, 160000, 500, `Tesla about ${usd0(M.teslaVehicle)}, Waymo about ${usd0(M.waymoVehicle)} (Morgan Stanley). Cybercab invite price ${usd0(T.cybercabPrice)}`)}
      ${sl('resale', 'Value left at end of life', 0, 40, 1, 'Share of the price you get back. Your assumption')}
      ${sl('life', 'Lifespan in miles', 100000, 500000, 10000, 'No public source for Tesla. Your assumption')}
      ${sl('mpd', 'Miles driven per day', 50, 450, 5, 'UBS implies about 180 a day in 2027 and about 370 in 2040 (derived)')}
      ${sl('paid', 'Share of miles with a paying rider', 40, 100, 1, 'UBS paid-mile share goes from 60% to about 70%, per SignalAnalytic')}
      <p class="cgl">Running cost per mile</p>
      ${sl('ins', 'Insurance', 0, 0.4, 0.01, 'Sources range from $0.01 (ARK) to $0.30 (Morgan Stanley)')}
      ${sl('maint', 'Maintenance and tires', 0, 0.3, 0.01, 'UBS $0.15, ARK $0.01 to $0.10, AAA human car $0.12')}
      ${sl('clean', 'Cleaning', 0, 0.15, 0.01, 'UBS $0.05')}
      ${sl('energy', 'Charging', 0, 0.2, 0.01, 'UBS $0.05. AAA EV rate 18 cents a kWh')}
      ${sl('reg', 'Registration and tax', 0, 0.2, 0.01, 'UBS $0.01 to $0.02')}
      ${sl('pay', 'Payment processing', 0, 0.1, 0.01, 'UBS $0.02 to $0.04')}
      ${sl('remote', 'Remote supervision and ops', 0, 0.3, 0.01, 'UBS $0.01 to $0.06, ARK $0.03 to $0.24')}
      ${sl('park', 'Parking and depot', 0, 0.1, 0.01, 'ARK about $0.02 to $0.05')}
      ${sl('over', 'Software and overhead', 0, 0.6, 0.01, 'Not in UBS Figure 8. Implied gap to UBS all-in is $0.12 in 2040 (derived)')}
      <p class="cgl">Fare</p>
      ${sl('fare', 'Fare per trip', 5, 30, 0.01, `Tracked: Tesla median ${usd(rt.tesla.fare)}, receipts include tax`)}
      ${sl('trip', 'Miles per trip', 1, 12, 0.1, `Tracked: Tesla median ${rt.tesla.trip} miles`)}
    </div>
    <div class="echart ccout">
      <div class="ech"><b>Cost per vehicle mile, stacked</b></div>
      <div class="ccbar" id="ccbar" role="img" aria-label="Your cost per mile, stacked by line"></div>
      <div class="ccref" id="ccref"></div>
      <div class="ccleg" id="ccleg"></div>
      <div class="cctrip" id="cctrip" aria-live="polite"></div>
      <p class="emeta">Margin per trip = the fare minus the running cost of the miles driven to earn it (cost per paid mile times trip miles). The fare includes tax, and the lines leave out costs that are not in these sources, such as driving-software development and any safety-monitor pay. Tracked median fare per mile is ${usd(rt.tesla.perMile)} and median trip ${rt.tesla.trip} miles, but a median of fares and a median of per mile prices do not multiply, so the calculator uses the median fare of ${usd(rt.tesla.fare)} directly.</p>
    </div>
  </div>
  <details class="eform"><summary>How the calculator works</summary><div class="efb"><ul>
    <li><b>Depreciation per mile</b> = vehicle cost times (1 minus value left) divided by lifespan miles. Presets set depreciation straight from the source, and any move of a vehicle slider switches to this formula.</li>
    <li><b>Cost per vehicle mile</b> = depreciation plus the nine running lines. <b>Cost per paid mile</b> = that divided by the paid share.</li>
    <li><b>Contribution per car per year</b> = (fare per paid mile times paid share minus cost per vehicle mile) times miles per year. Fare per paid mile = fare per trip divided by miles per trip.</li>
    <li>Yearly miles = miles per day times 365. Years of life = lifespan miles divided by yearly miles. Over 10 years a taxi is unlikely to last, so watch that figure.</li>
    <li>Preset numbers are the published cents. ARK's are measured from its chart, UBS's are as printed. They are analyst projections, not Tesla guidance.</li>
  </ul></div></details>
</section>
<section class="csec" id="human" aria-labelledby="h-h">
  <p class="elbl fact">Contrast</p>
  <h2 id="h-h" class="ch2">What a human-driven car costs per mile</h2>
  <div class="ebs">
    <article class="eb"><div class="ebh"><span class="ebk study">Published study</span><span class="ebd">AAA, 2026</span></div><h3>Owning a new car: ${usd(aa.total15)} a mile</h3>
      <p class="etk">At 15,000 miles a year. It is $1.10 at 10,000 miles and $0.74 at 20,000. The same car costs less per mile the more it drives.</p>
      <div class="ebf"><span class="esrc">${a(H.aaaUrl, 'AAA Your Driving Costs 2026')}</span></div></article>
    <article class="eb"><div class="ebh"><span class="ebk card">Tax rate</span><span class="ebd">IRS, Jul to Dec 2026</span></div><h3>IRS business rate: ${usd(H.irs)} a mile</h3>
      <p class="etk">A deduction rate set from an annual cost study. It was 72.5 cents for Jan to Jun 2026. It covers a driver's car costs, not a driver's pay.</p>
      <div class="ebf"><span class="esrc">${a(H.irsUrl, 'IRS standard mileage rates')}</span></div></article>
    <article class="eb"><div class="ebh"><span class="ebk study">Analyst</span><span class="ebd">Morgan Stanley, Apr 2026</span></div><h3>Human rideshare cost: $1.71 a mile</h3>
      <p class="etk">Reported second-hand, against $1.43 for Waymo and $0.81 for Tesla in the same comparison.</p>
      <div class="ebf"><span class="esrc">${a('https://autonomixinvestor.com/robotaxi-cost-per-mile/', 'Autonomix Investor')}</span></div></article>
    <article class="eb"><div class="ebh"><span class="ebk receipts">Price, not cost</span><span class="ebd">ARK, 2025 dollars</span></div><h3>What riders pay: $2.80 a mile in US ride-hail</h3>
      <p class="etk">ARK puts a personal car at $0.80, Chinese ride-hail at $0.50, and a scaled robotaxi at $0.25 a mile by 2035. Prices, not costs.</p>
      <div class="ebf"><span class="esrc">${a(A.url, 'ARK Big Ideas 2026, p.97')}</span></div></article>
  </div>
</section>
<section class="csec" id="sources" aria-labelledby="s-h">
  <p class="elbl fact">Sources</p>
  <h2 id="s-h" class="ch2">Where every number comes from</h2>
  <ul class="csrc">
    <li>${tag('analyst')} ${a(U.chartUrl, 'UBS Figure 8 as posted')} (chart credited UBSe), ${a(U.postUrl, "Shay Boloor's post")}, and ${a(U.noteUrl, 'SignalAnalytic')} and ${a(U.summaryUrl, 'Proactive Investors')} summaries of the 24 Nov 2026 UBS note.</li>
    <li>${tag('press')} ${a(U.allInUrl, 'AktienCheck on the UBS model')}, 10 Dec 2026: all-in cost per mile and general operating cost per vehicle.</li>
    <li>${tag('analyst')} ${a(A.url, 'ARK Invest, Big Ideas 2026')}, page 97, and ${a(A.newsletterUrl, 'ARK newsletter, 2 Feb 2026')}. ARK publishes no data labels, so our splits are measured from the bars. Press reports of Cybercab at "$0.20" and Waymo 6th gen at "$0.40" do not match the bars, which measure about $0.14 and $0.31.</li>
    <li>${tag('analyst')} Morgan Stanley: ${a(M.podcastUrl, 'Aug 2026 podcast, insurance about 30 cents a mile')}, ${a(M.janUrl, 'Jan 2026 podcast, Tesla vehicle about $35,000')}, ${a('https://sherwood.news/tech/where-morgan-stanley-thinks-autonomous-taxis-will-be-in-2032/', 'Sherwood, Dec 2025')}, ${a('https://sherwood.news/tech/robotaxis-are-the-new-millennial-lifestyle-subsidy/', 'Sherwood, Apr 2026')}, ${a('https://tesorb.com/tesla-robotaxi-cost-per-mile-vs-waymo/', 'Tesorb')}, ${a('https://autonomixinvestor.com/robotaxi-cost-per-mile/', 'Autonomix Investor')}.</li>
    <li>${tag('company')} Tesla: ${a(T.targetUrl, 'Q3 2026 earnings call transcript')} (also ${a(T.targetAltUrl, 'Motley Fool')}) for the $0.30 target, ${a(T.q3Url, 'Q3 2026 update, SEC 8-K exhibit 99.1')}, ${a(T.cybercabUrl, 'Electrek on Cybercab orders')} and ${a(T.cybercabUrl2, '24/7 Wall St')} for the $29,990 price and $299 subscription.</li>
    <li>${tag('press')} ${a(T.muskUrl, 'Teslarati, 22 Jan 2026')}: Musk has described $0.20 a mile as the "full considered" Cybercab cost. We could not find Tesla itself publishing it.</li>
    <li>${tag('analyst')} ${a(H.aaaUrl, 'AAA Your Driving Costs 2026')}, ${a(H.irsUrl, 'IRS standard mileage rates')}.</li>
    <li>${tag('tracked')} Tesla fare and trip length: ${a(rt.source.url, 'Robotaxi Tracker pricing')}, via our ${a('/economics/#pricing', 'fare benchmarks')}.</li>
    <li>${tag('derived')} Anything marked derived is our own arithmetic on the numbers above. The data lives in ${a('https://github.com/phelo1/fsdriving/blob/main/data/costs.json', 'data/costs.json')}.</li>
  </ul>
</section>
</main>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${headTags({ title: 'Robotaxi cost per mile, line by line: Tesla vs Waymo vs human | FSDriving', desc: 'Insurance, depreciation, charging, cleaning and remote supervision per mile, from UBS, ARK and Morgan Stanley, against Tesla\'s $0.30 target and human-driven cars. Sourced, with a cost per mile calculator.', path: 'costs' })}
<style>${css}</style></head><body class="cpage epage costpage">
<div class="grain" aria-hidden="true"></div>
${topHeader('costs')}
${body}
${footerHtml}
<script id="cdata" type="application/json">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>
<script>${CLIENT}</script>
</body></html>`;
}
