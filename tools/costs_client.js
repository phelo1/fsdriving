(()=>{
const D=JSON.parse(document.getElementById('cdata').textContent),$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const f2=v=>'$'+v.toFixed(2),f0=v=>(v<0?'-':'')+'$'+Math.abs(Math.round(v)).toLocaleString('en-US');
// ---- chart interactions
const tip=$('#ctip'),chart=$('#cchart');
if(chart){
  const LB=Object.fromEntries(D.lines.map(l=>[l.k,l.label]));
  const show=(el)=>{const r=el.getBoundingClientRect(),c=chart.getBoundingClientRect();tip.innerHTML='<b>'+LB[el.dataset.k]+' '+f2(+el.dataset.v)+'</b><span>'+el.dataset.who+'</span>';tip.hidden=false;
    let x=r.left-c.left+r.width/2;const w=tip.offsetWidth;x=Math.max(w/2+4,Math.min(c.width-w/2-4,x));tip.style.left=x+'px';tip.style.top=(r.top-c.top)+'px'};
  chart.addEventListener('mouseover',e=>{const s=e.target.closest('.cseg[data-k]');if(s)show(s)});
  chart.addEventListener('focusin',e=>{const s=e.target.closest('.cseg[data-k]');if(s)show(s)});
  chart.addEventListener('mouseout',e=>{if(e.target.closest('.cseg'))tip.hidden=true});
  chart.addEventListener('focusout',()=>{tip.hidden=true});
  chart.addEventListener('click',e=>{const s=e.target.closest('.cseg[data-k]');if(s&&matchMedia('(hover:none)').matches)show(s)});
  let cur=null;const clr=$('#clr');
  const hl=k=>{cur=k;chart.classList.toggle('hl',!!k);$$('.cseg[data-k]').forEach(s=>s.classList.toggle('on',s.dataset.k===k));$$('.clg[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k?'true':'false'));clr.hidden=!k};
  $$('.clg[data-k]').forEach(b=>b.onclick=()=>hl(cur===b.dataset.k?null:b.dataset.k));clr.onclick=()=>hl(null);
}
// ---- calculator
const LK=['ins','maint','clean','energy','reg','pay','remote','park','over'];
const DEF={price:35000,resale:10,life:250000,mpd:190,paid:70,ins:0.15,maint:0.15,clean:0.05,energy:0.05,reg:0.01,pay:0.02,remote:0.01,park:0,over:0,fare:D.fare,trip:D.trip};
const P={};D.ubs.forEach(u=>P[u.id]=Object.assign({over:0,park:0},u.lines));D.ark.forEach(a=>{const l=a.lines;P[a.id]={dep:l.dep,ins:l.ins,maint:l.maint,clean:0,energy:l.energy,reg:l.reg,pay:0,remote:l.remote,park:l.park,over:0}});
const S=Object.assign({},DEF),st={dep:null,preset:null};
const sl=k=>$('#s-'+k),out=k=>$('#o-'+k);
const FMT={price:v=>f0(v),resale:v=>v+'%',life:v=>v.toLocaleString('en-US')+' mi',mpd:v=>v+' mi',paid:v=>v+'%',fare:f2,trip:v=>(+v).toFixed(1)+' mi'};LK.forEach(k=>FMT[k]=f2);
const WHY={ubs27:'UBS Figure 8, 2027 column, as printed.',ubs30:'UBS Figure 8, 2030 column, as printed.',ubs35:'UBS Figure 8, 2035 column, as printed.',ubs40:'UBS Figure 8, 2040 column, as printed (the chart in the X post).',arkw5:'ARK Big Ideas 2026, Waymo 5th gen 2025E, measured from the chart. ARK "operations support" is loaded into remote supervision and its "tax" into registration and tax.',arkmy:'ARK Big Ideas 2026, refreshed Model Y 2025E, measured from the chart.',arkw6:'ARK Big Ideas 2026, Waymo 6th gen 2030E, measured from the chart.',arkcc:'ARK Big Ideas 2026, Cybercab 2030E, measured from the chart. ARK has no cleaning or payments line, so those are zero here.'};
function setp(id){const p=P[id];st.preset=id;st.dep=p.dep;LK.forEach(k=>S[k]=p[k]);sync();calc()}
function sync(){Object.keys(DEF).forEach(k=>{const e=sl(k);if(!e)return;e.value=S[k];const mn=+e.min,mx=+e.max;e.style.setProperty('--p',((S[k]-mn)/(mx-mn)*100)+'%');out(k).textContent=FMT[k](S[k])});
  $$('.ccps button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===st.preset?'true':'false'));$('.ecustom').hidden=!!st.preset}
function calc(){
  const dep=st.dep!=null?st.dep:Math.max(0,S.price*(1-S.resale/100)/S.life);
  const L={dep};LK.forEach(k=>L[k]=S[k]);
  const vm=Object.values(L).reduce((a,b)=>a+b,0),paid=S.paid/100,pm=vm/paid,tm=S.trip,tripCost=pm*tm,margin=S.fare-tripCost,mpy=S.mpd*365,years=S.life/mpy;
  const revPM=S.fare/tm,contrib=(revPM*paid-vm)*mpy;
  $('#k-vm').textContent=f2(vm);$('#k-vm-s').textContent=(vm<=D.target?'At or under':f2(vm-D.target)+' above')+' Tesla\'s $0.30 target (the target is per paid mile)';
  $('#k-pm').textContent=f2(pm);$('#k-pm-s').textContent=(pm<=D.target?'At or under':f2(pm-D.target)+' above')+' the $0.30 target on a paid-mile basis';
  $('#k-mt').textContent=(margin<0?'-':'')+f2(Math.abs(margin));$('#k-mt-s').textContent='Fare '+f2(S.fare)+' less '+f2(tripCost)+' running cost for a '+tm.toFixed(1)+' mile trip ('+(margin/S.fare*100).toFixed(0)+'% of the fare)';
  $('#k-yr').textContent=f0(contrib);$('#k-yr-s').textContent='At '+mpy.toLocaleString('en-US')+' miles a year. Car lasts '+years.toFixed(1)+' years'+(years>10?' (long for a taxi)':'');
  $('#k-mt').closest('.ek').classList.toggle('neg',margin<0);
  // bar
  const mx=Math.max(1.2,vm*1.08),all=[{k:'dep',label:'Depreciation',color:D.lines.find(l=>l.k==='dep').color}].concat(D.lines.filter(l=>LK.includes(l.k)||l.k==='over'));
  const seen={};const segs=all.filter(l=>!seen[l.k]&&(seen[l.k]=1)).map(l=>({l,v:L[l.k]||0})).filter(x=>x.v>0.0004);
  $('#ccbar').innerHTML=segs.map(x=>'<i class="cseg" style="--w:'+(x.v/mx*100)+'%;--c:'+x.l.color+'" title="'+x.l.label+' '+f2(x.v)+'"></i>').join('')+'<em>'+f2(vm)+'</em>';
  const refs=[['Tesla target',D.target],['UBS 2040',D.ubs40],['Morgan Stanley, Tesla',D.msTesla],['Morgan Stanley, Waymo',D.msWaymo],['AAA owner-driven car',D.human15]];
  $('#ccref').innerHTML=refs.map(r=>'<div class="ccr"><span>'+r[0]+'</span><div><i style="width:'+Math.min(100,r[1]/mx*100)+'%"></i></div><b>'+f2(r[1])+'</b></div>').join('');
  $('#ccleg').innerHTML=segs.map(x=>'<span><i style="background:'+x.l.color+'"></i>'+x.l.label+' <b>'+f2(x.v)+'</b></span>').join('');
  $('#cctrip').innerHTML='<div><span>Fare per paid mile</span><b>'+f2(revPM)+'</b></div><div><span>Cost per paid mile</span><b>'+f2(pm)+'</b></div><div><span>Cost per car per year</span><b>'+f0(vm*mpy)+'</b></div><div><span>Revenue per car per year</span><b>'+f0(revPM*paid*mpy)+'</b></div>';
  $('#cwhy').innerHTML=st.preset?'<b>Loaded:</b> '+WHY[st.preset]+' Depreciation is the source\'s own number. Move a vehicle slider to compute it from price and lifespan.':(st.dep!=null?'<b>Custom.</b> Depreciation is held at '+f2(dep)+' a mile from the last preset until you move a vehicle slider.':'<b>Custom.</b> Depreciation = '+f2(dep)+' a mile from your vehicle cost, resale value and lifespan.');
}
$$('.ccps button').forEach(b=>b.onclick=()=>setp(b.dataset.p));
$$('.ectl input').forEach(i=>i.addEventListener('input',()=>{const k=i.dataset.k;S[k]=+i.value;if(['price','resale','life'].includes(k)){st.dep=null;st.preset=null}else if(LK.includes(k)){st.preset=null}
  i.style.setProperty('--p',((S[k]-i.min)/(i.max-i.min)*100)+'%');out(k).textContent=FMT[k](S[k]);$('.ecustom').hidden=!!st.preset;$$('.ccps button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===st.preset?'true':'false'));calc()}));
setp('ubs40');
})();
