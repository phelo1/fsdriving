// Derived fleet forecast: Texas DMV Tesla registrations, projected from the live growth rate.
(()=>{
const D=JSON.parse(document.getElementById('data').textContent),F=D.forecast,svgEl=document.getElementById('fcsvg'),tip=document.getElementById('fctip');
if(!F||!svgEl||!window.d3||!D.fleet)return;
const svg=d3.select(svgEl),wrap=svgEl.parentNode,DAY=864e5;
const T=(D.fleet.tesla||[]).map(([t,n])=>({t,n}));
const asOf=F.asOf, asN=F.asOfN, endT=Date.parse('2027-12-31T23:59:59Z');
const fmtD=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const fmtN=v=>Math.round(v).toLocaleString('en-US');
const pct=v=>(Math.round(v*1000)/10).toFixed(1)+'%';
const rate=v=>(Math.round(v*10)/10).toFixed(1);
let modelId=F.defaultModel||'lin30', log=false, userScale=false, W=0, H=0, x, y, M;
const model=()=>F.models[modelId];
function proj(t,m){m=m||model();const dt=(t-asOf)/DAY;if(dt<=0)return asN;return m.kind==='linear'?asN+m.ratePerDay*dt:asN*Math.exp(m.b*dt)}
function actualAt(t){let r=null;for(const p of T){if(p.t<=t)r=p;else break}return r}
function msTime(ms){return Date.parse(ms.date+'T23:59:59Z')}
function isFuture(ms){return msTime(ms)>asOf}

function describe(){
  const m=model(), from=fmtD(m.fromT), now=fmtD(asOf);
  const winDays=Math.round(m.days);
  if(m.id==='lin30')return {rate:`+${rate(m.ratePerDay)} vehicles a day`, window:`from ${fmtN(m.fromN)} on ${from} to ${fmtN(asN)} on ${now} (${winDays} days)`, formula:`Projected count = ${fmtN(asN)} + ${rate(m.ratePerDay)} × days ahead. Same window, held at a constant daily pace.`};
  if(m.id==='cmp30')return {rate:`${pct(m.wow)} a week (doubles every ${Math.round(m.dbl)} days)`, window:`from ${fmtN(m.fromN)} on ${from} to ${fmtN(asN)} on ${now} (${winDays} days)`, formula:`Projected count = ${fmtN(asN)} × (1 + ${pct(m.wow)})<sup>(days / 7)</sup>. Same window, compounded weekly.`};
  return {rate:`${pct(m.wow)} a week (doubles every ${Math.round(m.dbl)} days, R² ${m.r2.toFixed(2)})`, window:`least-squares fit of ln(count) over all ${m.readings} readings since ${from}`, formula:`Projection starts from today's ${fmtN(asN)} count and compounds at the fitted weekly rate. This is not pinned to the early ramp's raw counts.`};
}

function renderMeta(){
  const d=describe(), m=model();
  const badge=document.getElementById('fcbadge');
  if(badge)badge.innerHTML=`<span class="fc-live">Live growth rate</span><b>${d.rate}</b><small>${d.window}. Updates on every refresh.</small>`;
  const note=document.getElementById('fcnote');
  if(note)note.innerHTML=`Derived projection, not an official Tesla forecast and not a count of cars giving rides. ${d.formula} These figures are Texas DMV registrations only (parked, charging or not yet in service are included) and are recomputed from the latest readings on each daily refresh, so they move when the growth rate changes. Sources: <a href="${F.teslaDmvUrl}" target="_blank" rel="noopener">Texas DMV, Tesla Robotaxi LLC</a> and <a href="https://texasavtracker.com/tesla" target="_blank" rel="noopener">Texas AV Tracker</a>. <a href="#method">How we count</a>`;
  const cards=document.getElementById('fccards');
  if(cards)cards.innerHTML=F.milestones.map(ms=>{
    const t=msTime(ms), future=t>asOf, val=future?proj(t): (actualAt(t)||{n:asN}).n;
    const days=Math.round((t-asOf)/DAY), delta=Math.round(val-asN);
    const sub=future?`${fmtD(t)} · ${days} day${days===1?'':'s'} ahead · ${delta>=0?'+':''}${fmtN(delta)} from today`:`${fmtD(t)} · last reading on or before this date`;
    return `<div class="fc-card${future?'':' actual'}" data-ms="${ms.id}"><span class="fc-tag">${future?'Derived projection':'Actual'}</span><b>${future?'~':''}${fmtN(val)}</b><span>${ms.label}<small>${sub}</small></span></div>`;
  }).join('');
}

function pickLog(){const m=model(), hi=proj(endT);return hi/asN>8}

function draw(){
  const r=wrap.getBoundingClientRect();W=Math.max(300,Math.round(r.width));H=W<560?280:360;
  M={l:W<560?44:56,r:W<560?36:28,t:W<560?40:36,b:28};
  svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H);svg.selectAll('*').remove();
  const t0=T[0].t, t1=endT, m=model();
  const lastN=asN, hi=Math.max(lastN, proj(t1), ...F.milestones.map(ms=>isFuture(ms)?proj(msTime(ms)):(actualAt(msTime(ms))||{n:lastN}).n));
  const lo=Math.max(1, Math.min(...T.map(p=>p.n)));
  x=d3.scaleUtc().domain([t0,t1]).range([M.l,W-M.r]);
  y=log?d3.scaleLog().domain([Math.max(1,lo*0.85),hi*1.18]).range([H-M.b,M.t]):d3.scaleLinear().domain([0,hi*1.12]).nice().range([H-M.b,M.t]);
  const defs=svg.append('defs');
  const ag=defs.append('linearGradient').attr('id','fcag').attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',1);
  ag.append('stop').attr('offset',0).attr('stop-color','#ff3b3b').attr('stop-opacity',.28);
  ag.append('stop').attr('offset',1).attr('stop-color','#ff3b3b').attr('stop-opacity',0);
  const pg=defs.append('linearGradient').attr('id','fcpg').attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',1);
  pg.append('stop').attr('offset',0).attr('stop-color','#ffd78c').attr('stop-opacity',.16);
  pg.append('stop').attr('offset',1).attr('stop-color','#ffd78c').attr('stop-opacity',0);
  const yt=log?y.ticks(5).filter(v=>[1,2,5].includes(+String(v)[0])):y.ticks(5);
  const ax=svg.append('g').attr('class','fcax');
  ax.selectAll('line').data(yt).join('line').attr('x1',M.l).attr('x2',W-M.r).attr('y1',d=>y(d)).attr('y2',d=>y(d));
  ax.selectAll('text.yl').data(yt).join('text').attr('class','yl').attr('x',M.l-8).attr('y',d=>y(d)+4).attr('text-anchor','end').text(d=>d>=1e6?(d/1e6).toFixed(d>=1e7?0:1)+'M':d>=1000?(d/1000).toFixed(d>=10000&&d%1000===0?0:1)+'k':d);
  const xt=x.ticks(W<560?4:7);
  ax.selectAll('text.xl').data(xt).join('text').attr('class','xl').attr('x',d=>x(d)).attr('y',H-8).attr('text-anchor','middle').text(d=>d3.utcFormat(d.getUTCMonth()===0?'%b %Y':'%b')(d));
  // today (label sits to the left so it does not collide with the nearby End of 2026 marker)
  const xNow=x(asOf);
  if(xNow>M.l+8&&xNow<W-M.r-8){
    svg.append('line').attr('class','fctoday').attr('x1',xNow).attr('x2',xNow).attr('y1',M.t).attr('y2',H-M.b);
    svg.append('text').attr('class','fctoday-l').attr('x',xNow-6).attr('y',M.t-10).attr('text-anchor','end').text('today');
  }
  // milestone guides + labels; offset any marker that sits close to today or to a neighbour
  const placed=[];
  F.milestones.forEach((ms,i)=>{
    const t=msTime(ms); if(t<t0||t>t1)return;
    const px=x(t), val=isFuture(ms)?proj(t):(actualAt(t)||{n:asN}).n;
    svg.append('line').attr('class','fcms-v').attr('x1',px).attr('x2',px).attr('y1',M.t).attr('y2',H-M.b);
    const lab=W<560?ms.short||ms.label:ms.label;
    const closeToToday=Math.abs(px-xNow)<80;
    const closeToPrev=placed.some(q=>Math.abs(px-q)<90);
    const row=(closeToToday||closeToPrev||(W<560&&i===1))?1:0;
    const ly=M.t-10+row*13;
    const anchor=closeToToday?'start':(px>W-M.r-52?'end':px<M.l+40?'start':'middle');
    const lx=closeToToday?px+5:px;
    svg.append('text').attr('class','fcms-l').attr('x',lx).attr('y',ly).attr('text-anchor',anchor).text(lab);
    const ny=Math.min(Math.max(y(val)-12, M.t+14), H-M.b-16);
    svg.append('text').attr('class','fcms-n').attr('x',px+(anchor==='start'?5:0)).attr('y',ny).attr('text-anchor',anchor).text((isFuture(ms)?'~':'')+fmtN(val));
    svg.append('circle').attr('class','fcms').attr('r',4.2).attr('cx',px).attr('cy',y(val));
    placed.push(px);
  });
  // actual area + step line (through today)
  const actPts=[...T];
  if(actPts[actPts.length-1].t<asOf)actPts.push({t:asOf,n:asN});
  const area=d3.area().x(p=>x(p.t)).y0(H-M.b).y1(p=>y(p.n)).curve(d3.curveStepAfter);
  const step=d3.line().x(p=>x(p.t)).y(p=>y(p.n)).curve(d3.curveStepAfter);
  svg.append('path').attr('class','fcarea').attr('d',area(actPts));
  svg.append('path').attr('class','fcline act').attr('d',step(actPts));
  svg.append('g').selectAll('circle').data(T).join('circle').attr('class','fcdot').attr('r',2.2).attr('cx',p=>x(p.t)).attr('cy',p=>y(p.n));
  // projection (from last actual through end-2027)
  const pN=Math.max(40,Math.round((t1-asOf)/DAY/4));
  const pPts=d3.range(pN+1).map(i=>{const t=asOf+(t1-asOf)*i/pN;return {t,n:proj(t)}});
  const pArea=d3.area().x(p=>x(p.t)).y0(H-M.b).y1(p=>y(p.n));
  svg.append('path').attr('class','fcparea').attr('d',pArea(pPts));
  svg.append('path').attr('class','fcline proj').attr('d',d3.line().x(p=>x(p.t)).y(p=>y(p.n))(pPts));
  svg.append('circle').attr('class','fcnow').attr('r',4.5).attr('cx',x(asOf)).attr('cy',y(asN));
  svg.append('line').attr('class','fcguide').attr('y1',M.t).attr('y2',H-M.b).style('display','none');
  svg.append('circle').attr('class','fchov act').attr('r',5).style('display','none');
  svg.append('circle').attr('class','fchov proj').attr('r',5).style('display','none');
  svg.append('rect').attr('class','fchit').attr('x',M.l).attr('y',M.t).attr('width',W-M.l-M.r).attr('height',H-M.t-M.b);
}

function hover(px){
  const t=+x.invert(px); if(t<T[0].t||t>endT){hide();return}
  let html, hx, hy, kind;
  if(t<=asOf){
    let best=T[0]; for(const p of T) if(Math.abs(p.t-t)<Math.abs(best.t-t)) best=p;
    const i=T.indexOf(best), prev=T[i-1];
    hx=x(best.t); hy=y(best.n); kind='act';
    html=`<b>${fmtD(best.t)}</b><span class="act"><i></i>Actual <em>${fmtN(best.n)}</em>${prev?` <small>${best.n-prev.n>=0?'+':''}${fmtN(best.n-prev.n)} vs ${fmtD(prev.t)}</small>`:''}</span><span>Texas DMV registrations</span>`;
  }else{
    const n=proj(t), days=Math.round((t-asOf)/DAY);
    hx=x(t); hy=y(n); kind='proj';
    html=`<b>${fmtD(t)}</b><span class="tag">Derived projection</span><span class="proj"><em>~${fmtN(n)}</em> <small>${days} day${days===1?'':'s'} ahead</small></span><span>${describe().rate}</span>`;
  }
  svg.select('.fcguide').style('display',null).attr('x1',hx).attr('x2',hx);
  svg.selectAll('.fchov').style('display','none');
  svg.select('.fchov.'+kind).style('display',null).attr('cx',hx).attr('cy',hy);
  tip.innerHTML=html; tip.hidden=false;
  const tw=tip.offsetWidth, cx=hx*wrap.clientWidth/W;
  tip.style.left=Math.max(4,Math.min(wrap.clientWidth-tw-4,cx-tw/2))+'px'; tip.style.top='6px';
}
function hide(){tip.hidden=true;svg.selectAll('.fcguide,.fchov').style('display','none')}

function setModel(id){
  modelId=id;
  document.querySelectorAll('.fc-model button').forEach(b=>{const on=b.dataset.m===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
  if(!userScale){log=pickLog();syncScale()}
  renderMeta();hide();draw();
}
function syncScale(){
  document.querySelectorAll('.fc-sc button').forEach(b=>{const on=(b.dataset.sc==='log')===log;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
}

svgEl.addEventListener('pointermove',e=>{const r=svgEl.getBoundingClientRect();hover((e.clientX-r.left)*W/r.width)});
svgEl.addEventListener('pointerdown',e=>{const r=svgEl.getBoundingClientRect();hover((e.clientX-r.left)*W/r.width)});
svgEl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});
document.querySelectorAll('.fc-model button').forEach(b=>b.addEventListener('click',()=>setModel(b.dataset.m)));
document.querySelectorAll('.fc-sc button').forEach(b=>b.addEventListener('click',()=>{userScale=true;log=b.dataset.sc==='log';syncScale();hide();draw()}));
let rt;new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(draw,80)}).observe(wrap);
log=pickLog();syncScale();renderMeta();draw();
window.__forecast={get model(){return modelId},get log(){return log},draw,setModel};
})();
