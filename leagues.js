/* Stat Jawn live leagues: MLB, NHL, college football and basketball, soccer, plus live injuries and news for the NFL and NBA.
   Everything loads in the visitor's browser from ESPN's public site feeds. No keys, no scheduled runs. */
(function(){
const L={};let C={};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cache=new Map();
async function J(u,ttl=3e5){const c=cache.get(u);if(c&&Date.now()-c.t<ttl)return c.v;
  const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),12000);
  try{const r=await fetch(u,{signal:ctl.signal});if(!r.ok)throw new Error('HTTP '+r.status);const v=await r.json();cache.set(u,{t:Date.now(),v});return v}finally{clearTimeout(tm)}}
const B='https://site.api.espn.com/apis/site/v2/sports/',S2='https://site.api.espn.com/apis/v2/sports/',V3='https://site.api.espn.com/apis/site/v3/sports/';
const ALL=['scores','standings','leaders','injuries','news'];
const LG={
  mlb:{n:'MLB',full:'MLB',p:'baseball/mlb',c:'#ff6b4a',tabs:ALL,std:'mlb',lead:['homeRuns','avg','RBIs','OPS','stolenBases','ERA','strikeouts','saves','WHIP'],
    off:'MLB is in its offseason. Standings and leaders are the final 2026 regular season, and scores return with spring training.'},
  nhl:{n:'NHL',full:'NHL',p:'hockey/nhl',c:'#8ad1ff',tabs:ALL,std:'nhl',lead:['points','goals','assists','plusMinus','savePct','avgGoalsAgainst','wins','shutouts']},
  cfb:{n:'CFB',full:'College football',p:'football/college-football',c:'#ffb020',tabs:['scores','rankings','leaders','news'],sbq:'groups=80',
    lead:['passingYards','passingTouchdowns','rushingYards','rushingTouchdowns','receivingYards','receptions','sacks','interceptions']},
  cbb:{n:'CBB',full:'College basketball',p:'basketball/mens-college-basketball',c:'#ff8c42',tabs:['scores','rankings','leaders','news'],sbq:'groups=50',
    lead:['pointsPerGame','reboundsPerGame','assistsPerGame','3PointsMadePerGame','stealsPerGame','blocksPerGame','fieldGoalPercentage','3PointPct']},
  epl:{n:'EPL',full:'Premier League',p:'soccer/eng.1',c:'#c58bff',tabs:['scores','standings','news'],std:'soccer',soc:1},
  ucl:{n:'UCL',full:'Champions League',p:'soccer/uefa.champions',c:'#6e8bff',tabs:['scores','standings','news'],std:'soccer',soc:1},
  mls:{n:'MLS',full:'MLS',p:'soccer/usa.1',c:'#5fd39a',tabs:['scores','standings','news'],std:'soccer',soc:1},
  nfl:{n:'NFL',full:'NFL',p:'football/nfl',c:'#ffd60a',tabs:['injuries','news'],home:'#week'},
  nba:{n:'NBA',full:'NBA',p:'basketball/nba',c:'#f28c28',tabs:['injuries','news'],home:'#nba'}
};
const TABN={scores:'Scores',standings:'Standings',rankings:'Rankings',leaders:'Leaders',injuries:'Injuries',news:'News'};
const STD={
  mlb:{sort:'winPercent',cols:[['wins','W'],['losses','L'],['winPercent','PCT'],['gamesBehind','GB'],['pointsFor','RS'],['pointsAgainst','RA'],['pointDifferential','DIFF'],['streak','STRK'],['lasttengames','L10']]},
  nhl:{sort:'points',cols:[['gamesPlayed','GP'],['wins','W'],['losses','L'],['otLosses','OTL'],['points','PTS'],['pointsFor','GF'],['pointsAgainst','GA'],['pointDifferential','DIFF'],['streak','STRK'],['lasttengames','L10']]},
  soccer:{sort:'rank',asc:1,cols:[['gamesPlayed','GP'],['wins','W'],['ties','D'],['losses','L'],['pointsFor','GF'],['pointsAgainst','GA'],['pointDifferential','GD'],['points','PTS']]}
};
const etYMD=(k=0)=>new Date(Date.now()+k*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
const ymdShift=(d,k)=>{const t=new Date(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6,8)+k);return t.getFullYear()+String(t.getMonth()+1).padStart(2,'0')+String(t.getDate()).padStart(2,'0')};
const ymdLabel=d=>new Date(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6,8)).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const ago=t=>{const m=Math.round((Date.now()-Date.parse(t))/6e4);return m<60?Math.max(1,m)+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'};
const ext=(u,t)=>u?`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`:t;
const skel=n=>Array.from({length:n},()=>'<div class="hb-sk"></div>').join('');
const offline=k=>C.WEB?`<p class="hb-none">Couldn't load this right now. Try again in a minute.</p>`
  :`<p class="hb-none">Live ${esc(LG[k]?.full||'')} numbers load on <a href="https://statjawn.com/#lg-${k}" target="_blank" rel="noopener">statjawn.com</a>. The preview here can't reach outside sources.</p>`;
const st={date:{},poll:0};

L.isLg=h=>/^lg-[a-z]+/.test(h)&&!!LG[h.slice(3).split('-')[0]];
L.key=h=>h.slice(3).split('-')[0];
L.page=async(h,ctx)=>{C=ctx;clearTimeout(st.poll);const [k,t0]=h.slice(3).split('-');const lg=LG[k];const tab=lg.tabs.includes(t0)?t0:lg.tabs[0];const M=$('#main');
  const socRow=lg.soc?`<div class="lg-sub">${['epl','ucl','mls'].map(x=>`<a href="#lg-${x}${tab!=='scores'?'-'+tab:''}" aria-current="${x===k}">${esc(LG[x].full)}</a>`).join('')}</div>`:'';
  M.innerHTML=`<div class="hb nofold lg" style="--sc:${lg.c}">
    <div class="hb-ph"><div class="crumb"><a href="#home">Stat Jawn</a> / <a href="#sports">Sports</a> / ${esc(lg.soc?'Soccer':lg.full)}</div>
      <h1>${esc(lg.soc?'Soccer':lg.full)}${lg.home?' injuries and news':''}</h1>
      <p class="lede" data-cl="1">${lg.home?`Live injury reports and headlines for every ${esc(lg.n)} team. The full ${esc(lg.n)} board is on <a href="${lg.home}">${lg.n==='NFL'?'This Week':'Tonight'}</a>.`:'Live scores, '+(lg.tabs.includes('standings')?'standings':'rankings')+(lg.tabs.includes('leaders')?', stat leaders':'')+(lg.tabs.includes('injuries')?', injuries':'')+' and news, updated as it happens.'}</p></div>
    ${socRow}<div class="hb-tabs" role="tablist">${lg.tabs.map(t=>`<a role="tab" class="lg-tab" href="#lg-${k}${t===lg.tabs[0]?'':'-'+t}" aria-selected="${t===tab}">${TABN[t]}</a>`).join('')}</div>
    <div id="lgBody">${skel(6)}</div><p class="hb-note">Scores, stats, injuries and news from ESPN. Odds shown on scores are DraftKings lines as listed by ESPN. Research, not advice.</p></div>`;
  const body=$('#lgBody');
  try{await ({scores,standings,rankings,leaders,injuries,news}[tab])(k,lg,body)}catch(e){if($('#lgBody')===body)body.innerHTML=offline(k)}
};

/* ---------- scores ---------- */
async function scores(k,lg,el,quiet){
  const d=st.date[k]||etYMD();
  const u=`${B}${lg.p}/scoreboard?dates=${d}${lg.sbq?'&'+lg.sbq:''}`;
  const j=await J(u,quiet?0:6e4);if(!el.isConnected)return;
  const ev=(j.events||[]).slice().sort((a,b)=>stRank(a)-stRank(b)||Date.parse(a.date)-Date.parse(b.date));
  const live=ev.filter(e=>e.status?.type?.state==='in').length;
  el.innerHTML=`<div class="lg-dn"><button data-d="-1" aria-label="Previous day">‹</button><b>${esc(ymdLabel(d))}</b><button data-d="1" aria-label="Next day">›</button>${d!==etYMD()?'<button data-d="0">Today</button>':''}<span>${ev.length?`${ev.length} game${ev.length===1?'':'s'}${live?` · <em class="lg-live">${live} live</em>`:''}`:''}</span></div>
    ${ev.length?`<div class="lg-games">${ev.map(game).join('')}</div>`:`<p class="hb-none">No ${esc(lg.full)} games on this date.${lg.off&&d===etYMD()?' '+esc(lg.off):''}</p>${lg.off&&d===etYMD()?`<p class="lg-jump"><a href="#lg-${k}-standings">2026 standings</a><a href="#lg-${k}-leaders">2026 leaders</a><a href="#lg-${k}-news">Offseason news</a></p>`:''}`}`;
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const n=+b.dataset.d;st.date[k]=n?ymdShift(d,n):etYMD();scores(k,lg,el)});
  if(!ev.length&&!lg.off)J(`${B}${lg.p}/scoreboard${lg.sbq?'?'+lg.sbq:''}`,6e5).then(x=>{const nx=(x.events||[]).map(e=>e.date).filter(t=>Date.parse(t)>Date.now()).sort()[0];
    if(!nx||!el.isConnected)return;const y=new Date(nx).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');if(y===d)return;
    const p=document.createElement('p');p.className='lg-jump';p.innerHTML=`<a href="#" data-j="${y}">Next games: ${esc(ymdLabel(y))}</a>`;el.appendChild(p);
    p.querySelector('a').onclick=e=>{e.preventDefault();st.date[k]=y;scores(k,lg,el)}}).catch(()=>0);
  if(live){st.poll=setTimeout(()=>{if(el.isConnected&&!document.hidden)scores(k,lg,el,1).catch(()=>0)},3e4)}
}
const stRank=e=>({in:0,pre:1,post:2}[e.status?.type?.state]??3);
function game(e){
  const c=e.competitions?.[0]||{},s=e.status?.type||{},cs=c.competitors||[];
  const a=cs.find(x=>x.homeAway==='away')||cs[0],h=cs.find(x=>x.homeAway==='home')||cs[1];
  const odd=c.odds?.[0],bc=(c.broadcasts||[]).flatMap(b=>b.names||[]).slice(0,2).join(', ');
  const t=x=>{if(!x)return '';const tm=x.team||{},rk=x.curatedRank?.current;const w=s.state==='post'&&x.winner;
    return `<div class="lg-tm${w?' w':''}${s.state==='post'&&!x.winner&&cs.some(y=>y.winner)?' l':''}">${tm.logo?`<img src="${esc(tm.logo)}" alt="" width="24" height="24" loading="lazy">`:'<i></i>'}<span>${rk&&rk<=25?`<small>${rk}</small> `:''}${esc(tm.shortDisplayName||tm.displayName||tm.abbreviation)}${x.records?.[0]?.summary?` <small class="rec">${esc(x.records[0].summary)}</small>`:''}</span><b>${s.state==='pre'?'':esc(x.score??'')}</b></div>`};
  const when=s.state==='pre'?new Date(e.date).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET':esc(s.shortDetail||s.detail||'');
  return `<a class="lg-g ${s.state||''}" href="${esc(e.links?.[0]?.href||'#')}" target="_blank" rel="noopener">
    <div class="lg-gh"><span class="${s.state==='in'?'lg-live':''}">${s.state==='in'?'● ':''}${when}</span><span>${esc(bc)}</span></div>${t(a)}${t(h)}
    <div class="lg-gf">${odd?.details?esc(odd.details):''}${odd?.overUnder?`${odd?.details?' · ':''}O/U ${esc(odd.overUnder)}`:''}${c.notes?.[0]?.headline?`<span>${esc(c.notes[0].headline)}</span>`:''}</div></a>`;
}

/* ---------- standings ---------- */
const sv=(en,name)=>{const s=(en.stats||[]).find(x=>x.name===name||x.type===name);return s?s:null};
async function standings(k,lg,el){
  const j=await J(`${S2}${lg.p}/standings`,6e5);if(!el.isConnected)return;const cfg=STD[lg.std];
  const groups=(j.children||[]).map(g=>({name:g.name,entries:(g.standings?.entries||(g.children||[]).flatMap(x=>x.standings?.entries||[]))}));
  if(!groups.length&&j.standings)groups.push({name:j.name,entries:j.standings.entries});
  const num=(en,n)=>{const s=sv(en,n);return s?(s.value??parseFloat(s.displayValue)):NaN};
  const notes=new Map();
  el.innerHTML=`<div class="hb-mods">${groups.map(g=>{const rows=g.entries.slice().sort((a,b)=>cfg.asc?num(a,cfg.sort)-num(b,cfg.sort):num(b,cfg.sort)-num(a,cfg.sort)||num(b,'wins')-num(a,'wins'));
    return `<section class="hb-mod wide"><div class="hb-mh"><h2>${esc(g.name)}</h2><span>${rows.length} teams</span></div><div class="lg-tw"><table class="lg-t"><thead><tr><th>#</th><th>Team</th>${cfg.cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr></thead><tbody>
    ${rows.map((en,i)=>{const tm=en.team||{},n=en.note;if(n?.description)notes.set(n.description,n.color);
      return `<tr${n?.color?` style="box-shadow:inset 3px 0 0 ${esc(n.color)}"`:''}><td>${i+1}</td><td class="lg-tn">${tm.logos?.[0]?.href?`<img src="${esc(tm.logos[0].href)}" alt="" width="20" height="20" loading="lazy">`:''}<b>${esc(tm.shortDisplayName||tm.displayName)}</b></td>${cfg.cols.map(c=>{const s=sv(en,c[0]);return `<td>${esc(s?String(s.displayValue).replace(/, \d+ PTS$/,''):'–')}</td>`}).join('')}</tr>`}).join('')}</tbody></table></div></section>`}).join('')}</div>
    ${notes.size?`<p class="lg-key">${[...notes].map(([d,c])=>`<span><i style="background:${esc(c)}"></i>${esc(d)}</span>`).join('')}</p>`:''}
    ${lg.off?`<p class="hb-note">${esc(lg.off)}</p>`:''}`;
}

/* ---------- rankings (college) ---------- */
async function rankings(k,lg,el,pick){
  const j=await J(`${B}${lg.p}/rankings`,6e5);if(!el.isConnected)return;const R=(j.rankings||[]).filter(r=>r.ranks?.length);
  if(!R.length){el.innerHTML='<p class="hb-none">No rankings posted right now.</p>';return}
  const cur=R[pick??0];
  el.innerHTML=`<div class="lg-sub">${R.map((r,i)=>`<button data-r="${i}" aria-current="${r===cur}">${esc(r.name)}</button>`).join('')}</div>
   <section class="hb-mod wide"><div class="hb-mh"><h2>${esc(cur.name)}</h2><span>${esc(cur.headline||cur.shortHeadline||'')}</span></div><div class="lg-tw"><table class="lg-t"><thead><tr><th>#</th><th>Team</th><th>Record</th><th>Move</th><th>Points</th><th>1st</th></tr></thead><tbody>
   ${cur.ranks.map(r=>{const tm=r.team||{},mv=(r.previous||0)&&r.current?r.previous-r.current:0;
     return `<tr><td>${r.current}</td><td class="lg-tn">${tm.logos?.[0]?.href||tm.logo?`<img src="${esc(tm.logos?.[0]?.href||tm.logo)}" alt="" width="20" height="20" loading="lazy">`:''}<b>${esc(tm.location||tm.nickname||tm.name)}</b></td><td>${esc(r.recordSummary||'')}</td><td class="${mv>0?'up':mv<0?'dn':''}">${!r.previous?'New':mv>0?'▲'+mv:mv<0?'▼'+(-mv):'–'}</td><td>${r.points||'–'}</td><td>${r.firstPlaceVotes||''}</td></tr>`}).join('')}</tbody></table></div></section>
   ${cur.others?.length?`<p class="hb-note">Also receiving votes: ${cur.others.slice(0,12).map(o=>esc((o.team?.location||o.team?.nickname||'')+' '+(o.points||''))).join(', ')}</p>`:''}`;
  el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>rankings(k,lg,el,+b.dataset.r));
}

/* ---------- leaders ---------- */
async function leaders(k,lg,el){
  let j;try{j=await J(`${V3}${lg.p}/leaders`,6e5)}catch(e){j=await J(`${V3}${lg.p}/leaders?season=${new Date().getFullYear()-1}`,6e5)}
  if(!el.isConnected)return;const cats=j.leaders?.categories||[];
  const pick=lg.lead.map(n=>cats.find(c=>c.name===n)).filter(Boolean);const show=pick.length?pick:cats.slice(0,8);
  el.innerHTML=`<p class="hb-k">${esc(j.requestedSeason?.displayName||'')} ${esc(j.requestedSeason?.type?.name||j.leaders?.name||'')}</p><div class="lg-lds">${show.map(c=>`<section class="hb-mod"><div class="hb-mh"><h2>${esc(c.displayName)}</h2><span>${esc(c.abbreviation||'')}</span></div><ol class="lg-ld">${(c.leaders||[]).slice(0,10).map((x,i)=>{const a=x.athlete||{},tm=x.team?.abbreviation||'';
    return `<li><span class="hb-cr">${i+1}</span>${a.headshot?.href?`<img src="${esc(a.headshot.href)}" alt="" width="34" height="34" loading="lazy">`:'<i></i>'}<span class="hb-ct"><b>${ext(a.links?.[0]?.href,esc(a.displayName))}</b><span>${esc(tm)}${a.position?.abbreviation?' · '+esc(a.position.abbreviation):''}</span></span><b class="lg-v">${esc(lv(x))}</b></li>`}).join('')}</ol></section>`).join('')}</div>
   ${lg.off?`<p class="hb-note">${esc(lg.off)}</p>`:''}`;
}

const lv=x=>{const d=String(x.displayValue??'');if(d.length<=8)return d;const v=+x.value;return isNaN(v)?d:Number.isInteger(v)?String(v):v<1?v.toFixed(3).replace(/^0/,''):v.toFixed(2)};
/* ---------- injuries ---------- */
async function injuries(k,lg,el){
  const j=await J(`${B}${lg.p}/injuries`,3e5);if(!el.isConnected)return;
  const teams=(j.injuries||[]).map(t=>({name:t.displayName,list:(t.injuries||[]).map(i=>({n:i.athlete?.displayName||'',pos:i.athlete?.position?.abbreviation||'',st:i.status||i.type?.description||'',d:i.date,c:i.shortComment||'',u:i.athlete?.links?.[0]?.href,ret:i.details?.returnDate,what:[i.details?.side!=='Not Specified'?i.details?.side:'',i.details?.type,i.details?.detail].filter(x=>x&&x!=='Not Specified').join(' ')}))})).map(t=>({...t,list:t.list.filter(i=>!/^active$/i.test(i.st))})).filter(t=>t.list.length).sort((a,b)=>a.name.localeCompare(b.name));
  const sts=[...new Set(teams.flatMap(t=>t.list.map(i=>i.st)))].filter(Boolean);
  const total=teams.reduce((s,t)=>s+t.list.length,0);
  const recent=teams.flatMap(t=>t.list.map(i=>({...i,team:t.name}))).filter(i=>Date.now()-Date.parse(i.d)<2*864e5).sort((a,b)=>Date.parse(b.d)-Date.parse(a.d));
  el.innerHTML=`<div class="hb-facts">${[[total,`players on the ${lg.n} injury report`],[teams.length,'teams with someone listed'],[recent.length,'updates in the last 48 hours']].map(([b,t])=>`<div class="hb-fact"><b>${b}</b><span>${esc(t)}</span></div>`).join('')}</div>
   <div class="lg-flt"><input type="search" id="injQ" placeholder="Search a player or team" aria-label="Search injuries"><select id="injS" aria-label="Status"><option value="">Every status</option>${sts.map(s=>`<option>${esc(s)}</option>`).join('')}</select></div>
   ${recent.length?`<section class="hb-mod wide lg-new"><div class="hb-mh"><h2>Latest updates</h2><span>last 48 hours</span></div>${recent.slice(0,8).map(i=>inj(i,1)).join('')}</section>`:''}
   <div class="lg-inj" id="injL"></div>`;
  const draw=()=>{const q=($('#injQ').value||'').toLowerCase(),s=$('#injS').value;
    const out=teams.map(t=>({...t,list:t.list.filter(i=>(!s||i.st===s)&&(!q||i.n.toLowerCase().includes(q)||t.name.toLowerCase().includes(q)))})).filter(t=>t.list.length);
    $('#injL').innerHTML=out.length?out.map(t=>`<section class="hb-mod"><div class="hb-mh"><h2>${esc(t.name)}</h2><span>${t.list.length}</span></div>${t.list.map(i=>inj(i)).join('')}</section>`).join(''):'<p class="hb-none">No one matches that.</p>'};
  $('#injQ').oninput=draw;$('#injS').onchange=draw;draw();
}
const stCls=s=>/out|injured reserve|^ir|suspen/i.test(s)?'dn':/day|question|doubt|probable/i.test(s)?'q':'';
function inj(i,team){return `<div class="lg-ir"><span class="lg-st ${stCls(i.st)}">${esc(i.st)}</span><span class="hb-ct"><b>${ext(i.u,esc(i.n))} <small>${esc(i.pos)}${team?' · '+esc(i.team):''}</small></b><span>${esc(i.what||'')}${i.ret?` · expected back ${esc(new Date(i.ret+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}))}`:''}${i.d?` · updated ${esc(ago(i.d))}`:''}</span>${i.c?`<span class="lg-c">${esc(i.c)}</span>`:''}</span></div>`}

/* ---------- news ---------- */
async function news(k,lg,el){
  const j=await J(`${B}${lg.p}/news?limit=24`,3e5);if(!el.isConnected)return;const a=j.articles||[];
  el.innerHTML=a.length?`<div class="lg-news">${a.map(x=>`<a href="${esc(x.links?.web?.href||'#')}" target="_blank" rel="noopener">${x.images?.[0]?.url?`<img src="${esc(x.images[0].url)}" alt="" loading="lazy">`:''}<span><b>${esc(x.headline)}</b><span>${esc(x.description||'')}</span><small>${x.published?esc(ago(x.published)):''}${x.byline?' · '+esc(x.byline):''}</small></span></a>`).join('')}</div>`:'<p class="hb-none">No headlines right now.</p>';
}

/* ---------- league strip for the Sports page and hub ---------- */
const STRIP=['mlb','nhl','cfb','cbb','epl','ucl','mls'];
L.strip=async(el,ctx)=>{if(!el)return;C=ctx||C;
  el.innerHTML=`<div class="hs-h"><h2><span class="hs-tag">More</span>Every league</h2><span class="hs-m">Live scores, standings, leaders, injuries and news</span></div><div class="lg-strip">${STRIP.map(k=>`<a href="#lg-${k}" style="--sc:${LG[k].c}"><b>${esc(LG[k].full)}</b><span id="lgc-${k}">${C.WEB?'Checking today…':'Scores and standings'}</span></a>`).join('')}</div>`;
  if(!C.WEB)return;
  STRIP.forEach(k=>J(`${B}${LG[k].p}/scoreboard?dates=${etYMD()}${LG[k].sbq?'&'+LG[k].sbq:''}`,12e4).then(j=>{const e=j.events||[],lv=e.filter(x=>x.status?.type?.state==='in').length,s=$('#lgc-'+k);
    if(s)s.innerHTML=e.length?`${e.length} game${e.length===1?'':'s'} today${lv?` · <em class="lg-live">${lv} live</em>`:''}`:(LG[k].off?'Offseason':'No games today')}).catch(()=>{const s=$('#lgc-'+k);if(s)s.textContent='Scores and standings'}));
};
L.games=async()=>{const r=await Promise.allSettled(STRIP.map(k=>J(`${B}${LG[k].p}/scoreboard?dates=${etYMD()}${LG[k].sbq?'&'+LG[k].sbq:''}`,12e4).then(j=>({k,n:(j.events||[]).length,live:(j.events||[]).filter(x=>x.status?.type?.state==='in').length}))));
  return r.filter(x=>x.status==='fulfilled').map(x=>({...x.value,name:LG[x.value.k].full}))};
L.LG=LG;

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&/^#lg-/.test(location.hash)&&!location.hash.slice(4).includes('-')){const k=location.hash.slice(4);if(LG[k]&&$('#lgBody'))scores(k,LG[k],$('#lgBody'),1).catch(()=>0)}});

const css=`
.lg .hb-tabs a{display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);color:var(--ink2);font-weight:700;font-size:13.5px;text-decoration:none}
.lg .hb-tabs a[aria-selected=true]{background:var(--sc);border-color:var(--sc);color:#0b1224}
.lg-sub{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
.lg-sub a,.lg-sub button{min-height:34px;padding:0 12px;border-radius:8px;border:1px solid var(--line2);background:none;color:var(--ink2);font-weight:700;font-size:13px;text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}
.lg-sub [aria-current=true]{border-color:var(--sc);color:var(--ink);box-shadow:inset 0 -2px 0 var(--sc)}
.lg-dn{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.lg-dn button{min-width:38px;min-height:38px;border-radius:10px;border:1px solid var(--line2);background:var(--panel);color:var(--ink);font-weight:800;font-size:15px;cursor:pointer;padding:0 10px}
.lg-dn b{font-size:16px;min-width:110px;text-align:center}.lg-dn>span{color:var(--mute);font-size:13px;margin-left:6px}
.lg-live{color:var(--bad);font-style:normal;font-weight:800}
.lg-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.lg-g{display:block;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:10px 14px 10px;color:var(--ink);text-decoration:none;border-top:3px solid var(--line2)}
.lg-g.in{border-top-color:var(--bad)}.lg-g:hover{border-color:var(--sc);text-decoration:none}
.lg-gh{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--mute);margin-bottom:6px;font-weight:600}
.lg-tm{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:10px;align-items:center;padding:5px 0}
.lg-tm img{width:24px;height:24px;object-fit:contain}.lg-tm i{width:24px}
.lg-tm span{font-weight:600;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lg-tm small{color:var(--mute);font-weight:700;font-size:11.5px}
.lg-tm b{font-stretch:72%;font-weight:850;font-size:22px;font-variant-numeric:tabular-nums}
.lg-tm.l{color:var(--mute)}.lg-tm.w b{color:var(--sc)}
.lg-gf{font-size:12px;color:var(--mute);margin-top:4px;min-height:16px}.lg-gf span{display:block}
.lg-jump{display:flex;gap:8px;flex-wrap:wrap}.lg-jump a{min-height:40px;display:inline-flex;align-items:center;padding:0 14px;border-radius:999px;border:1px solid var(--sc);color:var(--ink);font-weight:700}
.lg-tw{overflow-x:auto}
.lg-t{width:100%;border-collapse:collapse;font-size:13.5px;font-variant-numeric:tabular-nums}
.lg-t th{font-size:11.5px;color:var(--mute);font-weight:700;text-align:right;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
.lg-t td{text-align:right;padding:7px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
.lg-t th:nth-child(-n+2),.lg-t td:nth-child(-n+2){text-align:left}
.lg-t td:first-child{color:var(--mute);width:28px}
.lg-tn{display:flex;align-items:center;gap:8px}.lg-tn img{width:20px;height:20px;object-fit:contain}
.lg-t .up{color:var(--good)}.lg-t .dn{color:var(--bad)}
.lg-key{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--mute);margin:10px 2px 0}.lg-key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;vertical-align:-1px}
.lg-lds{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.lg-ld{list-style:none;margin:0;padding:0}
.lg-ld li{display:grid;grid-template-columns:22px 34px minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line)}
.lg-ld li:first-child{border-top:0}.lg-ld img{width:34px;height:34px;border-radius:50%;object-fit:cover;background:var(--panel2)}.lg-ld .hb-cr{font-size:16px}
.lg-v{font-stretch:72%;font-weight:850;font-size:19px;font-variant-numeric:tabular-nums}
.lg-ld li:first-child .lg-v{color:var(--sc)}
.lg-flt{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.lg-flt input,.lg-flt select{min-height:40px;border-radius:10px;border:1px solid var(--line2);background:var(--panel);color:var(--ink);padding:0 12px;font-size:16px}
.lg-flt input{flex:1 1 220px}
.lg-inj{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;align-items:start}
.lg-new{margin-bottom:14px}
.lg-ir{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;padding:8px 0;border-top:1px solid var(--line);align-items:start}
.hb-mh+.lg-ir{border-top:0}
.lg-ir .hb-ct b{white-space:normal}.lg-ir .hb-ct b small{color:var(--mute);font-weight:600}.lg-ir .hb-ct span{white-space:normal}
.lg-c{color:var(--ink2)!important;font-size:13px;margin-top:2px}
.lg-st{font-size:11px;font-weight:800;padding:3px 7px;border-radius:6px;background:var(--panel2);color:var(--ink2);white-space:nowrap;margin-top:1px}
.lg-st.dn{background:color-mix(in srgb,var(--bad) 18%,transparent);color:var(--bad)}.lg-st.q{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}
.lg-news{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.lg-news a{display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;color:var(--ink);text-decoration:none}
.lg-news a:hover{border-color:var(--sc);text-decoration:none}
.lg-news img{width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--panel2)}
.lg-news a>span{padding:12px 14px;display:flex;flex-direction:column;gap:6px}.lg-news b{font-size:15px;line-height:1.3}.lg-news a>span>span{font-size:13px;color:var(--ink2)}.lg-news small{color:var(--mute);font-size:12px}
.lg-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.lg-strip a{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);text-decoration:none;box-shadow:inset 0 3px 0 var(--sc)}
.lg-strip a:hover{border-color:var(--sc);text-decoration:none}.lg-strip b{font-size:15px}.lg-strip span{font-size:12.5px;color:var(--mute)}
.lgstrip{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:16px}
@media(max-width:760px){.lg-games,.lg-lds,.lg-inj,.lg-news{grid-template-columns:minmax(0,1fr)}.lg .hb-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:12px}.lg .hb-tabs a{flex:none}.lg-strip{grid-template-columns:repeat(2,minmax(0,1fr))}}
:root[data-theme=light] .lg .hb-tabs a[aria-selected=true]{color:#0b1224}
`;
const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
window.SJLeagues=L;
})();
