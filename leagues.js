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
  nfl:{n:'NFL',full:'NFL',p:'football/nfl',c:'var(--accline)',tabs:['scores','injuries','news'],home:'#week'},
  nba:{n:'NBA',full:'NBA',p:'basketball/nba',c:'#f28c28',tabs:['scores','injuries','news'],home:'#nba'},
  golf:{n:'Golf',full:'PGA Tour',p:'golf/pga',c:'#7fd67f',tabs:['leaderboard','news'],ev:1},
  ufc:{n:'UFC',full:'UFC',p:'mma/ufc',c:'#ff5a5a',tabs:['card','news'],ev:1},
  f1:{n:'F1',full:'Formula 1',p:'racing/f1',c:'#ff2e63',tabs:['results','news'],ev:1},
  nascar:{n:'NASCAR',full:'NASCAR Cup Series',p:'racing/nascar-premier',c:'#ffc24b',tabs:['results','news'],ev:1}
};
const TABN={leaderboard:'Leaderboard',card:'Fight card',results:'Results',scores:'Scores',standings:'Standings',rankings:'Rankings',leaders:'Leaders',injuries:'Injuries',news:'News'};
const STD={
  mlb:{sort:'winPercent',cols:[['wins','W'],['losses','L'],['winPercent','PCT'],['gamesBehind','GB'],['pointsFor','RS'],['pointsAgainst','RA'],['pointDifferential','DIFF'],['streak','STRK'],['lasttengames','L10']]},
  nhl:{sort:'points',cols:[['gamesPlayed','GP'],['wins','W'],['losses','L'],['otLosses','OTL'],['points','PTS'],['pointsFor','GF'],['pointsAgainst','GA'],['pointDifferential','DIFF'],['streak','STRK'],['lasttengames','L10']]},
  soccer:{sort:'rank',asc:1,cols:[['gamesPlayed','GP'],['wins','W'],['ties','D'],['losses','L'],['pointsFor','GF'],['pointsAgainst','GA'],['pointDifferential','GD'],['points','PTS']]}
};
const etYMD=(k=0)=>new Date(Date.now()+k*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');
const ymdShift=(d,k)=>{const t=new Date(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6,8)+k);return t.getFullYear()+String(t.getMonth()+1).padStart(2,'0')+String(t.getDate()).padStart(2,'0')};
const ymdLabel=d=>new Date(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6,8)).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
const ago=t=>{const m=Math.round((Date.now()-Date.parse(t))/6e4);return m<60?Math.max(1,m)+' min ago':m<1440?Math.round(m/60)+' hr ago':(d=>d+(d===1?' day ago':' days ago'))(Math.round(m/1440))};
const ext=(u,t)=>u?`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`:t;
const skel=n=>Array.from({length:n},()=>'<div class="hb-sk"></div>').join('');
const offline=k=>C.WEB?`<p class="hb-none">Couldn't load this right now. Try again in a minute.</p>`
  :`<p class="hb-none">Live ${esc(LG[k]?.full||'')} numbers load on <a href="https://statjawn.com/#lg-${k}" target="_blank" rel="noopener">statjawn.com</a>. The preview here can't reach outside sources.</p>`;
const st={date:{},poll:0,re:null};
/* keep a page fresh: on a timer while it is being watched, right away when someone comes back, and again after a failed load */
const again=(ok,fn,ms)=>{clearTimeout(st.poll);st.re=()=>{if(ok())fn().catch(()=>again(ok,fn,3e4))};if(ms)st.poll=setTimeout(()=>{if(!document.hidden)st.re?.()},ms)};


L.isLg=h=>/^lg-[a-z]+/.test(h)&&!!LG[h.slice(3).split('-')[0]];
L.key=h=>h.slice(3).split('-')[0];
L.page=async(h,ctx)=>{C=ctx;clearTimeout(st.poll);st.re=null;const [k,t0]=h.slice(3).split('-');const lg=LG[k];if(t0&&/^g\d+$/.test(t0))return gamePage(k,lg,t0.slice(1));const tab=lg.tabs.includes(t0)?t0:lg.tabs[0];const M=$('#main');
  const socRow=lg.soc?`<div class="lg-sub">${['epl','ucl','mls'].map(x=>`<a href="#lg-${x}${tab!=='scores'?'-'+tab:''}" aria-current="${x===k}">${esc(LG[x].full)}</a>`).join('')}</div>`:'';
  M.innerHTML=`<div class="hb nofold lg" style="--sc:${lg.c}">
    <div class="hb-ph"><div class="crumb"><a href="#home">Stat Jawn</a> / <a href="#sports">Sports</a> / ${esc(lg.soc?'Soccer':lg.full)}</div>
      <h1>${esc(lg.soc?'Soccer':lg.full)}${lg.home?' live':''}</h1>
      <p class="lede" data-cl="1">${lg.home?`Live scores with box scores and win probability, injury reports and headlines for every ${esc(lg.n)} team. The full ${esc(lg.n)} board is on <a href="${lg.home}">${lg.n==='NFL'?'This Week':'Tonight'}</a>.`:lg.ev?({golf:'The live leaderboard, round by round, and the latest golf news.',ufc:'The next UFC card, fight by fight, with records and results.',f1:'The latest Grand Prix results, every session, and what is next.',nascar:'The latest Cup Series race results and what is next.'})[k]:'Live scores, '+(lg.tabs.includes('standings')?'standings':'rankings')+(lg.tabs.includes('leaders')?', stat leaders':'')+(lg.tabs.includes('injuries')?', injuries':'')+' and news, updated as it happens.'}</p></div>
    ${socRow}<div class="hb-tabs" role="tablist">${lg.tabs.map(t=>`<a role="tab" class="lg-tab" href="#lg-${k}${t===lg.tabs[0]?'':'-'+t}" aria-selected="${t===tab}">${TABN[t]}</a>`).join('')}</div>
    <div id="lgBody">${skel(6)}</div><p class="hb-note">Scores, stats, injuries and news from ESPN. Odds shown on scores are DraftKings lines as listed by ESPN. Research, not advice.</p></div>`;
  const body=$('#lgBody');
  try{await ({scores,standings,rankings,leaders,injuries,news,leaderboard:evPage,card:evPage,results:evPage}[tab])(k,lg,body)}catch(e){if($('#lgBody')===body){body.innerHTML=offline(k);st.re=()=>{if(body.isConnected)L.page(h,C)}}}
};

/* ---------- scores ---------- */
async function scores(k,lg,el,quiet){
  const d=st.date[k]||etYMD();
  const u=`${B}${lg.p}/scoreboard?dates=${d}${lg.sbq?'&'+lg.sbq:''}`;
  const j=await J(u,quiet?0:6e4);if(!el.isConnected)return;
  const ev=(j.events||[]).slice().sort((a,b)=>stRank(a)-stRank(b)||Date.parse(a.date)-Date.parse(b.date));
  const live=ev.filter(e=>e.status?.type?.state==='in').length;
  el.innerHTML=`<div class="lg-dn"><button data-d="-1" aria-label="Previous day">‹</button><b>${esc(ymdLabel(d))}</b><button data-d="1" aria-label="Next day">›</button>${d!==etYMD()?'<button data-d="0">Today</button>':''}<span>${ev.length?`${ev.length} game${ev.length===1?'':'s'}${live?` · <em class="lg-live">${live} live</em>`:''}`:''}</span></div>
    ${ev.length?`<div class="lg-games">${ev.map(e=>game(e,k)).join('')}</div>`:`<p class="hb-none">No ${esc(lg.full)} games on this date.${lg.off&&d===etYMD()?' '+esc(lg.off):''}</p>${lg.off&&d===etYMD()?`<p class="lg-jump"><a href="#lg-${k}-standings">2026 standings</a><a href="#lg-${k}-leaders">2026 leaders</a><a href="#lg-${k}-news">Offseason news</a></p>`:''}`}`;
  el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const n=+b.dataset.d;st.date[k]=n?ymdShift(d,n):etYMD();scores(k,lg,el)});
  if(!ev.length&&!lg.off)J(`${B}${lg.p}/scoreboard${lg.sbq?'?'+lg.sbq:''}`,6e5).then(x=>{const nx=(x.events||[]).map(e=>e.date).filter(t=>Date.parse(t)>Date.now()).sort()[0];
    if(!nx||!el.isConnected)return;const y=new Date(nx).toLocaleDateString('en-CA',{timeZone:'America/New_York'}).replace(/-/g,'');if(y===d)return;
    const p=document.createElement('p');p.className='lg-jump';p.innerHTML=`<a href="#" data-j="${y}">Next games: ${esc(ymdLabel(y))}</a>`;el.appendChild(p);
    p.querySelector('a').onclick=e=>{e.preventDefault();st.date[k]=y;scores(k,lg,el)}}).catch(()=>0);
  again(()=>el.isConnected,()=>scores(k,lg,el,1),live?3e4:ev.some(e=>e.status?.type?.state==='pre')?12e4:0);
}
const stRank=e=>({in:0,pre:1,post:2}[e.status?.type?.state]??3);
function game(e,k){
  const c=e.competitions?.[0]||{},s=e.status?.type||{},cs=c.competitors||[];
  const a=cs.find(x=>x.homeAway==='away')||cs[0],h=cs.find(x=>x.homeAway==='home')||cs[1];
  const odd=c.odds?.[0],bc=(c.broadcasts||[]).flatMap(b=>b.names||[]).slice(0,2).join(', ');
  const t=x=>{if(!x)return '';const tm=x.team||{},rk=x.curatedRank?.current;const w=s.state==='post'&&x.winner;
    return `<div class="lg-tm${w?' w':''}${s.state==='post'&&!x.winner&&cs.some(y=>y.winner)?' l':''}">${SJPic.chip(tm,22)||'<i></i>'}<span>${rk&&rk<=25?`<small>${rk}</small> `:''}${esc(tm.shortDisplayName||tm.displayName||tm.abbreviation)}${x.records?.[0]?.summary?` <small class="rec">${esc(x.records[0].summary)}</small>`:''}</span><b>${s.state==='pre'?'':esc(x.score??'')}</b></div>`};
  const when=s.state==='pre'?new Date(e.date).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET':esc(s.shortDetail||s.detail||'');
  return `<a class="lg-g ${s.state||''}" href="#lg-${k}-g${esc(e.id)}">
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
      return `<tr${n?.color?` style="box-shadow:inset 3px 0 0 ${esc(n.color)}"`:''}><td>${i+1}</td><td class="lg-tn">${SJPic.chip(tm,18)}<b>${esc(tm.shortDisplayName||tm.displayName)}</b></td>${cfg.cols.map(c=>{const s=sv(en,c[0]);return `<td>${esc(s?String(s.displayValue).replace(/, \d+ PTS$/,''):'–')}</td>`}).join('')}</tr>`}).join('')}</tbody></table></div></section>`}).join('')}</div>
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
     return `<tr><td>${r.current}</td><td class="lg-tn">${SJPic.chip(tm,18)}<b>${esc(tm.location||tm.nickname||tm.name)}</b></td><td>${esc(r.recordSummary||'')}</td><td class="${mv>0?'up':mv<0?'dn':''}">${!r.previous?'New':mv>0?'▲'+mv:mv<0?'▼'+(-mv):'–'}</td><td>${r.points||'–'}</td><td>${r.firstPlaceVotes||''}</td></tr>`}).join('')}</tbody></table></div></section>
   ${cur.others?.length?`<p class="hb-note">Also receiving votes: ${cur.others.slice(0,12).map(o=>esc((o.team?.location||o.team?.nickname||'')+' '+(o.points||''))).join(', ')}</p>`:''}`;
  el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>rankings(k,lg,el,+b.dataset.r));
}

/* ---------- leaders ---------- */
async function leaders(k,lg,el){
  let j;try{j=await J(`${V3}${lg.p}/leaders`,6e5)}catch(e){j=await J(`${V3}${lg.p}/leaders?season=${new Date().getFullYear()-1}`,6e5)}
  if(!el.isConnected)return;const cats=j.leaders?.categories||[];
  const pick=lg.lead.map(n=>cats.find(c=>c.name===n)).filter(Boolean);const show=pick.length?pick:cats.slice(0,8);
  el.innerHTML=`<p class="hb-k">${esc(j.requestedSeason?.displayName||'')} ${esc(j.requestedSeason?.type?.name||j.leaders?.name||'')}</p><div class="lg-lds">${show.map(c=>`<section class="hb-mod"><div class="hb-mh"><h2>${esc(c.displayName)}</h2><span>${esc(c.abbreviation||'')}</span></div><ol class="lg-ld">${(c.leaders||[]).slice(0,10).map((x,i)=>{const a=x.athlete||{},tm=x.team?.abbreviation||'';
    return `<li><span class="hb-cr">${i+1}</span>${SJPic.initials(a.displayName)}<span class="hb-ct"><b>${ext(a.links?.[0]?.href,esc(a.displayName))}</b><span>${esc(tm)}${a.position?.abbreviation?' · '+esc(a.position.abbreviation):''}</span></span><b class="lg-v">${esc(lv(x))}</b></li>`}).join('')}</ol></section>`).join('')}</div>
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
function inj(i,team){return `<div class="lg-ir"><span class="lg-st ${stCls(i.st)}">${esc(i.st)}</span><span class="hb-ct"><b>${ext(i.u,esc(i.n))} <small>${esc(i.pos)}${team?' · '+esc(i.team):''}</small></b><span>${esc(String(i.what||'').replace(/\b(\w+) \1\b/gi,'$1'))}${i.ret&&!/question|doubt|day/i.test(i.st)?` · expected back ${esc(new Date(i.ret+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}))}`:''}${i.d?` · updated ${esc(ago(i.d))}`:''}</span>${i.c&&!/^(questionable|doubtful|out|ir|injured reserve|day-to-day|probable)$/i.test(i.c.trim())?`<span class="lg-c">${esc(i.c)}</span>`:''}</span></div>`}

/* ---------- news ---------- */
async function news(k,lg,el){
  const j=await J(`${B}${lg.p}/news?limit=24`,3e5);if(!el.isConnected)return;const a=j.articles||[];
  el.innerHTML=a.length?`<div class="lg-news">${a.map(x=>`<a href="${esc(x.links?.web?.href||'#')}" target="_blank" rel="noopener"><span><b>${esc(x.headline)}</b><span>${esc(x.description||'')}</span><small>via ESPN${x.published?' · '+esc(ago(x.published)):''}${x.byline?' · '+esc(x.byline):''}</small></span></a>`).join('')}</div>`:'<p class="hb-none">No headlines right now.</p>';
}

/* ---------- event sports: golf, UFC, F1, NASCAR ---------- */
const evPick=j=>{const ev=j.events||[];return ev.find(e=>e.status?.type?.state==='in')||ev.find(e=>e.status?.type?.state==='pre')||ev[ev.length-1]};
const flag=a=>a?.flag?.alt?`<span class="fctry">${esc(a.flag.alt)}</span>`:'';
function nextUp(j){const cal=j.leagues?.[0]?.calendar||[];const n=cal.find(c=>Date.parse(c.startDate||c.endDate)>Date.now());
  return n?`<p class="lg-next">Next up: <b>${esc(n.label||'')}</b>, ${esc(new Date(n.startDate).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}))}</p>`:''}
async function evPage(k,lg,el,quiet){
  const j=await J(`${B}${lg.p}/scoreboard`,quiet?0:6e4);if(!el.isConnected)return;
  const e=evPick(j);if(!e){el.innerHTML=`<p class="hb-none">No ${esc(lg.full)} event on the schedule right now.</p>${nextUp(j)}`;return}
  const es=e.status?.type||{},when=new Date(e.date).toLocaleDateString('en-US',{month:'short',day:'numeric'})+(e.endDate&&e.endDate.slice(0,10)!==e.date.slice(0,10)?' to '+new Date(e.endDate).toLocaleDateString('en-US',{month:'short',day:'numeric'}):'');
  const venue=e.competitions?.[0]?.venue?.fullName||e.circuit?.fullName||'';
  let body='';
  if(k==='golf'){const cs=(e.competitions?.[0]?.competitors||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0));
    const sc=c=>{const v=String(c.score??'');return v==='E'?0:parseFloat(v)};let pos=0,prev=null;
    const rounds=Math.max(0,...cs.map(c=>(c.linescores||[]).length));
    body=`<section class="hb-mod wide"><div class="hb-mh"><h2>Leaderboard</h2><span>${cs.length} players</span></div><div class="lg-tw"><table class="lg-t"><thead><tr><th>Pos</th><th>Player</th><th>To par</th>${Array.from({length:rounds},(_,i)=>`<th>R${i+1}</th>`).join('')}<th>Total</th></tr></thead><tbody>
      ${cs.slice(0,70).map((c,i)=>{const v=sc(c);if(v!==prev){pos=i+1;prev=v}const tie=cs.filter(x=>sc(x)===v).length>1;const tot=(c.linescores||[]).reduce((t,l)=>t+(+l.value||0),0);
        return `<tr><td>${isNaN(v)?'–':(tie?'T':'')+pos}</td><td class="lg-tn">${flag(c.athlete)}<b>${esc(c.athlete?.displayName||'')}</b></td><td><b>${esc(c.score??'–')}</b></td>${Array.from({length:rounds},(_,r)=>`<td>${esc(c.linescores?.[r]?.value!=null?Math.round(c.linescores[r].value):'')}</td>`).join('')}<td>${tot?Math.round(tot):''}</td></tr>`}).join('')}</tbody></table></div></section>`}
  else if(k==='ufc'){const fights=(e.competitions||[]).slice().reverse();
    body=`<div class="lg-fights">${fights.map((f,i)=>{const fs=(f.competitors||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0));const fst=f.status?.type||{};
      return `<div class="lg-fight${i===0?' main':''}"><div class="lg-gh"><span>${i===0?'Main event · ':''}${esc(f.type?.abbreviation||'')}</span><span>${fst.state==='post'?esc(fst.shortDetail||'Final'):fst.state==='in'?'<em class="lg-live">Live</em>':''}</span></div>
        ${fs.map(c=>`<div class="lg-tm${fst.state==='post'?(c.winner?' w':' l'):''}">${flag(c.athlete)}<span>${esc(c.athlete?.displayName||'')} <small class="rec">${esc(c.records?.[0]?.summary||'')}</small></span><b>${fst.state==='post'&&c.winner?'W':''}</b></div>`).join('')}</div>`}).join('')}</div>`}
  else{const comps=e.competitions||[];const race=comps.find(c=>/race/i.test(c.type?.abbreviation||c.type?.text||''))||comps[comps.length-1];
    const res=(race?.competitors||[]).slice().sort((a,b)=>(a.order||0)-(b.order||0));
    body=`${comps.length>1?`<div class="lg-sub">${comps.map(c=>`<span class="lg-sess${c===race?' on':''}">${esc(c.type?.abbreviation||'')} · ${esc(c.status?.type?.shortDetail||'')}</span>`).join('')}</div>`:''}
      <section class="hb-mod wide"><div class="hb-mh"><h2>${esc(race?.type?.abbreviation==='Race'||!race?.type?'Race':race.type.abbreviation)} results</h2><span>${res.length} drivers</span></div>
      <ol class="lg-ld">${res.slice(0,25).map(c=>`<li><span class="hb-cr">${c.order||''}</span>${flag(c.athlete)||'<i></i>'}<span class="hb-ct"><b>${esc(c.athlete?.displayName||'')}</b><span>${esc(c.team?.displayName||c.vehicle?.manufacturer||'')}</span></span><b class="lg-v">${c.winner?'Winner':''}</b></li>`).join('')}</ol></section>`}
  el.innerHTML=`<div class="lg-evh"><h2>${esc(e.name)}</h2><p>${esc(when)}${venue?' · '+esc(venue):''} · <span class="${es.state==='in'?'lg-live':''}">${esc(es.state==='pre'?'Upcoming':es.detail||es.description||'')}</span></p></div>${body}${es.state==='post'?nextUp(j):''}`;
  again(()=>el.isConnected,()=>evPage(k,lg,el,1),es.state==='in'?6e4:0);
}

/* ---------- game page: box score, scoring, win probability ---------- */
async function gamePage(k,lg,id,quiet){
  const M=$('#main');
  if(!quiet)M.innerHTML=`<div class="hb nofold lg" style="--sc:${lg.c}"><div class="hb-ph"><div class="crumb"><a href="#home">Stat Jawn</a> / <a href="#sports">Sports</a> / <a href="#lg-${k}">${esc(lg.full)}</a> / Game</div><div id="lgGame">${skel(5)}</div></div><div id="lgGB"></div><p class="hb-note">Box score, plays, win probability and odds from ESPN. Research, not advice.</p></div>`;
  const el=$('#lgGame'),gb=$('#lgGB');
  let d;try{d=await J(`${B}${lg.p}/summary?event=${encodeURIComponent(id)}`,quiet?0:2e4)}catch(e){if(quiet)throw e;if(el){el.innerHTML=offline(k);st.re=()=>{if(el.isConnected)gamePage(k,lg,id)}}return}
  if(!el?.isConnected)return;
  const comp=d.header?.competitions?.[0]||{},s=comp.status?.type||{},cs=comp.competitors||[];
  const A=cs.find(c=>c.homeAway==='away')||cs[0]||{},H=cs.find(c=>c.homeAway==='home')||cs[1]||{};
  const T=c=>c.team||{};
  const ab={};cs.forEach(c=>ab[T(c).id]=T(c).abbreviation);
  const per=Math.max((A.linescores||[]).length,(H.linescores||[]).length);
  const live=s.state==='in';
  const side=c=>`<div class="lg-gs ${s.state==='post'&&c.winner?'w':''}">${SJPic.chip(T(c),56)}<span>${esc(T(c).displayName||T(c).abbreviation||'')}<small>${esc(c.record?.[0]?.summary||c.record?.[0]?.displayValue||'')}</small></span><b>${s.state==='pre'?'':esc(c.score??'')}</b></div>`;
  const pc=d.pickcenter?.[0];
  el.innerHTML=`<div class="lg-ghd">${side(A)}<div class="lg-gmid"><span class="${live?'lg-live':''}">${live?'● ':''}${esc(s.state==='pre'?new Date(comp.date).toLocaleString('en-US',{weekday:'short',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET':s.shortDetail||s.detail||'')}</span>${pc?.details?`<small>${esc(pc.details)}${pc.overUnder?' · O/U '+esc(pc.overUnder):''}</small>`:''}</div>${side(H)}</div>
    ${per?`<div class="lg-tw"><table class="lg-t lg-ls"><thead><tr><th>Team</th>${Array.from({length:per},(_,i)=>`<th>${i+1}</th>`).join('')}<th>T</th></tr></thead><tbody>${[A,H].map(c=>`<tr><td><b>${esc(T(c).abbreviation||'')}</b></td>${Array.from({length:per},(_,i)=>`<td>${esc(c.linescores?.[i]?.displayValue??'')}</td>`).join('')}<td><b>${esc(c.score??'')}</b></td></tr>`).join('')}</tbody></table></div>`:''}`;
  const parts=[];
  // win probability
  const wp=(d.winprobability||[]).map(x=>x.homeWinPercentage).filter(v=>typeof v==='number');
  if(wp.length>3){const W=600,Hh=150,n=wp.length,pts=wp.map((v,i)=>`${(i/(n-1)*W).toFixed(1)},${((1-v)*Hh).toFixed(1)}`).join(' ');const last=wp[n-1];
    parts.push(`<section class="hb-mod wide"><div class="hb-mh"><h2>Win probability</h2><span>${esc(T(H).abbreviation)} ${Math.round(last*100)}% · ${esc(T(A).abbreviation)} ${Math.round((1-last)*100)}%</span></div>
      <svg class="lg-wp" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Win probability over the game"><line x1="0" y1="${Hh/2}" x2="${W}" y2="${Hh/2}" class="mid"/><polyline points="${pts}" class="ln"/></svg>
      <div class="lg-wpl"><span>Start</span><span>Above the dotted line: ${esc(T(H).abbreviation)} favored · below: ${esc(T(A).abbreviation)}</span><span>${s.state==='post'?'Final':'Now'}</span></div></section>`)}
  // scoring or recent plays
  const bball=/basketball/.test(lg.p);
  let sp=d.scoringPlays||(d.plays||[]).filter(p=>p.scoringPlay)||[];
  if(!sp.length&&d.keyEvents)sp=d.keyEvents.filter(p=>p.scoringPlay);
  if(bball){const pl=(d.plays||[]).slice(-12).reverse();if(pl.length)parts.push(`<section class="hb-mod"><div class="hb-mh"><h2>Latest plays</h2><span>${pl.length}</span></div>${pl.map(p=>`<div class="lg-pl"><span>${esc(p.period?.displayValue||'')} ${esc(p.clock?.displayValue||'')}</span><span>${esc(p.text||'')}</span><b>${esc(p.awayScore??'')}–${esc(p.homeScore??'')}</b></div>`).join('')}</section>`)}
  else if(sp.length)parts.push(`<section class="hb-mod"><div class="hb-mh"><h2>Scoring</h2><span>${sp.length}</span></div>${sp.map(p=>`<div class="lg-pl"><span>${esc(ab[p.team?.id]||p.team?.abbreviation||'')} · ${esc(p.period?.displayValue||(p.period?.number?'P'+p.period.number:''))} ${esc(p.clock?.displayValue||'')}</span><span>${esc(p.text||p.type?.text||'')}</span><b>${esc(p.awayScore??'')}–${esc(p.homeScore??'')}</b></div>`).join('')}</section>`);
  // leaders
  const ld=(d.leaders||[]).filter(t=>t.leaders?.length);
  if(ld.length)parts.push(`<section class="hb-mod"><div class="hb-mh"><h2>Top performers</h2></div>${ld.map(t=>`<div class="lg-ldt"><b>${esc(t.team?.abbreviation||t.team?.displayName||'')}</b>${t.leaders.slice(0,3).map(c=>{const x=c.leaders?.[0];return x?`<div class="lg-pl"><span>${esc(c.displayName||c.name||'')}</span><span>${esc(x.athlete?.displayName||'')}</span><b>${esc(x.displayValue||'')}</b></div>`:''}).join('')}</div>`).join('')}</section>`);
  // team stats
  const bt=d.boxscore?.teams||[];
  if(bt.length===2&&bt[0].statistics?.length){const a=bt.find(t=>t.homeAway==='away')||bt[0],h=bt.find(t=>t.homeAway==='home')||bt[1];const hm=new Map((h.statistics||[]).map(x=>[x.name,x]));
    parts.push(`<section class="hb-mod"><div class="hb-mh"><h2>Team stats</h2><span>${esc(a.team?.abbreviation||'')} · ${esc(h.team?.abbreviation||'')}</span></div><div class="lg-tw"><table class="lg-t lg-ts"><tbody>${(a.statistics||[]).slice(0,18).map(x=>`<tr><td>${esc(x.displayValue??'')}</td><td>${esc(x.label||x.abbreviation||x.name)}</td><td>${esc(hm.get(x.name)?.displayValue??'')}</td></tr>`).join('')}</tbody></table></div></section>`)}
  // player box score
  const bp=d.boxscore?.players||[];
  if(bp.length)parts.push(`<section class="hb-mod wide"><div class="hb-mh"><h2>Box score</h2></div>${bp.map(t=>(t.statistics||[]).map(g=>{const ath=(g.athletes||[]).filter(x=>!x.didNotPlay&&(x.stats||[]).length);if(!ath.length)return '';const lab=g.labels||g.names||[];
    return `<p class="lg-bsh">${esc(t.team?.displayName||t.team?.abbreviation||'')}${g.name||g.text?' · '+esc(g.text||g.name):''}</p><div class="lg-tw"><table class="lg-t lg-bs"><thead><tr><th>Player</th>${lab.map(l=>`<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${ath.map(x=>`<tr><td class="lg-tn"><b>${esc(x.athlete?.shortName||x.athlete?.displayName||'')}</b> <small>${esc(x.athlete?.position?.abbreviation||'')}</small></td>${(x.stats||[]).map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}).join('')).join('')}</section>`);
  const v=d.gameInfo?.venue;if(v?.fullName)parts.push(`<p class="hb-note">${esc(v.fullName)}${v.address?.city?', '+esc(v.address.city):''}${d.gameInfo?.attendance?` · attendance ${Number(d.gameInfo.attendance).toLocaleString()}`:''}</p>`);
  gb.innerHTML=parts.length?`<div class="hb-mods">${parts.join('')}</div>`:(s.state==='pre'?'<p class="hb-none">The box score fills in once the game starts.</p>':'');
  again(()=>location.hash===`#lg-${k}-g${id}`,()=>gamePage(k,lg,id,1),live?3e4:s.state==='pre'?12e4:0);
}

/* ---------- league strip for the Sports page and hub ---------- */
const STRIP=['mlb','nhl','cfb','cbb','epl','ucl','mls','golf','ufc','f1','nascar'];
L.strip=async(el,ctx)=>{if(!el)return;C=ctx||C;
  el.innerHTML=`<div class="hs-h"><h2><span class="hs-tag">More</span>Every league</h2><span class="hs-m">Live scores, standings, leaders, injuries and news</span></div><div class="lg-strip">${STRIP.map(k=>`<a href="#lg-${k}" style="--sc:${LG[k].c}"><b>${esc(LG[k].full)}</b><span id="lgc-${k}">${C.WEB?'Checking today…':'Scores and standings'}</span></a>`).join('')}</div>`;
  if(!C.WEB)return;
  STRIP.filter(k=>LG[k].ev).forEach(k=>J(`${B}${LG[k].p}/scoreboard`,6e5).then(j=>{const s=$('#lgc-'+k),e=evPick(j);if(!s)return;
    if(!e){s.textContent='Latest results and news';return}const st=e.status?.type?.state;s.innerHTML=`${esc(e.shortName||e.name)} · ${st==='in'?'<em class="lg-live">live</em>':st==='pre'?esc(new Date(e.date).toLocaleDateString('en-US',{month:'short',day:'numeric'})):'Final'}`}).catch(()=>0));
  STRIP.filter(k=>!LG[k].ev).forEach(k=>J(`${B}${LG[k].p}/scoreboard?dates=${etYMD()}${LG[k].sbq?'&'+LG[k].sbq:''}`,12e4).then(j=>{const e=j.events||[],lv=e.filter(x=>x.status?.type?.state==='in').length,s=$('#lgc-'+k);
    if(s)s.innerHTML=e.length?`${e.length} game${e.length===1?'':'s'} today${lv?` · <em class="lg-live">${lv} live</em>`:''}`:(LG[k].off?'Offseason':'No games today')}).catch(()=>{const s=$('#lgc-'+k);if(s)s.textContent='Scores and standings'}));
};
L.games=async()=>{const r=await Promise.allSettled(STRIP.filter(k=>!LG[k].ev).map(k=>J(`${B}${LG[k].p}/scoreboard?dates=${etYMD()}${LG[k].sbq?'&'+LG[k].sbq:''}`,12e4).then(j=>({k,n:(j.events||[]).length,live:(j.events||[]).filter(x=>x.status?.type?.state==='in').length}))));
  return r.filter(x=>x.status==='fulfilled').map(x=>({...x.value,name:LG[x.value.k].full}))};
L.heads=async()=>{const r=await Promise.allSettled(['nfl','nba','nhl','cfb'].map(k=>J(`${B}${LG[k].p}/news?limit=6`,3e5).then(j=>(j.articles||[]).filter(a=>a.headline&&/^https:/.test(a.links?.web?.href||'')&&a.type!=='Media').slice(0,k==='nfl'||k==='nba'?3:1).map(a=>({k:LG[k].n,t:a.headline,u:a.links.web.href,d:Date.parse(a.published),w:ago(a.published)})))));const s=new Set();return r.flatMap(x=>x.status==='fulfilled'?x.value:[]).filter(x=>!s.has(x.u)&&s.add(x.u)).sort((a,b)=>b.d-a.d)};
L.board=async()=>{const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}),ks=['nfl','nba','nhl','cfb','cbb','epl','ucl','mls'],r=await Promise.allSettled(ks.map(k=>J(`${B}${LG[k].p}/scoreboard${k==='nfl'?'':'?dates='+etYMD()+(LG[k].sbq?'&'+LG[k].sbq:'')}`,1e4).then(j=>(j.events||[]).map(e=>{const c=e.competitions?.[0]||{},t=e.status?.type||{},cs=c.competitors||[],f=(x,o)=>{const m=x?.team||{},k2=x?.curatedRank?.current;return{ab:m.abbreviation||m.shortDisplayName||'',c:m.color,c2:m.alternateColor,s:t.state==='pre'?'':(x?.score??''),w:!!x?.winner||!cs.some(y=>y.winner),r:k2&&k2<=25?k2:''}},A=cs.find(x=>x.homeAway==='away')||cs[0],H=cs.find(x=>x.homeAway==='home')||cs[1];if(!A||!H)return null;const at=Date.parse(e.date),d=new Date(at),today=d.toLocaleDateString('en-CA',{timeZone:'America/New_York'})===day,a=f(A),h=f(H),tm=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).replace(/ [AP]M/,''),od=c.odds?.[0]?.details;
  return{k,lg:LG[k].n,st:t.state||'pre',at,today,a,h,href:`#lg-${k}-g${e.id}`,when:t.state==='pre'?(today?'':d.toLocaleDateString('en-US',{weekday:'short',timeZone:'America/New_York'})+' ')+tm:(t.shortDetail||t.detail||''),note:t.state==='pre'&&od?od:'',big:k==='cbb'?!!(a.r||h.r):k==='cfb'||k==='nfl'||k==='nba'||k==='nhl'||k==='epl'||k==='ucl'}}).filter(Boolean))));return r.flatMap(x=>x.status==='fulfilled'?x.value:[])};
L.hurt=async()=>{const r=await Promise.allSettled(['nfl','nba'].map(k=>J(`${B}${LG[k].p}/injuries`,3e5).then(j=>(j.injuries||[]).flatMap(t=>(t.injuries||[]).map(i=>({k:LG[k].n,team:t.displayName||'',n:i.athlete?.displayName||'',st:i.status||'',d:Date.parse(i.date),w:ago(i.date),what:i.details?.type&&i.details.type!=='Not Specified'?String(i.details.type).toLowerCase():''}))).filter(i=>i.n&&!/^active$/i.test(i.st)).sort((a,b)=>b.d-a.d).slice(0,5))));const a=r.flatMap(x=>x.status==='fulfilled'?x.value:[]).sort((a,b)=>b.d-a.d);if(!a.length)throw 0;return a};
const gn=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,'').replace(/[^a-z]/g,'');
L.guard=async S=>{const get=k=>J(`${B}${LG[k].p}/injuries`,3e5).then(j=>(j.injuries||[]).flatMap(t=>(t.injuries||[]).map(i=>({n:i.athlete?.displayName||'',st:i.status||'',at:Date.parse(i.date),why:i.details?.type&&i.details.type!=='Not Specified'?String(i.details.type).toLowerCase():''})))).catch(()=>null);
  const [f,b]=await Promise.all([get('nfl'),get('nba')]);S.nbaLive=b;S.al={};if(f?.length||b?.length)S.checkedAt=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET';
  const w=S.week;if(f&&w){const known=new Set([...(w.out_names||[]),...(w.ir_names||[])].map(gn)),up=(w.games||[]).filter(g=>!g.played),first=Math.min(...up.map(g=>Date.parse(g.date+'T'+g.time+':00-05:00')).filter(x=>x>0)),wk0=first-2.6*864e5;
    const out=[],q=[];f.forEach(i=>{if(!i.n||/^active$/i.test(i.st))return;const fresh=i.at>=wk0;if(/reserve|suspen|^ir/i.test(i.st)||/^(out|doubtful)/i.test(i.st)&&fresh)out.push(i.n);else if(/^(out|doubtful)/i.test(i.st)||/question|day/i.test(i.st)&&fresh)q.push(i.n)});
    const nw=out.filter(n=>!known.has(gn(n))),O=new Set([...known,...out.map(gn)]);w.out_names=[...new Set([...(w.out_names||[]),...nw])];w.q_names=[...new Set([...(w.q_names||[]),...q])].filter(n=>!O.has(gn(n)));
    const N=new Set(nw.map(gn)),D=w.bets;up.forEach(g=>{const qb=[g.away_qb,g.home_qb].filter(x=>x&&N.has(gn(x)));if(qb.length){S.al['nfl'+g.id]=qb;if(D?.picks)D.picks=D.picks.filter(p=>p.game!==g.id)}});if(D?.td)D.td=D.td.filter(p=>!O.has(gn(p.name)))}
  L.guardNBA(S)};
L.guardNBA=S=>{const b=S.nbaLive,n=S.nba;if(!b||!n||n._g)return;n._g=1;const ix=new Map(n.players.map(p=>[gn(p.name),p])),G=n.slate?.games||[],today=n.slate?.date===new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});if(!today)return;
  b.forEach(i=>{const p=ix.get(gn(i.n));if(!p)return;const why=i.why?` (${i.why})`:'';if(/^(out|doubtful|suspen)/i.test(i.st)){const had=/^(out|doubtful)/i.test(p.inj||'')||/^out/i.test(p.status||'');p.inj='Out'+why;p.status='Out tonight'+why;p.proj=null;if(!had&&p.min>=20){const g=G.find(g=>g.away===p.team||g.home===p.team);if(g)(S.al['nba'+g.id]=S.al['nba'+g.id]||[]).push(p.name)}}else if(/day|question/i.test(i.st)&&!p.inj)p.inj='Questionable'+why})};
L.note=(S,h,M)=>{if(!S.al||!M||!(h==='gamesims'||h==='week'||h.startsWith('week-')||h==='nba'||h==='nba-sims'))return;const sp=h.startsWith('nba')?'nba':'nfl',a=Object.entries(S.al).filter(([k])=>k.startsWith(sp));if(!a.length||M.querySelector('.lvn'))return;M.insertAdjacentHTML('afterbegin',`<p class="lvn"><b>Out, but still counted in these numbers:</b> ${a.map(([k,v])=>`${esc(v.join(', '))} (${esc(k.slice(3).replace('@',' at '))})`).join('; ')}. Numbers can change until a game starts, then they lock.</p>`)};
L.LG=LG;

const back=()=>{if(!document.hidden&&/^#lg-/.test(location.hash))st.re?.()};document.addEventListener('visibilitychange',back);addEventListener('online',back);

const css=`
.lg .hb-tabs a{display:inline-flex;align-items:center;min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);color:var(--ink2);font-weight:700;font-size:13.5px;text-decoration:none}
.lg .hb-tabs a[aria-selected=true]{background:var(--sc);border-color:var(--sc);color:#0b1224}
.lg-sub{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
.lg-sub a,.lg-sub button{min-height:34px;padding:0 12px;border-radius:8px;border:1px solid var(--line2);background:none;color:var(--ink2);font-weight:700;font-size:13px;text-decoration:none;display:inline-flex;align-items:center;cursor:pointer}
.lg-sub [aria-current=true]{border-color:var(--sc);color:var(--ink);box-shadow:inset 0 -2px 0 var(--sc)}
.lg-dn{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 14px}
.lg-dn button{min-width:38px;min-height:38px;border-radius:10px;border:1px solid var(--line2);background:var(--panel);color:var(--ink);font-weight:700;font-size:15px;cursor:pointer;padding:0 10px}
.lg-dn b{font-size:16px;min-width:110px;text-align:center}.lg-dn>span{color:var(--mute);font-size:13px;margin-left:6px}
.lg-live{color:var(--bad);font-style:normal;font-weight:700}
.lg-games{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.lg-g{display:block;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:10px 14px 10px;color:var(--ink);text-decoration:none;border-top:3px solid var(--line2)}
.lg-g.in{border-top-color:var(--bad)}.lg-g:hover{border-color:var(--sc);text-decoration:none}
.lg-gh{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:var(--mute);margin-bottom:6px;font-weight:600}
.lg-tm{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:10px;align-items:center;padding:5px 0}
.lg-tm img{width:24px;height:24px;object-fit:contain}.lg-tm i{width:24px}
.lg-tm span{font-weight:600;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lg-tm small{color:var(--mute);font-weight:700;font-size:11.5px}
.lg-tm b{font-weight:700;font-size:22px;font-variant-numeric:tabular-nums}
.lg-tm.l{color:var(--mute)}.lg-tm.w b{color:var(--sc)}
.lg-gf{font-size:12px;color:var(--mute);margin-top:4px;min-height:16px}.lg-gf span{display:block}.lg-gf:empty{display:none}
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
.lg-v{font-weight:700;font-size:19px;font-variant-numeric:tabular-nums}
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
.lg-st{font-size:11px;font-weight:700;padding:3px 7px;border-radius:6px;background:var(--panel2);color:var(--ink2);white-space:nowrap;margin-top:1px}
.lg-st.dn{background:color-mix(in srgb,var(--bad) 18%,transparent);color:var(--bad)}.lg-st.q{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}
.lg-news{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.lg-news a{display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden;color:var(--ink);text-decoration:none}
.lg-news a:hover{border-color:var(--sc);text-decoration:none}
.lg-news img{width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--panel2)}
.lg-news a>span{padding:12px 14px;display:flex;flex-direction:column;gap:6px}.lg-news b{font-size:15px;line-height:1.3}.lg-news a>span>span{font-size:13px;color:var(--ink2)}.lg-news small{color:var(--mute);font-size:12px}
.lg-ghd{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:14px;align-items:center;margin:8px 0 12px}
.lg-gs{display:flex;align-items:center;gap:12px}.lg-gs:last-child{flex-direction:row-reverse;text-align:right}
.lg-gs img{width:56px;height:56px;object-fit:contain}.lg-gs span{font-weight:700;font-size:16px;display:flex;flex-direction:column}.lg-gs small{color:var(--mute);font-weight:600;font-size:12px}
.lg-gs b{font-weight:700;font-size:54px;line-height:1;margin-left:auto;font-variant-numeric:tabular-nums}.lg-gs:last-child b{margin-left:0;margin-right:auto}
.lg-gs.w b{color:var(--sc)}
.lg-gmid{display:flex;flex-direction:column;align-items:center;gap:4px;font-weight:700;font-size:13px;text-align:center}.lg-gmid small{color:var(--mute);font-weight:600}
.lg-ls td,.lg-ls th{text-align:center!important}.lg-ls td:first-child,.lg-ls th:first-child{text-align:left!important}
.lg-wp{width:100%;height:150px;display:block;background:var(--panel2);border-radius:8px}.lg-wp .mid{stroke:var(--line2);stroke-dasharray:4 4}.lg-wp .ln{fill:none;stroke:var(--sc);stroke-width:2.5;vector-effect:non-scaling-stroke}
.lg-wpl{display:flex;justify-content:space-between;font-size:11px;color:var(--mute);margin-top:4px}
.lg-pl{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;padding:6px 0;border-top:1px solid var(--line);font-size:13px;align-items:baseline}
.lg-pl>span:first-child{color:var(--mute);font-size:12px;white-space:nowrap}.lg-pl b{font-variant-numeric:tabular-nums;white-space:nowrap}
.lg-ldt>b{display:block;margin-top:8px;font-size:13px;color:var(--sc)}
.lg-ts td{text-align:center}.lg-ts td:nth-child(2){color:var(--mute);font-size:12px}.lg-ts td:first-child,.lg-ts td:last-child{font-weight:700;width:30%}
.lg-ts td:first-child{text-align:left}.lg-ts td:last-child{text-align:right}
.lg-bsh{font-weight:700;margin:12px 0 4px;font-size:13px}.lg-bs td,.lg-bs th{padding:5px 6px;font-size:12.5px;text-align:right!important}.lg-bs td:first-child,.lg-bs th:first-child{text-align:left!important}
.lg-evh h2{margin:0 0 4px;font-size:22px}.lg-evh p{margin:0 0 14px;color:var(--mute);font-size:13.5px}
.lg-fl{width:18px;height:12px;object-fit:cover;border-radius:2px;margin-right:6px;vertical-align:-1px}
.lg-fights{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px}
.lg-fight{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 14px;border-top:3px solid var(--line2)}.lg-fight.main{border-top-color:var(--sc);grid-column:1/-1}
.lg-sess{font-size:12px;padding:4px 9px;border-radius:7px;border:1px solid var(--line2);color:var(--ink2)}.lg-sess.on{border-color:var(--sc);color:var(--ink)}
.lg-next{margin:14px 2px;font-size:14px}
.lg-ld img.lg-fl{width:24px;height:16px;border-radius:2px}
@media(max-width:760px){.lg-ghd{gap:8px;align-items:start}.lg-gs,.lg-gs:last-child{flex-direction:column;align-items:flex-start;gap:4px}.lg-gs:last-child{align-items:flex-end;text-align:right}.lg-gs img{width:36px;height:36px}.lg-gs b{font-size:40px;margin:0!important}.lg-gs span{font-size:13px}.lg-gmid{padding-top:44px}}
.lg-strip{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.lg-strip a{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);text-decoration:none;box-shadow:inset 0 3px 0 var(--sc)}
.lg-strip a:hover{border-color:var(--sc);text-decoration:none}.lg-strip b{font-size:15px}.lg-strip span{font-size:12.5px;color:var(--mute)}
.lgstrip{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:16px}
@media(max-width:760px){.lg-games,.lg-lds,.lg-inj,.lg-news{grid-template-columns:minmax(0,1fr)}.lg .hb-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:12px}.lg .hb-tabs a{flex:none}.lg-strip{grid-template-columns:repeat(2,minmax(0,1fr))}}
:root[data-theme=light] .lg .hb-tabs a[aria-selected=true]{color:var(--on)}
`;
const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
window.SJLeagues=L;
})();
