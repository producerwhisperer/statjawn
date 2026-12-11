/* Stat Jawn — Weather. Reads weather.json (kickoff hour + 3 for each outdoor game) and, when the browser can reach it,
   refreshes the same hours live from Open-Meteo. Impact is worked out here so the file and the live pull read the same way. */
(function(){
let S,esc,store,CITY;
const bind=c=>({S,esc,store,CITY}=c);
const TWO={LA:['LA Rams','LAR'],LAC:['LA Chargers','LAC'],NYG:['NY Giants','NYG'],NYJ:['NY Jets','NYJ']};
const C=x=>TWO[x]?.[0]||CITY?.[x]?.[0]||x,A=x=>TWO[x]?.[1]||CITY?.[x]?.[1]||x,r0=v=>Math.round(v);
const KEYS=['temperature_2m','apparent_temperature','precipitation_probability','precipitation','snowfall','wind_speed_10m','wind_gusts_10m','wind_direction_10m','weather_code'];
const NAMES=['temp','feels','pop','rain','snow','wind','gust','dir','code'];
const SKY=c=>c==null?'':c===0?'Clear':c<=2?'Partly cloudy':c===3?'Overcast':c<=48?'Fog':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':c<=86?'Snow showers':'Thunderstorms';
const COMPASS=d=>['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][Math.round(((d%360)+360)%360/22.5)%16];

/* ---------- impact ---------- */
function summarize(h){const n=h.length,avg=k=>h.reduce((a,x)=>a+(+x[k]||0),0)/n,max=k=>Math.max(...h.map(x=>+x[k]||0)),sum=k=>h.reduce((a,x)=>a+(+x[k]||0),0);
  const dx=h.reduce((a,x)=>a+Math.sin(x.dir*Math.PI/180),0),dy=h.reduce((a,x)=>a+Math.cos(x.dir*Math.PI/180),0);
  return {temp:avg('temp'),feels:avg('feels'),wind:avg('wind'),windMax:max('wind'),gust:max('gust'),pop:max('pop'),rain:sum('rain'),snow:sum('snow'),dir:(Math.atan2(dx,dy)*180/Math.PI+360)%360,
    code:h.map(x=>x.code).sort((a,b)=>b-a)[0],storm:h.some(x=>x.code>=95)}}
function impact(s){let sc=0;const why=[],fx=[];
  if(s.wind>=20){sc+=3;why.push(`wind ${r0(s.wind)} mph`);fx.push('Deep passing and field goals past 40 yards take a real hit, and totals tend to land lower.')}
  else if(s.wind>=15){sc+=2;why.push(`wind ${r0(s.wind)} mph`);fx.push('Passing efficiency and long field goals dip in sustained wind this strong.')}
  else if(s.wind>=12||s.gust>=30){sc+=1;why.push(s.gust>=30?`gusts to ${r0(s.gust)} mph`:`wind ${r0(s.wind)} mph`);fx.push('Gusty at times: kicks and deep balls get less predictable.')}
  if(s.snow>=.5){sc+=2;why.push(`${s.snow.toFixed(1)} in of snow`);fx.push('Snow affects footing and visibility; backs usually get more of the work.')}
  else if(s.snow>0){sc+=1;why.push('light snow')}
  if(s.rain>=.25||s.storm){sc+=2;why.push(s.storm?'thunderstorms':`${s.rain.toFixed(2)} in of rain`);fx.push(s.storm?'Storms in the window: heavy rain, and lightning can pause the game.':'Steady rain means more fumbles and drops, and more running.')}
  else if(s.rain>=.04&&s.pop>=50){sc+=1;why.push(`rain likely (${r0(s.pop)}%)`);fx.push('Light rain at times; a small effect on ball security.')}
  if(s.feels<=25){sc+=1;why.push(`feels like ${r0(s.feels)}°`);fx.push('Cold makes the ball harder to throw, catch and kick.')}
  if(s.feels>=88){sc+=1;why.push(`feels like ${r0(s.feels)}°`);fx.push('Heat means more rotation and a premium on conditioning.')}
  const lvl=sc>=3?3:sc;return {sc,lvl,why,fx}}
const LV=['No concern','Minor','Watch','Major'];

/* ---------- live refresh ---------- */
async function live(D){if(!/(^|\.)statjawn\.com$|\.github\.io$/.test(location.hostname))return null;const G=D.games.filter(g=>!g.played&&g.roof!=='dome');if(!G.length)return null;
  const dates=G.map(g=>g.date).sort();const end=new Date(dates[dates.length-1]+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+1);
  const u='https://api.open-meteo.com/v1/forecast?latitude='+G.map(g=>g.lat).join(',')+'&longitude='+G.map(g=>g.lon).join(',')+'&hourly='+KEYS.join(',')+
    '&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timezone=America%2FNew_York&start_date='+dates[0]+'&end_date='+end.toISOString().slice(0,10);
  const ac=new AbortController();const t=setTimeout(()=>ac.abort(),6000);
  try{const r=await fetch(u,{signal:ac.signal});if(!r.ok)return null;let j=await r.json();if(!Array.isArray(j))j=[j];
    G.forEach((g,i)=>{const d=j[i]?.hourly;if(!d)return;const s=d.time.indexOf(g.date+'T'+g.time.slice(0,2)+':00');if(s<0)return;
      g.hours=[0,1,2,3].map(k=>Object.fromEntries(NAMES.map((n,q)=>[n,d[KEYS[q]][s+k]])))});
    return new Date().toISOString()}catch(e){return null}finally{clearTimeout(t)}}

/* ---------- view ---------- */
const arrow=(d,sz=34)=>`<svg class="wx-arw" viewBox="0 0 40 40" width="${sz}" height="${sz}" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-opacity=".25"/><g transform="rotate(${(d+180)%360} 20 20)"><path d="M20 7l6 12h-4.2v13h-3.6V19H14z" fill="currentColor"/></g></svg>`;
const fmtT=(date,time,k)=>{const h=+time.slice(0,2)+k,m=k?'00':time.slice(3);const hh=((h+11)%12)+1;return `${hh}:${m} ${h%24>=12?'p':'a'}`};
let QPF=true;
function card(g,sims){const s=summarize(g.hours),im=impact(s);const sim=sims[g.id];
  return `<article class="wx-c lv${im.lvl}" id="wx-${esc(g.id.replace('@','-'))}"><header><div><h3>${esc(C(g.away))} @ ${esc(C(g.home))}</h3><p class="wx-m">${esc(g.day||'')} ${esc(fmtT(g.date,g.time,0))} ET · ${esc(g.stadium)}${g.roof==='retractable'?' · retractable roof':''}</p></div>${g._live?'<span class="wx-lv lv0 wx-livenow">Live now</span>':`<span class="wx-lv lv${im.lvl}">${LV[im.lvl]}</span>`}</header>
   <div class="wx-now"><div class="wx-big"><b>${r0(s.temp)}°</b><span>feels ${r0(s.feels)}° · ${esc(SKY(s.code))}</span></div>
    <div class="wx-wind">${arrow(s.dir)}<div><b>${r0(s.wind)}<small> mph</small></b><span>from the ${COMPASS(s.dir)} · gusts ${r0(s.gust)}</span></div></div>
    <div class="wx-rain"><b>${r0(s.pop)}%</b><span>${s.snow>0?`snow ${s.snow.toFixed(1)} in`:QPF&&s.rain>0?`rain ${s.rain.toFixed(2)} in`:s.pop>=60?'rain likely':s.pop>=25?'chance of rain':s.pop>=10?'slight chance of rain':'no rain expected'}</span></div></div>
   ${im.fx.length?`<ul class="wx-fx">${im.fx.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}
   <div class="wx-hrs" role="table" aria-label="Hour by hour"><div role="row" class="wx-hr wx-hh"><span role="columnheader">Hour</span><span role="columnheader">Temp</span><span role="columnheader">Wind</span><span role="columnheader">Gust</span><span role="columnheader">Rain</span></div>
    ${g.hours.map((h,k)=>`<div role="row" class="wx-hr"><span role="cell">${esc(fmtT(g.date,g.time,k))}</span><span role="cell">${r0(h.temp)}°</span><span role="cell">${r0(h.wind)}</span><span role="cell">${r0(h.gust)}</span><span role="cell">${r0(h.pop)}%</span></div>`).join('')}</div>
   ${g.note?`<p class="wx-note">${esc(g.note)}</p>`:''}
   ${g.total!=null||sim?`<p class="wx-tot">Total ${g.total??'—'}${sim?` · over in ${Math.round(sim.over*100)}% of sims, which don't include weather`:''}</p>`:''}</article>`}
function render(M,D,isLive,ctx){if(ctx)bind(ctx);QPF=isLive||D.qpf!==false;
  const wk=S.week?.week;if(wk&&D.week&&+D.week!==+wk){M.innerHTML=`<div class="wx nofold"><div class="crumb">${esc(S.week.season||'')} · Week ${esc(wk)}</div><h1>Weather</h1><div class="card pk-empty" style="margin-top:14px"><b>Week ${esc(wk)} forecasts are on the way.</b><br>Hour-by-hour forecasts for every open-air stadium post Thursday afternoon, then refresh Saturday night and Sunday at 11:45 AM. Until then, check the weather notes in the <a href="#week">Week ${esc(wk)} hub</a>.</div></div>`;return}
  const sims=Object.fromEntries((S.gsims?.games||[]).map(g=>[g.id,g.sum]));
  const now=Date.now(),KO=g=>Date.parse(g.date+'T'+g.time+':00-05:00'),over=g=>g.played||now>KO(g)+4*36e5;D.games.forEach(g=>{g._live=!over(g)&&now>KO(g)});
  const G=D.games.filter(g=>!over(g)),out=G.filter(g=>g.hours&&g.hours.length).map(g=>({g,im:impact(summarize(g.hours))})).sort((a,b)=>b.im.sc-a.im.sc||(a.g.date+a.g.time).localeCompare(b.g.date+b.g.time));
  const roofed=G.filter(g=>!(g.hours&&g.hours.length)),done=D.games.filter(over);
  const flagged=out.filter(x=>x.im.lvl>=2);const asofT=Date.parse(D.asof),early=out.some(x=>KO(x.g)-asofT>48*36e5);const when=new Date(isLive||D.asof);
  const stamp=isNaN(when)?'':when.toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET';
  M.innerHTML=`<div class="wx nofold"><div class="crumb">${esc(D.season||'')} · Week ${esc(D.week||'')}</div>
   <div class="pk-top"><h1>Weather</h1></div>
   <p class="lede">Forecasts for the kickoff hour and the three hours after it at every open-air stadium, sorted by how much the weather could matter. Wind is the one to watch: sustained 15 mph and up moves passing and kicking more than rain or cold.</p>
   <div class="wx-strip"><div><b>${out.length}</b><span>outdoor games left</span></div><div><b>${flagged.length}</b><span>to watch</span></div><div><b>${roofed.length}</b><span>under a roof</span></div><div class="wx-src">${isLive?'<span class="wx-live"></span>Live from Open-Meteo':`Forecast from ${esc(D.source||'Open-Meteo')}`}${stamp?`, ${esc(stamp)}`:''}</div></div>
   ${out.length?`<div class="wx-grid">${out.map(x=>card(x.g,sims)).join('')}</div>`:'<div class="card pk-empty">No outdoor games left this week. Weather’s off the table.</div>'}
   ${roofed.length?`<div class="card wx-in"><h3>Under a roof</h3><p>${roofed.map(g=>`${esc(A(g.away))} @ ${esc(A(g.home))} <span class="pk-sub">${esc(g.roof==='dome'?'dome':'roof expected closed')}</span>`).join(' · ')}</p></div>`:''}
   ${done.length?`<p class="note">Already played: ${done.map(g=>esc(A(g.away)+' @ '+A(g.home))).join(', ')}.</p>`:''}
   <p class="note">${early?'Early look for the weekend games: forecasts this far out still move. They refresh Saturday night and again Sunday at 11:45 AM. ':''}Forecasts change, most of all for wind and storms; check again close to kickoff. The game sims are built from the betting line and don't add weather on top.</p></div>`}
window.SJWeather={render,live,impact,summarize,bind};
})();
