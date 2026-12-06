// Robotaxi miles chart: measured weekly totals, Tesla counter anchors + readings, statements, miles-per-day bars,
// optional derived projection. Only real points are drawn; segments join real points; projection is labelled.
(()=>{
const P=JSON.parse(document.getElementById('data').textContent).miles,svgEl=document.getElementById('misvg'),tip=document.getElementById('mitip');if(!P||!svgEl||!window.d3)return;
const svg=d3.select(svgEl),wrap=svgEl.parentNode,DAY=864e5;let log=false,recent=false,g=0,W=0,H=0,x,y,yr,M,pts=[];
const fD=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),fN=v=>Math.round(v).toLocaleString('en-US');
const fM=v=>v>=1e6?(v/1e6).toFixed(v>=1e7?1:2).replace(/\.0+$/,'')+'M':v>=1e3?Math.round(v/1e3)+'k':String(Math.round(v));
const cur=P.cur,live=()=>cur.n+(Date.now()-cur.t)*cur.perMs;
// live counter (Tesla's own formula, recomputed here)
const lv=document.getElementById('milive');if(lv){const tick=()=>{lv.textContent=fN(Math.floor(live()))};tick();setInterval(tick,250)}
function proj(t){const w=(t-cur.t)/(7*DAY),k=Math.log(1+g);return cur.n+cur.perDay*7/k*(Math.exp(k*w)-1)}
function draw(){
 const r=wrap.getBoundingClientRect();W=Math.max(300,Math.round(r.width));const sm=W<560;H=sm?380:470;
 M={l:sm?44:58,r:sm?12:20,t:18,b:26,gap:34};const hb=sm?78:100,top1=M.t,bot1=H-M.b-hb-M.gap,top2=H-M.b-hb,bot2=H-M.b;
 svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H);svg.selectAll('*').remove();
 const now=Date.now(),t0=recent?Date.parse('2026-09-01T00:00:00Z'):Date.parse('2026-01-01T00:00:00Z');
 const t1=g?now+8*7*DAY:now+5*DAY;
 x=d3.scaleUtc().domain([t0,t1]).range([M.l,W-M.r]);
 const vis=[...P.wk,...P.A,...P.obs,...P.statements,...P.third].filter(p=>p.t>=t0);
 let maxN=Math.max(live(),...vis.map(p=>p.n));if(g)maxN=Math.max(maxN,proj(t1));
 const minN=Math.max(1e3,Math.min(...vis.filter(p=>p.n>0).map(p=>p.n)));
 y=log?d3.scaleLog().domain([minN*0.7,maxN*1.15]).range([bot1,top1]):d3.scaleLinear().domain([0,maxN*1.06]).nice().range([bot1,top1]);
 const rs=P.rates.filter(q=>q.t1>t0);const pj=[];if(g){for(let w=0;w<=8.01;w+=0.5){const t=now+w*7*DAY;pj.push({t,perDay:cur.perDay*Math.pow(1+g,(t-cur.t)/(7*DAY))})}}
 yr=d3.scaleLinear().domain([0,Math.max(...rs.map(q=>q.perDay),...pj.map(q=>q.perDay))*1.1]).nice(3).range([bot2,top2]);
 const defs=svg.append('defs'),gr=defs.append('linearGradient').attr('id','mig').attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',1);
 gr.append('stop').attr('offset',0).attr('stop-color','#ff3b3b').attr('stop-opacity',.3);gr.append('stop').attr('offset',1).attr('stop-color','#ff3b3b').attr('stop-opacity',0);
 const hp=defs.append('pattern').attr('id','mihatch').attr('width',6).attr('height',6).attr('patternUnits','userSpaceOnUse').attr('patternTransform','rotate(45)');hp.append('rect').attr('width',6).attr('height',6).attr('fill','rgba(245,197,66,.18)');hp.append('line').attr('x1',0).attr('y1',0).attr('x2',0).attr('y2',6).attr('stroke','#f5c542').attr('stroke-width',2);
 const ax=svg.append('g').attr('class','flax');
 const yt=log?[1e4,1e5,1e6,1e7,1e8,1e9].filter(v=>v>=y.domain()[0]&&v<=y.domain()[1]):y.ticks(5);
 ax.selectAll('line.g1').data(yt).join('line').attr('x1',M.l).attr('x2',W-M.r).attr('y1',d=>y(d)).attr('y2',d=>y(d));
 ax.selectAll('text.yl').data(yt).join('text').attr('x',M.l-8).attr('y',d=>y(d)+4).attr('text-anchor','end').text(fM);
 const rt=yr.ticks(3);ax.selectAll('line.g2').data(rt).join('line').attr('x1',M.l).attr('x2',W-M.r).attr('y1',d=>yr(d)).attr('y2',d=>yr(d));
 ax.selectAll('text.rl').data(rt).join('text').attr('x',M.l-8).attr('y',d=>yr(d)+4).attr('text-anchor','end').text(d=>d?fM(d):'0');
 svg.append('text').attr('class','milab').attr('x',M.l).attr('y',top2-8).text('Miles a day between real points');
 svg.append('text').attr('class','milab').attr('x',M.l).attr('y',top1+2).attr('dy','.7em').text(log?'Cumulative miles (log)':'Cumulative miles');
 const xt=x.ticks(sm?4:8);ax.selectAll('text.xl').data(xt).join('text').attr('x',d=>x(d)).attr('y',H-8).attr('text-anchor','middle').text(d=>d3.utcFormat(d.getUTCMonth()===0?'%b %Y':'%b')(d));
 // first driverless rides marker
 if(P.firstRides>=t0){svg.append('line').attr('class','mifr').attr('x1',x(P.firstRides)).attr('x2',x(P.firstRides)).attr('y1',top1).attr('y2',bot1);svg.append('text').attr('class','mifrt').attr('x',x(P.firstRides)+5).attr('y',top1+30).text('22 Jan: first rides with no safety monitor')}
 // measured line + area
 const wk=P.wk;const ln=d3.line().x(p=>x(p.t)).y(p=>y(Math.max(p.n,y.domain()[0])));
 const wkv=log?wk.filter(p=>p.n>=y.domain()[0]):wk;
 if(!log)svg.append('path').attr('class','flarea').attr('d',d3.area().x(p=>x(p.t)).y0(bot1).y1(p=>y(p.n))(wk)).attr('fill','url(#mig)');
 svg.append('path').attr('class','miline m').attr('d',ln(wkv));
 // counter: each anchor joined to the last real counter read before the next anchor (ours or third-party). Between them Tesla's counter is a straight line by construction.
 const reads=[...P.obs,...P.third].sort((a,b)=>a.t-b.t);
 P.A.forEach((a,i)=>{const nx=P.A[i+1];const rr=reads.filter(o=>o.t>=a.t&&(!nx||o.t<nx.t));if(rr.length)svg.append('path').attr('class','miline c').attr('d',ln([a,rr[rr.length-1]]))});
 // re-base jumps: last read before the new anchor -> the new anchor (dotted), labelled
 (P.rebase||[]).forEach(rb=>{const before=reads.filter(o=>o.t<rb.t).pop();if(!before||rb.t<t0)return;const a=P.A.find(q=>q.t===rb.t);svg.append('path').attr('class','migap').attr('d',ln([before,a]));
  svg.append('text').attr('class','mirb').attr('x',x(rb.t)-8).attr('y',y(Math.max((before.n+a.n)/2,y.domain()[0]))).attr('text-anchor','end').text(`${fD(rb.t).replace(/ \d{4}$/,'')}: counter re-based +${fM(rb.jump)}`)});
 // projection
 if(g){const pp=d3.range(0,57).map(i=>{const t=cur.t+i*((t1-cur.t)/56);return{t,n:proj(t)}});svg.append('path').attr('class','miline p').attr('d',ln(pp));}
 // dots
 const dot=(arr,cls,r)=>svg.append('g').selectAll('circle').data(arr.filter(p=>p.t>=t0&&(!log||p.n>=y.domain()[0]))).join('circle').attr('class',cls).attr('r',r).attr('cx',p=>x(p.t)).attr('cy',p=>y(p.n));
 dot(wk.filter(p=>p.n>0),'midot m',sm?1.8:2.3);dot(P.third,'midot x',sm?3:3.6);dot(P.obs,'midot o',sm?2.4:3);dot(P.A,'midot a',sm?4.5:5.5);
 svg.append('g').selectAll('path').data(P.statements.filter(p=>p.t>=t0&&(!log||p.n>=y.domain()[0]))).join('path').attr('class','midia').attr('d',d3.symbol(d3.symbolDiamond,sm?40:60)).attr('transform',p=>`translate(${x(p.t)},${y(p.n)})`);
 // live end
 svg.append('circle').attr('class','flend').attr('r',4.5).attr('cx',x(now)).attr('cy',y(live()));
 // milestone labels (sourced only)
 const lab=[];const lm=P.statements.find(s=>s.n===1e6);if(lm)lab.push([lm,'1M']);lab.push([P.lastM,fM(P.lastM.n)+' measured']);const tm=P.statements.find(s=>s.n===1e7);if(tm)lab.push([tm,'10M']);P.crossings.forEach(c=>lab.push([c,fM(c.n)+' (counter)']));
 svg.append('g').selectAll('text').data(lab.filter(([p])=>p.t>=t0)).join('text').attr('class','mims').attr('x',([p])=>x(p.t)-6).attr('y',([p])=>y(Math.max(p.n,y.domain()[0]))-8).attr('text-anchor','end').text(([,l])=>l);
 // rate bars
 const bars=svg.append('g');bars.selectAll('rect').data(rs).join('rect').attr('class',q=>'mibar '+q.kind).attr('x',q=>x(Math.max(q.t0,t0))+0.5).attr('width',q=>Math.max(1.5,x(q.t1)-x(Math.max(q.t0,t0))-1)).attr('y',q=>yr(q.perDay)).attr('height',q=>bot2-yr(q.perDay)).attr('fill',q=>q.kind==='pace'?'url(#mihatch)':null);
 if(g)svg.append('path').attr('class','miline p').attr('d',d3.line().x(q=>x(q.t)).y(q=>yr(q.perDay))(pj));
 svg.append('line').attr('class','flguide').attr('y1',top1).attr('y2',bot2).style('display','none');svg.append('circle').attr('class','flhov t').attr('r',6).style('display','none');
 svg.append('rect').attr('class','flhit').attr('x',M.l).attr('y',top1).attr('width',W-M.l-M.r).attr('height',bot2-top1);
 pts=[...wk.filter(p=>p.n>0).map(p=>({...p,k:'m'})),...P.A.map(p=>({...p,k:'a'})),...P.obs.map(p=>({...p,k:'o'})),...P.statements.map(p=>({...p,k:'s'})),...P.third.map(p=>({...p,k:'x'}))].filter(p=>p.t>=t0).sort((a,b)=>a.t-b.t);
}
const KIND={m:'Measured, Tesla Safety Report',a:'Tesla counter anchor (page script)',o:'Our read of tesla.com/robotaxi',s:'Tesla statement',x:'Third-party counter read'};
function rateAt(t){return P.rates.find(q=>t>q.t0&&t<=q.t1+1)}
function hover(px,py){if(!pts.length)return;let best=pts[0],bd=1e9;for(const p of pts){const d=Math.abs(x(p.t)-px)+(py!=null?Math.abs(y(Math.max(p.n,y.domain()[0]))-py)*0.25:0);if(d<bd){bd=d;best=p}}
 const cx=x(best.t),cy=y(Math.max(best.n,y.domain()[0]));svg.select('.flguide').style('display',null).attr('x1',cx).attr('x2',cx);svg.select('.flhov').style('display',null).attr('cx',cx).attr('cy',cy);
 const q=rateAt(best.t),ex=best.k==='m'?`total through ${fD(best.t-36e5*6)}, week of ${fD(Date.parse(best.ws+'T12:00:00Z'))}`:best.label||'';
 tip.innerHTML=`<b>${fD(best.k==='m'?best.t-36e5*6:best.t)}</b><span class="t"><i class="${best.k}"></i><em>${fN(best.n)}</em> miles${best.approx?' (about)':''}</span><small>${KIND[best.k]}${ex?': '+ex:''}</small>${best.pub?`<small>${best.pub}</small>`:''}${q&&best.k==='m'?`<span class="f">${fN(q.perDay)} miles a day that week</span>`:''}${best.k==='a'?`<span class="f">Then +${fN(best.perDay)} miles a day by formula</span>`:''}`;
 tip.hidden=false;const tw=tip.offsetWidth,th=tip.offsetHeight,sc=wrap.clientWidth/W,sx=cx*sc,sy=cy*sc,cw=wrap.clientWidth;let L=sx>cw/2?sx-tw-14:sx+14;if(L<4||L+tw>cw-4)L=Math.max(4,Math.min(cw-tw-4,sx-tw/2));tip.style.left=L+'px';tip.style.top=Math.max(4,Math.min(wrap.clientHeight-th-4,sy-th/2))+'px';svgEl.dataset.hover=best.t}
function hide(){tip.hidden=true;svg.selectAll('.flguide,.flhov').style('display','none')}
const xy=e=>{const r=svgEl.getBoundingClientRect();return[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]};
svgEl.addEventListener('pointermove',e=>{const[a,b]=xy(e);hover(a,b)});svgEl.addEventListener('pointerdown',e=>{const[a,b]=xy(e);hover(a,b)});
svgEl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});
const grp=(sel,fn)=>document.querySelectorAll(sel+' button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll(sel+' button').forEach(o=>{o.classList.toggle('on',o===b);o.setAttribute('aria-pressed',o===b)});fn(b);hide();draw()}));
grp('.mi-sc',b=>log=b.dataset.sc==='log');grp('.mi-r',b=>recent=b.dataset.r==='recent');grp('.mi-pj',b=>{g=+b.dataset.g;document.querySelector('.milegend .pj')?.classList.toggle('off',!g)});
if(wrap.getBoundingClientRect().width<560){recent=true;document.querySelectorAll('.mi-r button').forEach(o=>{const on=o.dataset.r==='recent';o.classList.toggle('on',on);o.setAttribute('aria-pressed',on)})}
let rt;new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(draw,80)}).observe(wrap);draw();
window.__miles={hover:(px,py)=>hover(px,py),draw,get pts(){return pts.length}};
})();
