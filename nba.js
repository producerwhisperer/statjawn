/* Stat Jawn — NBA. Reads nba.json (built from ESPN box scores). Pages: tonight, players, teams, defense vs position, check my picks. */
(function(){
let S,esc,store,normName;
const bind=c=>({S,esc,store,normName}=c);
const f1=v=>v==null?'—':(+v).toFixed(1),pc=v=>(v*100).toFixed(1)+'%',pc0=v=>Math.round(v*100)+'%';
const amer=o=>o>0?'+'+o:String(o),implied=o=>o<0?-o/(-o+100):100/(o+100),payout=o=>o<0?100/-o:o/100;
const fair=p=>p<=0||p>=1?'—':p>=.5?'−'+Math.round(100*p/(1-p)):'+'+Math.round(100*(1-p)/p);
const N=()=>S.nba;
const tip=t=>{if(!t)return '';const [d,hm]=t.split('T');let [h,m]=hm.split(':').map(Number);const ap=h>=12?'PM':'AM';h=((h+11)%12)+1;return `${h}:${String(m).padStart(2,'0')} ${ap}`};
const dayName=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
const T=ab=>N().teams[ab]||{abbr:ab,name:ab,short:ab};
const rec=ab=>{const t=T(ab);return t.w!=null?`${t.w}-${t.l}`:''};
const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
const status=p=>p.status?.startsWith('Out tonight')?` <span class="vtag out" title="${esc(p.inj||p.status)}">Out</span>`:p.inj?` <span class="vtag q" title="${esc(p.inj)}">Q</span>`:p.status?` <span class="vtag q" title="${esc(p.status)}">${p.status.startsWith('Sat')?'DNP':'Missed'}</span>`:'';
const posName={G:'Guard',F:'Forward',C:'Center'};const p_q=p=>p.inj?1:2;
const sortT=(rows,cols,key,dir)=>{const c=cols.find(c=>c[0]===key)||cols[0];const f=c[2];return rows.slice().sort((a,b)=>{const x=f(a),y=f(b);return (typeof x==='string'?x.localeCompare(y):(y??-1e9)-(x??-1e9))*(dir?-1:1)})};

/* ---------- header / tabs ---------- */
const TABS=[['nba','Tonight'],['nba-sims','Game sims'],['nba-players','Players'],['nba-teams','Teams'],['nba-dvp','Defense vs position'],['nba-picks','Check my picks']];
function head(h,title,lede){const n=N();return `<div class="crumb">NBA · ${esc(n.season)} · stats through ${esc(dayName(n.through))}</div><h1>${title}</h1>${lede?`<p class="lede">${lede}</p>`:''}
  <nav class="wtabs">${TABS.map(([k,l])=>`<a href="#${k}" class="${h===k||(k==='nba-picks'&&h.startsWith('nba-picks'))?'on':''}">${l}</a>`).join('')}</nav>`}

/* ---------- tonight ---------- */
function tonight(M){const n=N(),G=n.slate.games;const site=store.get('nbaSite','fd');
  const P=n.players.filter(p=>p.proj).sort((a,b)=>b.proj[site]-a.proj[site]);
  const onSlate=p=>G.some(g=>g.away===p.team||g.home===p.team);const out=n.players.filter(p=>(p.status||p.inj)&&onSlate(p)&&p.min>=15).sort((a,b)=>(a.status.startsWith('Out tonight')?0:p_q(a))-(b.status.startsWith('Out tonight')?0:p_q(b))||b.min-a.min);
  const mx=x=>x>=1.06?'up':x<=.94?'dn':'';
  const card=g=>{const a=T(g.away),h=T(g.home),fav=g.line>0?g.home:g.away;return `<div class="nb-g" data-lg="nba" data-d="${esc(g.tip.slice(0,10))}" data-a="${esc(g.away)}" data-h="${esc(g.home)}" data-line="${g.line}"><div class="nb-gt"><span class="nb-st">${esc(tip(g.tip))} ET</span><span>${g.tv?esc(g.tv):''}</span><span class="pj">Projected</span></div>
    <div class="nb-tm"><b>${esc(a.short||g.away)}</b><span>${esc(rec(g.away))}${g.b2b[0]?' · 2nd night':''}</span><em>${f1(g.proj[0])}</em></div>
    <div class="nb-tm"><b>${esc(h.short||g.home)}</b><span>${esc(rec(g.home))}${g.b2b[1]?' · 2nd night':''}</span><em>${f1(g.proj[1])}</em></div>
    ${n.players?(()=>{const E=x=>{const t=1/(1+.3275911*x);return 1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x)},w=.5+.5*E(Math.abs(g.line)/14.3/Math.SQRT2);return `<p class="nb-cf"><span>We pick the ${esc(T(fav).short||fav)}</span>${SJCf.chip(SJCf.win(w))}</p>`})():''}
    <div class="nb-gm">${g.mkt?`Market ${esc(g.mkt.spread<=0?g.home:g.away)} −${Math.abs(g.mkt.spread)} · total ${g.mkt.total}<br>`:''}Stat Jawn line ${esc(fav)} −${Math.abs(g.line).toFixed(1)} · total ${g.total.toFixed(1)} · pace ${g.pace}</div></div>`};
  M.innerHTML=`<div class="nb nofold">${head('nba',G.length?`Tonight: ${G.length} game${G.length>1?'s':''}`:'No games tonight. Rest day.',G.length?`${esc(dayName(n.slate.date))}. Projected scores and fantasy points come from each team's pace and points per 100 possessions this season, each player's recent minutes, and how the opponent defends his position.${n.slate.adj?' Scores are adjusted for who is out.':''}`:'')}
   ${n.record?.done?.length?`<p class="nb-rec">We’ve picked ${n.record.done.filter(x=>x.p[1]>x.p[0]===x.s[1]>x.s[0]).length} of ${n.record.done.length} winners since ${dayName(n.record.done[0].d).replace(/^\w+, /,'')}. <a href="#record-nba">See every game</a></p>`:''}
   ${G.length?`<div class="nb-games">${G.map(card).join('')}</div>`:''}
   ${out.length?`<div class="card nb-out"><h3>${n.slate.injuries?'Injury report':'Sat out their team\'s last game'}</h3><p class="pk-h">${n.slate.injuries?'From today\'s official injury report, plus regulars who sat out their team\'s last game. '+(n.slate.adj?'Projected scores and player points are adjusted for everyone listed as out. Questionable players are counted as playing.':'Out players are left out of the player projections. Questionable players are counted as playing.')+'':'Not an injury report: these regulars missed the most recent game. Check team news before lock.'}</p><div class="inj-g">${[...new Set(G.flatMap(g=>[g.away,g.home]))].filter(t=>out.some(p=>p.team===t)).map(t=>`<div class="inj-t"><h4>${esc(T(t).short||t)}</h4><ul>${out.filter(p=>p.team===t).map(p=>`<li>${status(p).trim()}<span>${esc(p.name)} <small>${esc((/\(([^)]*)\)/.exec(p.inj||p.status||'')||[])[1]||(p.status||'').split(': ')[1]||'')}</small></span></li>`).join('')}</ul></div>`).join('')}</div></div>`:''}
   ${P.length?`<div class="nb-th"><h2>Projected fantasy points</h2><div class="chips" role="group" aria-label="Site"><button class="chip" data-site="fd" aria-pressed="${site==='fd'}">FanDuel</button><button class="chip" data-site="dk" aria-pressed="${site==='dk'}">DraftKings</button></div></div>
   <div class="tbox"><table><thead><tr><th class="l">Player</th><th class="l">Matchup</th><th>Min</th><th>Season</th><th>Last 5</th><th>Opp vs pos</th><th>Proj</th></tr></thead><tbody>${P.slice(0,60).map(p=>{const o=T(p.proj.opp),dv=o.dvp?.[p.pos];return `<tr><td class="l main">${esc(p.name)}<span class="sub">${esc(posName[p.pos]||p.pos)} · ${esc(p.team)}</span></td><td class="l">${N().slate.games.find(g=>g.home===p.team)?'v':'@'} ${esc(p.proj.opp)}</td><td class="num">${f1(p.proj.min)}</td><td class="num">${f1(p[site])}</td><td class="num">${f1(p.l5[site])}</td><td class="num ${mx(dv?.[site+'_x']||1)}" title="${dv?`${esc(o.short)} allow the ${ord(dv.rk)} most ${site.toUpperCase()} points to ${p.pos}s`:''}">${dv?ord(dv.rk):'—'}</td><td class="num main">${f1(p.proj[site])}</td></tr>`}).join('')}</tbody></table></div>
   <p class="note">Opp vs pos ranks how many fantasy points tonight's opponent gives up to the player's position: 1st gives up the most. Projections leave out players who sat their team's last game.</p>`:''}</div>`;
  M.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{store.set('nbaSite',b.dataset.site);tonight(M)})}


/* ---------- game sims ---------- */
let SIMS=null;
async function loadSims(){const L=window.SJNBAload;await Promise.all([window.SJNSim?0:L('nbasim.js?v=2'),window.SJNGame?0:L('nbagame.js?v=1'),S.nbasims?0:fetch('nbasims.json').then(r=>r.json()).then(j=>S.nbasims=j)]);return S.nbasims}
function simsPage(M){const D=S.nbasims,games=D.games,pc0=v=>Math.round(v*100)+'%';
  if(!games.length){M.innerHTML=`<div class="nb nofold">${head('nba-sims','NBA game sims','')}<div class="card pk-empty">Nothing to sim tonight. Rest day.</div></div>`;return}
  let cur=store.get('nbaSimG','');if(!games.find(g=>g.id===cur))cur=games[0].id;
  const nm=c=>T(c).short||c;
  const card=g=>{const a=g.inp.away.code,h=g.inp.home.code,s=g.sum,fav=g.line>=0?h:a;return `<button class="gsc${g.id===cur?' on':''}" data-g="${g.id}" aria-pressed="${g.id===cur}"><div class="gsr"><b>${esc(nm(a))}</b><span>${pc0(s.away.win)}</span></div><div class="gsb"><i style="width:${100*s.away.win}%"></i></div><div class="gsr"><b>${esc(nm(h))}</b><span>${pc0(s.home.win)}</span></div>
    <div class="gsm">Avg ${esc(a)} ${f1(s.away.avg)} · ${esc(h)} ${f1(s.home.avg)}<br>${g.mkt?'Market':'Stat Jawn'} line ${esc(fav)} −${Math.abs(g.line).toFixed(1)} covers ${pc0(s.fav_cover)} · over ${g.total.toFixed(1)} ${pc0(s.over)} · OT ${pc0(s.ot)}</div><div class="gst">${esc(tip(g.tip))} ET${g.tv?' · '+esc(g.tv):''}</div></button>`};
  const lead=(title,key,n=10)=>{const rows=[];games.forEach(g=>g.sum.props.forEach(p=>{if(p.p[key]>0)rows.push({...p,g})}));rows.sort((a,b)=>b.p[key]-a.p[key]);
    return `<div class="card"><h3 style="margin:0 0 8px">${title}</h3><div class="tbox"><table><thead><tr><th class="l">Player</th><th class="l">Game</th><th>Sims</th></tr></thead><tbody>${rows.slice(0,n).map(r=>`<tr><td class="l main">${esc(r.name)}<span class="sub">${esc(r.pos)} · ${esc(r.team)}</span></td><td class="l">${esc(r.g.inp.away.code)} @ ${esc(r.g.inp.home.code)}</td><td class="num main">${r.p[key].toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></div>`};
  M.innerHTML=`<div class="nb gsp nofold">${head('nba-sims','NBA game sims',`Every game tonight played ${D.n.toLocaleString()} times, possession by possession. Each player's shot volume, shooting, rebounding, passing and turnovers come from this season's box scores, scaled to tonight's projected minutes, and each team is tuned so its average score matches the Stat Jawn projection. Pick a game to watch one of those games play out, with the win odds re-simulated after every play.`)}
   <div class="card" id="gsv"><div class="gshead"><h2 data-gt></h2><div class="rp-seg gpick" role="group" aria-label="Which game to watch"><button data-pk="median" aria-pressed="true">Median game</button><button data-pk="random">Random game</button><button data-pk="upset">An upset</button><button data-pk="ot">Overtime</button><button data-pk="shootout">A shootout</button></div></div><p class="note" data-gn></p><div id="gsroot"></div></div>
   <h2 style="margin:22px 0 4px">Pick a game</h2><div class="gsgrid" role="group" aria-label="Games">${games.map(card).join('')}</div>
   <div class="card" id="gsprops"></div>
   <h2 style="margin:26px 0 10px">Slate leaders from ${D.n.toLocaleString()} sims</h2>
   <div class="gslead">${lead('30+ points','pts30',10)}${lead('Double-double','dd',10)}${lead('Triple-double','td',8)}${lead('5+ threes','tpm5',8)}${lead('10+ rebounds','reb10',8)}${lead('10+ assists','ast10',8)}</div>
   <p class="note">Sims are research, not betting advice. Probabilities come from our model, not sportsbook odds. Players who sat out their team's last game are left out. Updated ${esc(new Date(D.made).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'}))}.</p></div>`;
  const find=(g,kind)=>{const E=SJNSim,G={away:g.inp.away,home:g.inp.home},s=g.sum;if(kind==='median')return s.median;const favH=g.line>=0;
    for(let i=0;i<4000;i++){const sd=s.seed+Math.floor(Math.random()*s.n);if(kind==='random')return sd;const r=E.play(G,sd);
      if(kind==='upset'&&(favH?r.sc.A>r.sc.H:r.sc.H>r.sc.A))return sd;if(kind==='ot'&&r.state.q>4)return sd;if(kind==='shootout'&&r.sc.A+r.sc.H>=g.total+18)return sd}return s.median};
  const props=g=>{const P=g.sum.props;const sideRows=code=>P.filter(p=>p.team===code).sort((a,b)=>b.min-a.min);
    const row=p=>`<tr><td class="l main">${esc(p.name)}<span class="sub">${esc(p.pos)} · ${esc(p.team)} · ${f1(p.min)} min</span></td><td class="l">${f1(p.pts)} pts, ${f1(p.reb)} reb, ${f1(p.ast)} ast, ${f1(p.tpm)} 3PM</td><td class="l" style="white-space:normal">20+ pts ${p.p.pts20}% · 30+ ${p.p.pts30}% · 10+ reb ${p.p.reb10}% · 8+ ast ${p.p.ast8}% · 3+ threes ${p.p.tpm3}% · double-double ${p.p.dd}%</td></tr>`;
    $q('#gsprops').innerHTML=`<h2 style="margin:0 0 4px">Player outcomes · ${esc(T(g.inp.away.code).name)} at ${esc(T(g.inp.home.code).name)}</h2><p class="note" style="margin-top:0">Average stat line across ${g.sum.n.toLocaleString()} sims, and how often each player reached common marks.</p>
     <div class="tbox"><table><thead><tr><th class="l">Player</th><th class="l">Average line</th><th class="l">How often</th></tr></thead><tbody>${[...sideRows(g.inp.away.code),...sideRows(g.inp.home.code)].map(row).join('')}</tbody></table></div>`};
  const $q=s=>M.querySelector(s);
  const watch=(id,kind='median')=>{const g=games.find(x=>x.id===id);cur=id;store.set('nbaSimG',id);
    M.querySelectorAll('.gsc').forEach(b=>{const on=b.dataset.g===id;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});M.querySelectorAll('[data-pk]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pk===kind));
    const s=g.sum,A=T(g.inp.away.code).name,H=T(g.inp.home.code).name;$q('[data-gt]').textContent=`${A} at ${H}`;
    $q('[data-gn]').textContent=kind==='median'?`The median game: the one of ${s.n.toLocaleString()} closest to the typical margin and total (${s.medMargin===0?'even':(s.medMargin>0?H:A)+' by '+Math.abs(s.medMargin)}, ${s.medTotal} total points).`:kind==='upset'?'A game the underdog won.':kind==='ot'?'A game that went to overtime.':kind==='shootout'?`A game that went well over the ${g.total.toFixed(1)} total.`:`A game picked at random from the ${s.n.toLocaleString()}.`;
    SJNGame.replay($q('#gsroot'),{engine:SJNSim,game:g,seed:find(g,kind),speed:+store.get('nbaSimSpeed',2)||2,onSpeed:v=>store.set('nbaSimSpeed',v)});props(g)};
  M.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{watch(b.dataset.g);$q('#gsv').scrollIntoView({behavior:'smooth',block:'start'})});
  M.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>watch(cur,b.dataset.pk));
  watch(cur)}

/* ---------- players ---------- */
const PCOLS=[['name','Player',p=>p.name,'l'],['team','Team',p=>p.team,'l'],['gp','GP',p=>p.gp],['min','Min',p=>p.min],['pts','Pts',p=>p.pts],['reb','Reb',p=>p.reb],['ast','Ast',p=>p.ast],['tpm','3PM',p=>p.tpm],['stl','Stl',p=>p.stl],['blk','Blk',p=>p.blk],['tov','TO',p=>p.tov],['fgp','FG%',p=>p.fgp],['tpp','3P%',p=>p.tpp],['fd','FD',p=>p.fd],['dk','DK',p=>p.dk],['l5fd','FD L5',p=>p.l5.fd]];
function players(M){const n=N(),u=S.ui.nbaP||(S.ui.nbaP={sort:'fd',dir:0,pos:'',team:'',min:15,q:''});
  let R=n.players.filter(p=>(!u.pos||p.pos===u.pos)&&(!u.team||p.team===u.team)&&p.min>=u.min&&(!u.q||normName(p.name).includes(normName(u.q))));
  R=sortT(R,PCOLS,u.sort,u.dir);
  const teams=Object.keys(n.teams).sort();
  M.innerHTML=`<div class="nb nofold">${head('nba-players','NBA player stats','Per-game averages this season. FanDuel and DraftKings points use each site\'s scoring. Tap a player for his last ten games.')}
   <div class="filters"><input class="nb-q" type="search" placeholder="Find a player" value="${esc(u.q)}" aria-label="Find a player">
    <div class="chips">${[['','All'],['G','Guards'],['F','Forwards'],['C','Centers']].map(([k,l])=>`<button class="chip" data-pos="${k}" aria-pressed="${u.pos===k}">${l}</button>`).join('')}</div>
    <select class="nb-sel" aria-label="Team"><option value="">All teams</option>${teams.map(t=>`<option ${u.team===t?'selected':''}>${t}</option>`).join('')}</select>
    <select class="nb-min" aria-label="Minimum minutes">${[0,10,15,20,25,30].map(m=>`<option value="${m}" ${u.min===m?'selected':''}>${m?m+'+ min':'Any minutes'}</option>`).join('')}</select></div>
   <div class="tbox"><table><thead><tr>${PCOLS.map(c=>`<th class="${c[3]||''}"><button class="nb-s" data-k="${c[0]}" aria-label="Sort by ${c[1]}">${c[1]}${u.sort===c[0]?(u.dir?' ▲':' ▼'):''}</button></th>`).join('')}</tr></thead><tbody>${R.slice(0,250).map(p=>`<tr data-id="${p.id}" class="nb-row"><td class="l main"><span class="jin">${SJPic.byId('nba',p.id,p.team,26)}</span><button class="nb-pl">${esc(p.name)}</button>${status(p)}<span class="sub">${esc(posName[p.pos]||p.pos)}</span></td><td class="l">${esc(p.team)}</td>${PCOLS.slice(2).map(c=>`<td class="num${c[0]===u.sort?' main':''}">${c[0]==='gp'?p.gp:f1(c[2](p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
   <p class="note">${R.length} players. Shooting percentages are for the season.</p></div>`;
  const re=()=>players(M);
  M.querySelector('.nb-q').oninput=e=>{u.q=e.target.value;clearTimeout(S._nbq);S._nbq=setTimeout(()=>{re();const q=M.querySelector('.nb-q');q.focus();q.setSelectionRange(q.value.length,q.value.length)},250)};
  M.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>{u.pos=b.dataset.pos;re()});
  M.querySelector('.nb-sel').onchange=e=>{u.team=e.target.value;re()};M.querySelector('.nb-min').onchange=e=>{u.min=+e.target.value;re()};
  M.querySelectorAll('.nb-s').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(u.sort===k)u.dir^=1;else{u.sort=k;u.dir=['name','team'].includes(k)?1:0}re()});
  M.querySelectorAll('.nb-pl').forEach(b=>b.onclick=()=>{const tr=b.closest('tr'),nx=tr.nextElementSibling;if(nx?.classList.contains('nb-log')){nx.remove();return}
    const p=n.players.find(x=>x.id==tr.dataset.id);const L=(p.log||[]).slice(-10).reverse();
    tr.insertAdjacentHTML('afterend',`<tr class="nb-log"><td colspan="${PCOLS.length}"><div class="nb-hd"><figure class="ppic">${SJPic.byId('nba',p.id,p.team,120)}</figure></div>${L.length?`<table><thead><tr><th class="l">Date</th><th class="l">Opp</th><th>Min</th><th>Pts</th><th>Reb</th><th>Ast</th><th>3PM</th><th>Stl</th><th>Blk</th><th>TO</th></tr></thead><tbody>${L.map(g=>`<tr><td class="l">${esc(g[0])}</td><td class="l">${esc(g[1])}</td>${g.slice(2).map(v=>`<td class="num">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'No games logged yet.'}</td></tr>`);SJPic.photo(tr.nextElementSibling.querySelector('.ppic'),'nba',p.id,p.name)})}

/* ---------- teams ---------- */
const TCOLS=[['name','Team',t=>t.name,'l'],['w','W-L',t=>t.w/(t.w+t.l)],['l10','Last 10',t=>+t.l10.split('-')[0]],['ppg','Pts',t=>t.ppg],['oppg','Opp pts',t=>-t.oppg],['pace','Pace',t=>t.pace],['ortg','Off rtg',t=>t.ortg],['drtg','Def rtg',t=>-t.drtg],['net','Net',t=>t.net]];
function teams(M){const n=N(),u=S.ui.nbaT||(S.ui.nbaT={sort:'net',dir:0});const R=sortT(Object.values(n.teams),TCOLS,u.sort,u.dir);
  const cell=(t,c)=>c[0]==='name'?`<td class="l main">${esc(t.name)}<span class="sub">${esc(t.abbr)} · home ${esc(t.home)} · road ${esc(t.road)}</span></td>`:c[0]==='w'?`<td class="num main">${t.w}-${t.l}</td>`:c[0]==='l10'?`<td class="num">${esc(t.l10)}</td>`:
    `<td class="num${c[0]==='net'?(t.net>0?' up':' dn'):''}">${c[0]==='net'&&t.net>0?'+':''}${f1(t[c[0]])}${t[c[0]+'_rk']?`<small class="nb-rk">${ord(t[c[0]+'_rk'])}</small>`:''}</td>`;
  M.innerHTML=`<div class="nb nofold">${head('nba-teams','NBA team ratings','Ratings are points scored and allowed per 100 possessions; pace is possessions per 48 minutes. Net rating is the best single read on how good a team has been.')}
   <div class="tbox"><table><thead><tr>${TCOLS.map(c=>`<th class="${c[3]||''}"><button class="nb-s" data-k="${c[0]}">${c[1]}${u.sort===c[0]?(u.dir?' ▲':' ▼'):''}</button></th>`).join('')}</tr></thead><tbody>${R.map(t=>`<tr>${TCOLS.map(c=>cell(t,c)).join('')}</tr>`).join('')}</tbody></table></div>
   <p class="note">League average: pace ${n.lg.pace}, ${n.lg.ortg} points per 100 possessions.</p></div>`;
  M.querySelectorAll('.nb-s').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(u.sort===k)u.dir^=1;else{u.sort=k;u.dir=k==='name'?1:0}teams(M)})}

/* ---------- defense vs position ---------- */
function dvp(M){const n=N(),site=store.get('nbaSite','fd'),u=S.ui.nbaD||(S.ui.nbaD={pos:'G'});const pos=u.pos;
  const R=Object.values(n.teams).filter(t=>t.dvp?.[pos]).sort((a,b)=>b.dvp[pos][site]-a.dvp[pos][site]);const tonightT=new Set(n.slate.games.flatMap(g=>[g.away,g.home]));
  M.innerHTML=`<div class="nb nofold">${head('nba-dvp','Defense vs position','Fantasy points and box-score stats each defense gives up per game to guards, forwards and centers, as listed by ESPN. Teams at the top are the softest matchups.')}
   <div class="filters"><div class="chips">${['G','F','C'].map(k=>`<button class="chip" data-pos="${k}" aria-pressed="${pos===k}">${posName[k]}s</button>`).join('')}</div><div class="chips">${[['fd','FanDuel'],['dk','DraftKings']].map(([k,l])=>`<button class="chip" data-site="${k}" aria-pressed="${site===k}">${l}</button>`).join('')}</div></div>
   <div class="tbox"><table><thead><tr><th>#</th><th class="l">Defense</th><th>${site.toUpperCase()} pts</th><th>vs avg</th><th>Pts</th><th>Reb</th><th>Ast</th><th>3PM</th></tr></thead><tbody>${R.map((t,i)=>{const d=t.dvp[pos],x=d[site+'_x'];return `<tr><td class="num">${i+1}</td><td class="l main">${esc(t.name)}${tonightT.has(t.abbr)?' <span class="nb-tn">Tonight</span>':''}</td><td class="num main">${f1(d[site])}</td><td class="num ${x>=1.04?'up':x<=.96?'dn':''}">${x>=1?'+':''}${((x-1)*100).toFixed(0)}%</td><td class="num">${f1(d.pts)}</td><td class="num">${f1(d.reb)}</td><td class="num">${f1(d.ast)}</td><td class="num">${f1(d.tpm)}</td></tr>`}).join('')}</tbody></table></div>
   <p class="note">Totals are for all players at the position in a game added together. Green means more than the league average allowed.</p></div>`;
  M.querySelectorAll('[data-pos]').forEach(b=>b.onclick=()=>{u.pos=b.dataset.pos;dvp(M)});M.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>{store.set('nbaSite',b.dataset.site);dvp(M)})}

/* =====================================================================
   CHECK MY PICKS (NBA)
   ===================================================================== */
const ALIAS={sga:'shai gilgeous alexander',shai:'shai gilgeous alexander',luka:'luka doncic',kat:'karl anthony towns',ad:'anthony davis',wemby:'victor wembanyama',ant:'anthony edwards',lebron:'lebron james',giannis:'giannis antetokounmpo',cp3:'chris paul',book:'devin booker',trae:'trae young',ja:'ja morant',jjj:'jaren jackson',embiid:'joel embiid',zion:'zion williamson',dame:'damian lillard',spida:'donovan mitchell',jdub:'jalen williams',jokic:'nikola jokic',joker:'nikola jokic',steph:'stephen curry',kd:'kevin durant',pg:'paul george',sabonis:'domantas sabonis',chet:'chet holmgren',cade:'cade cunningham',paolo:'paolo banchero',tatum:'jayson tatum',brunson:'jalen brunson',bam:'bam adebayo'};
function findP(line){const nl=' '+normName(line).split(' ').map(w=>ALIAS[w]||w).join(' ')+' ';const L=N().players;let best=null;
  for(const p of L){const k=normName(p.name);if(k&&nl.includes(' '+k+' ')&&(!best||k.length>normName(best.name).length||(k.length===normName(best.name).length&&p.min>best.min)))best=p}
  if(best)return best;const toks=nl.trim().split(' ');
  for(let i=toks.length-1;i>=0;i--){const t=toks[i];if(t.length<3)continue;const C=L.filter(p=>normName(p.name).split(' ').slice(-1)[0]===t);if(!C.length)continue;
    if(C.length===1)return C[0];const f=toks[i-1]&&C.filter(p=>normName(p.name)[0]===toks[i-1][0]);if(f&&f.length===1)return f[0];
    const top=C.filter(p=>p.min>=15);if(top.length===1)return top[0];const tn=C.filter(p=>p.proj);if(tn.length===1)return tn[0];return {amb:C}}
  for(const t of toks){if(t.length<4)continue;const C=L.filter(p=>normName(p.name).split(' ')[0]===t&&p.min>=10);if(C.length===1)return C[0]}
  return null}
const NST=[['pra',/\bpra\b|points?\s*\+?\s*reb(ound)?s?\s*\+?\s*(and\s*)?ast|pts\s*\+\s*reb\s*\+\s*ast/,'pts + reb + ast',g=>g[3]+g[4]+g[5]],
  ['pr',/\bp\s*\+?\s*r\b|points?\s*(\+|and|&)\s*reb|pts\s*\+\s*reb/,'pts + reb',g=>g[3]+g[4]],['pa',/\bp\s*\+?\s*a\b|points?\s*(\+|and|&)\s*ast|pts\s*\+\s*ast/,'pts + ast',g=>g[3]+g[5]],
  ['ra',/\br\s*\+?\s*a\b|reb(ound)?s?\s*(\+|and|&)\s*ast/,'reb + ast',g=>g[4]+g[5]],['sb',/stocks|steals?\s*(\+|and|&)\s*blocks?|stl\s*\+\s*blk/,'steals + blocks',g=>g[7]+g[8]],
  ['tpm',/three|3\s*-?\s*(pt|pointers?|pm|s)\b|\b3pm\b|treys?/,'3-pointers made',g=>g[6]],['reb',/reb(ound)?s?\b|\breb\b/,'rebounds',g=>g[4]],['ast',/assists?|\bast\b/,'assists',g=>g[5]],
  ['stl',/steals?|\bstl\b/,'steals',g=>g[7]],['blk',/blocks?|\bblk\b/,'blocks',g=>g[8]],['tov',/turnovers?|\bto\b|\btov\b/,'turnovers',g=>g[9]],['pts',/points?|\bpts\b/,'points',g=>g[3]]];
const DVK={pts:'pts',reb:'reb',ast:'ast',tpm:'tpm'};
function parseNProp(raw){const P=findP(raw);if(!P)return {raw,err:'Couldn’t find that player. Try his full name.'};if(P.amb)return {raw,err:`More than one player matches: ${P.amb.slice(0,5).map(p=>p.name).join(', ')}. Add a first name.`};
  let low=' '+raw.toLowerCase()+' ';P.name.toLowerCase().split(/\s+/).forEach(t=>{low=low.replace(t,' ')});
  let odds=null;const om=[...low.matchAll(/(?:^|\s|\()([+-]\d{3,4})(?=\s|\)|$)/g)];if(om.length){odds=+om[om.length-1][1];low=low.replace(om[om.length-1][1],' ')}
  const dm=low.match(/\b(over|under)\b|(?:^|\s)([ou])\s?(?=\d)/);let dir=dm?((dm[1]||dm[2]).startsWith('u')?'under':'over'):'over';
  let st=null;for(const s of NST)if(s[1].test(low)){st=s;break}
  let L=null;const plus=low.match(/(\d+)\s*\+/);if(plus){L=+plus[1]-.5;dir='over'}else{const m=low.replace(/3\s*-?\s*(pt|pointers?|pm|s)\b|\b3pm\b/g,' ').match(/(\d+(?:\.\d+)?)/);if(m)L=+m[1]}
  if(!st)return {raw,err:`Found ${P.name}, but not the stat. Try points, rebounds, assists, threes or PRA.`};if(L==null)return {raw,err:`Found ${P.name} ${st[2]}, but no line number.`};
  return {raw,P,st,L,dir,odds}}
function simProb(x){const D=S.nbasims;if(!D)return null;let P=null;for(const g of D.games){P=g.sum.props.find(p=>p.name===x.P.name);if(P)break}if(!P)return null;
  const k={pts:'pts',reb:'reb',ast:'ast',tpm:'tpm',stl:'stl',blk:'blk',tov:'tov',pra:'pra'}[x.st[0]];if(!k||!P.d[k])return null;const q=P.d[k];
  const cdf=L=>{if(L<q[0])return 0;if(L>=q[100])return 1;let j=0;while(j<100&&q[j+1]<=L)j++;const lo=q[j],hi=q[j+1];return (j+(hi>lo?(L-lo)/(hi-lo):0))/100};
  const over=1-cdf(x.L);return x.dir==='over'?over:1-over}
function propDist(x){const p=x.P,log=(p.log||[]).filter(g=>g[2]>=8);if(log.length<3)return null;
  const g=N().slate.games.find(g=>g.away===p.team||g.home===p.team),opp=g?(g.away===p.team?g.home:g.away):null;
  const mins=p.proj?.min||(.55*p.l5.min+.45*p.min);let mf=1;const dk=DVK[x.st[0]];
  if(opp&&dk){const d=T(opp).dvp?.[p.pos];const lgv=Object.values(N().teams).map(t=>t.dvp?.[p.pos]?.[dk]).filter(v=>v!=null);const avg=lgv.reduce((a,b)=>a+b,0)/lgv.length;if(d&&avg)mf=Math.pow(d[dk]/avg,.5)}
  const pf=g?g.pace/N().lg.pace:1;
  const samp=log.map((G,i)=>({v:x.st[3](G)/G[2]*mins*mf*pf,w:.5+i/log.length}));const mean=samp.reduce((a,s)=>a+s.v*s.w,0)/samp.reduce((a,s)=>a+s.w,0);
  const sd=Math.sqrt(samp.reduce((a,s)=>a+s.w*(s.v-mean)**2,0)/samp.reduce((a,s)=>a+s.w,0));const h=Math.max(.6,.35*sd);
  const Phi=z=>.5*(1+Math.tanh(.7978845608*(z+.044715*z*z*z)));
  let over=samp.reduce((a,s)=>a+s.w*(1-Phi((x.L-s.v)/h)),0)/samp.reduce((a,s)=>a+s.w,0);
  const sim=simProb(x);const raw10=log.slice(-10).map(x.st[3]);const hit10=raw10.filter(v=>x.dir==='over'?v>x.L:v<x.L).length;
  let win=x.dir==='over'?over:1-over;const logWin=win;if(sim!=null)win=(win+sim)/2;return {win,logWin,sim,mean,mins,opp,mf,hit10,n10:raw10.length,season:log.map(x.st[3]).reduce((a,b)=>a+b,0)/log.length}}
function verdict(win,odds){if(odds==null)return {be:null,edge:null,k:'none'};const be=implied(odds),edge=win-be;return {be,edge,k:edge>=.03?'good':edge<=-.03?'bad':'mid'}}
const vText={good:'The numbers agree',mid:'Close call',bad:'The numbers disagree',none:'Add odds to compare'};
const NBATM=()=>{if(S._nbtm)return S._nbtm;const m={};const add=(k,v)=>{k=k.toLowerCase();if(k&&!m[k])m[k]=v};
  Object.values(N().teams).forEach(t=>{add(t.abbr,t.abbr);add(t.short,t.abbr);add(t.name,t.abbr)});
  ['nyk:NY','gsw:GS','sas:SA','nop:NO','uta:UTAH','was:WSH','pho:PHX','brk:BKN','bkn:BKN','okc:OKC','sixers:PHI','blazers:POR','trail blazers:POR','cavs:CLE','mavs:DAL','wolves:MIN','t-wolves:MIN','dubs:GS','knicks:NY','lakers:LAL','clippers:LAC','la lakers:LAL','la clippers:LAC'].forEach(s=>{const [k,v]=s.split(':');add(k,v)});return S._nbtm=m};
function nTeams(txt){const m=NBATM(),low=' '+txt.toLowerCase().replace(/[^a-z0-9@\- ]/g,' ').replace(/@/g,' @ ')+' ';const hits=[];
  Object.keys(m).sort((a,b)=>b.length-a.length).forEach(k=>{const i=low.indexOf(' '+k+' ');if(i>=0&&!hits.some(h=>h.i<=i&&i<h.i+h.k.length+1)){hits.push({i,k,c:m[k]})}});
  hits.sort((a,b)=>a.i-b.i);return [...new Set(hits.map(h=>h.c))]}
function parseNLine(raw){const t=nTeams(raw);if(!t.length)return {raw,err:'Couldn’t find a team in that one.'};const G=N().slate.games.find(g=>t.every(x=>x===g.away||x===g.home))||N().slate.games.find(g=>g.away===t[0]||g.home===t[0]);
  if(!G)return {raw,err:`${t[0]} isn't playing on the ${dayName(N().slate.date)} slate.`};let low=' '+raw.toLowerCase()+' ';
  let odds=null;const om=[...low.matchAll(/(?:^|\s|\()([+-]\d{3,4})(?=\s|\)|$)/g)];if(om.length){odds=+om[om.length-1][1];low=low.replace(om[om.length-1][1],' ')}
  const dm=low.match(/\b(over|under)\b|(?:^|\s)([ou])\s?(?=\d)/),dir=dm?((dm[1]||dm[2]).startsWith('u')?'under':'over'):null;const num=(low.match(/(?:^|\s)([+-]?\d+(?:\.\d+)?)(?=\s|$)/)||[])[1];
  const team=t[0],home=team===G.home;
  if(/\b(ml|moneyline|money line|to win)\b/.test(low)||(!dir&&num==null))return {raw,G,kind:'ml',team,home,odds};
  if(dir&&num!=null)return (/team total|\btt\b/.test(low)||(t.length===1&&+num<160))?{raw,G,kind:'tt',team,home,dir,L:+num,odds:odds??-110,assumed:odds==null}:{raw,G,kind:'total',dir,L:+num,odds:odds??-110,assumed:odds==null};
  return {raw,G,kind:'spread',team,home,L:+num,odds:odds??-110,assumed:odds==null}}
function lineP(x){const sg=S.nbasims?.games.find(z=>z.id===x.G.id);if(sg){const s=sg.sum,hp=(h,f)=>{let w=0,p=0,t=0;for(const k in h){const v=h[k],r=f(+k);t+=v;if(r>0)w+=v;else if(r===0)p+=v}return w/(t-p||1)};
  if(x.kind==='ml')return x.home?s.home.win:s.away.win;if(x.kind==='spread')return hp(s.hist,m=>(x.home?m:-m)+x.L);if(x.kind==='total')return hp(s.thist,t=>x.dir==='over'?t-x.L:x.L-t);return hp((x.home?s.home:s.away).hist,t=>x.dir==='over'?t-x.L:x.L-t)}
  const g=x.G,Phi=z=>.5*(1+Math.tanh(.7978845608*(z+.044715*z*z*z)));const mH=g.line,sdM=12.5,sdT=17.5,sdTT=11;
  if(x.kind==='ml'){const pH=1-Phi((0-mH)/sdM);return x.home?pH:1-pH}
  if(x.kind==='spread'){const m=x.home?mH:-mH;return 1-Phi((-x.L-m)/sdM)}
  if(x.kind==='total'){const p=1-Phi((x.L-g.total)/sdT);return x.dir==='over'?p:1-p}
  const mu=x.home?g.proj[1]:g.proj[0];const p=1-Phi((x.L-mu)/sdTT);return x.dir==='over'?p:1-p}
async function picksView(M,tab){const n=N();try{await loadSims()}catch(e){}tab=['props','lines','dfs','bb'].includes(tab)?tab:'props';
  const sub=[['props','Player props'],['lines','Game lines'],['dfs','DFS lineups'],['bb','Best ball']];
  const ex={props:'',lines:'',dfs:'',bb:''};const P=n.players.filter(p=>p.proj).sort((a,b)=>b.proj.fd-a.proj.fd);
  if(P.length){const a=P[0],b=P[3]||P[1],c=P[6]||P[2];ex.props=[`${a.name} over ${Math.round(a.pts)-.5} points -115`,`${b.name} under ${Math.round(b.reb)+.5} rebounds -110`,`${c.name} ${Math.max(1,Math.round(c.tpm))}+ threes +120`,`${a.name} PRA over ${Math.round(a.pra)+1.5}`].join('\n');
    const g=n.slate.games;ex.lines=g.slice(0,3).map((x,i)=>i===0?`${x.line>0?x.home:x.away} -${Math.max(1,Math.round(Math.abs(x.line))-1)+.5}`:i===1?`${x.away}@${x.home} over ${Math.round(x.total)-2.5}`:`${x.line>0?x.away:x.home} ML +${Math.round(120+Math.abs(x.line)*18)}`).join('\n');
    ex.dfs=P.filter((p,i)=>i%3===0).slice(0,9).map(p=>p.name).join(', ');}
  ex.bb=n.players.filter(p=>p.min>=24).sort((a,b)=>b.fd-a.fd).filter((p,i)=>i%4===1).slice(0,12).map(p=>p.name).join('\n');
  const key='nbapk_'+tab,saved=store.get(key,'');
  const help={props:'Name, over or under, the line and the stat. Odds are optional. Examples: <code>Jokic over 27.5 points -115</code>, <code>Brunson u6.5 assists</code>, <code>SGA PRA over 41.5</code>, <code>Edwards 4+ threes +130</code>.',
    lines:'Spreads, totals, team totals and moneylines for tonight. Examples: <code>OKC -2.5</code>, <code>Lakers +3 -105</code>, <code>LAL@OKC over 226.5</code>, <code>Nuggets ML -400</code>.',
    dfs:'One lineup per line, names separated by commas. FanDuel or DraftKings exports work too: anything that isn\'t a player is skipped.',
    bb:'One player per line. Shows each player\'s games per week for the next six weeks, plus position and team mix.'};
  M.innerHTML=`<div class="nb pk nofold">${head('nba-picks','Check my NBA picks','Bring your props, lines, lineups and best ball rosters for tonight. Each one is checked against this season\'s game logs, minutes, pace and the opponent\'s defense.')}
   <div class="chips nb-sub" role="group">${sub.map(([k,l])=>`<a class="chip" href="#nba-picks-${k}" aria-pressed="${k===tab}">${l}</a>`).join('')}</div>
   <div class="pk-in card"><label class="pk-l" for="nb-in">${sub.find(s=>s[0]===tab)[1]}</label><p class="pk-h">${help[tab]}</p><textarea id="nb-in" rows="6" spellcheck="false">${esc(saved)}</textarea>
   <div class="pk-act"><button class="btn pri" id="nb-go">Check</button><button class="btn ghost" id="nb-ex">Load an example</button><button class="btn ghost" id="nb-clr">Clear</button></div></div><div id="nb-res"></div></div>`;
  const ta=M.querySelector('#nb-in'),res=M.querySelector('#nb-res');
  const run=()=>{store.set(key,ta.value.slice(0,40000));if(!ta.value.trim()){res.innerHTML='';return}res.innerHTML=({props:rProps,lines:rLines,dfs:rDfs,bb:rBb})[tab](ta.value)};
  M.querySelector('#nb-go').onclick=run;M.querySelector('#nb-clr').onclick=()=>{ta.value='';run()};M.querySelector('#nb-ex').onclick=()=>{ta.value=ex[tab];run()};if(saved.trim())run()}
const errCard=x=>`<div class="card pk-bet err"><div class="pk-raw">${esc(x.raw)}</div><p>${esc(x.err)}</p></div>`;
function rProps(txt){const X=txt.split('\n').filter(l=>l.trim()).map(parseNProp);return `<div class="pk-cards">${X.map(x=>{if(x.err)return errCard(x);const d=propDist(x);if(!d)return errCard({raw:x.raw,err:`${x.P.name} hasn't played enough minutes this season to check.`});
  const v=verdict(d.win,x.odds);return `<div class="card pk-bet ${v.k}"><div class="pk-raw">${esc(x.raw)}</div><h3>${esc(x.P.name)} <span class="pk-sub">${esc(posName[x.P.pos]||'')} · ${esc(x.P.team)}${d.opp?` vs ${esc(d.opp)} tonight`:' · not on tonight\'s slate'}</span></h3>
   ${x.P.status?`<p class="pk-read" style="color:var(--warn)">${esc(x.P.status)}. Check his status before betting.</p>`:''}<p class="pk-read">${x.dir==='over'?'Over':'Under'} ${x.L} ${esc(x.st[2])}${x.odds!=null?` at ${amer(x.odds)}`:''}</p>
   <div class="pk-meter"><i style="width:${d.win*100}%"></i>${v.be!=null?`<b style="left:${v.be*100}%"></b>`:''}</div>
   <dl class="pk-dl"><div><dt>Hit rate</dt><dd>${pc(d.win)}</dd></div>${d.sim!=null?`<div><dt>Game sims</dt><dd>${pc(d.sim)}</dd></div><div><dt>Game logs</dt><dd>${pc(d.logWin)}</dd></div>`:''}<div><dt>Last ${d.n10}</dt><dd>${d.hit10} of ${d.n10}</dd></div><div><dt>Break-even</dt><dd>${v.be!=null?pc(v.be):'—'}</dd></div><div><dt>Fair price</dt><dd>${fair(d.win)}</dd></div><div><dt>Projection</dt><dd>${d.mean.toFixed(1)}</dd></div><div><dt>Season avg</dt><dd>${d.season.toFixed(1)}</dd></div></dl>
   <p class="pk-v ${v.k}">${vText[v.k]}${v.edge!=null?` · ${v.edge>=0?'+':''}${(v.edge*100).toFixed(1)} pts vs the price`:''}</p><p class="pk-h" style="margin:6px 0 0">Built on ${d.mins.toFixed(0)} projected minutes${d.mf!==1?`, opponent factor ${d.mf.toFixed(2)}×`:''}.</p></div>`}).join('')}</div>
   <p class="note">Two reads, averaged when both exist: tonight's game sims, and each of his recent games rescaled to tonight's projected minutes, pace and matchup. Research, not betting advice.</p>`}
function rLines(txt){const X=txt.split('\n').filter(l=>l.trim()).map(parseNLine);return `<div class="pk-cards">${X.map(x=>{if(x.err)return errCard(x);const p=lineP(x),v=verdict(p,x.odds),g=x.G;
  const lab=x.kind==='ml'?`${T(x.team).short} moneyline${x.odds!=null?' '+amer(x.odds):''}`:x.kind==='spread'?`${T(x.team).short} ${x.L>0?'+':x.L<0?'−':''}${Math.abs(x.L)} (${amer(x.odds)}${x.assumed?', assumed':''})`:x.kind==='total'?`${g.away} @ ${g.home} ${x.dir} ${x.L} (${amer(x.odds)}${x.assumed?', assumed':''})`:`${T(x.team).short} team total ${x.dir} ${x.L}`;
  return `<div class="card pk-bet ${v.k}"><div class="pk-raw">${esc(x.raw)}</div><h3>${esc(lab)}</h3><p class="pk-read">${g.mkt?`Market: ${esc(g.mkt.spread<=0?g.home:g.away)} −${Math.abs(g.mkt.spread)}, total ${g.mkt.total} · `:''}Stat Jawn: ${esc(g.away)} ${f1(g.proj[0])}, ${esc(g.home)} ${f1(g.proj[1])} · total ${g.total.toFixed(1)}</p>
   <div class="pk-meter"><i style="width:${p*100}%"></i>${v.be!=null?`<b style="left:${v.be*100}%"></b>`:''}</div><dl class="pk-dl"><div><dt>Wins in sims</dt><dd>${pc(p)}</dd></div><div><dt>Break-even</dt><dd>${v.be!=null?pc(v.be):'—'}</dd></div><div><dt>Fair price</dt><dd>${fair(p)}</dd></div></dl>
   <p class="pk-v ${v.k}">${vText[v.k]}${v.edge!=null?` · ${v.edge>=0?'+':''}${(v.edge*100).toFixed(1)} pts vs the price`:''}</p></div>`}).join('')}</div>
   <p class="note">Win chances come from tonight's ${(S.nbasims?.n||20000).toLocaleString()} game sims. The Stat Jawn line behind them comes from both teams' pace and points per 100 possessions this season with 2 points for home court. It doesn't know about injuries or rest, so lean on it less when a star sits. Research, not betting advice.</p>`}
function rDfs(txt){const rows=txt.split('\n').map(l=>l.split(/,|\t|;|\|/).map(s=>s.replace(/\(\d+\)|\d+-\d+:|^\s*(PG|SG|SF|PF|C|G|F|UTIL)\s*$/gi,'').trim()).filter(s=>/[a-z]{2,}\s+[a-z]/i.test(s)));
  const LU=rows.map(r=>{const ps=[],miss=[];r.forEach(s=>{const p=findP(s);if(p&&!p.amb)ps.push(p);else miss.push(s)});return {ps,miss}}).filter(l=>l.ps.length>=5);
  if(!LU.length)return `<div class="card pk-empty">Didn’t catch a lineup in there. Put each one on its own line with at least five player names.</div>`;
  const site=store.get('nbaSite','fd'),exp={};
  const html=LU.map((l,i)=>{const fl=[],teams={};let proj=0,mins=0;l.ps.forEach(p=>{teams[p.team]=(teams[p.team]||0)+1;exp[p.name]=(exp[p.name]||0)+1;if(p.proj){proj+=p.proj[site];mins+=p.proj.min}else fl.push(['bad',p.status?`${p.name}: ${p.status.toLowerCase()}.`:`${p.name} isn't playing on tonight's slate.`])});
    if(l.miss.length)fl.push(['bad',`Not matched: ${l.miss.join(', ')}.`]);Object.entries(teams).filter(([t,c])=>c>=3).forEach(([t,c])=>fl.push(['info',`${c} players from ${T(t).short}.`]));
    l.ps.filter(p=>p.proj&&p.proj.mx>=1.08).forEach(p=>fl.push(['info',`${p.name} has a soft matchup: ${p.proj.opp} give up ${Math.round((p.proj.mx-1)*100)}% more than average to ${posName[p.pos].toLowerCase()}s.`]));
    const lvl=fl.some(f=>f[0]==='bad')?'bad':'ok';return `<details class="pk-lu ${lvl}"${LU.length<=3?' open':''}><summary><span class="pk-st ${lvl}">${lvl==='bad'?'Fix':'Clean'}</span><b>Lineup ${i+1}</b><span class="pk-nums"><span>${proj.toFixed(1)} ${site.toUpperCase()} proj</span><span>${mins.toFixed(0)} min</span></span></summary>
     <div class="pk-body"><ul class="pk-fl">${fl.map(f=>`<li class="${f[0]}">${esc(f[1])}</li>`).join('')||'<li class="good">Everyone is projected to play tonight.</li>'}</ul><div class="tbox pk-t"><table><thead><tr><th class="l">Player</th><th>Min</th><th>Proj</th><th>Season</th></tr></thead><tbody>${l.ps.map(p=>`<tr><td class="l main">${esc(p.name)}${status(p)}<span class="sub">${esc(p.pos)} · ${esc(p.team)}${p.proj?` v ${esc(p.proj.opp)}`:''}</span></td><td class="num">${p.proj?f1(p.proj.min):'—'}</td><td class="num main">${p.proj?f1(p.proj[site]):'—'}</td><td class="num">${f1(p[site])}</td></tr>`).join('')}</tbody></table></div></div></details>`}).join('');
  const E=Object.entries(exp).sort((a,b)=>b[1]-a[1]);
  return `<div class="pk-list">${html}</div>${LU.length>1?`<div class="card pk-exp"><h3>Exposure</h3><div class="tbox"><table><thead><tr><th class="l">Player</th><th>Lineups</th><th>Share</th></tr></thead><tbody>${E.map(([n,c])=>`<tr><td class="l main">${esc(n)}</td><td class="num">${c}</td><td class="num">${Math.round(100*c/LU.length)}%</td></tr>`).join('')}</tbody></table></div></div>`:''}
   <p class="note">Projections use ${site==='fd'?'FanDuel':'DraftKings'} scoring; switch sites on the Tonight page. Salaries and roster slots aren't checked yet.</p>`}
function rBb(txt){const n=N(),R=[],miss=[];txt.split(/\n|,|\t|;/).map(s=>s.replace(/^\s*\d+[.)]\s*/,'').trim()).filter(s=>/[a-z]{2,}/i.test(s)).forEach(s=>{const p=findP(s);if(p&&!p.amb){if(!R.includes(p))R.push(p)}else miss.push(s)});
  if(!R.length)return `<div class="card pk-empty">Didn’t recognize anybody. Use full names, one per line.</div>`;
  const start=new Date(n.slate.date+'T12:00:00');const mon=new Date(start);mon.setDate(mon.getDate()-((mon.getDay()+6)%7));
  const W=[...Array(6)].map((_,i)=>{const a=new Date(mon);a.setDate(a.getDate()+7*i);const b=new Date(a);b.setDate(b.getDate()+6);return [a.toISOString().slice(0,10),b.toISOString().slice(0,10),a.toLocaleDateString('en-US',{month:'short',day:'numeric'})]});
  const gw=(t,w)=>(n.sched[t]||[]).filter(g=>g[0]>=w[0]&&g[0]<=w[1]&&g[0]>=n.slate.date).length;
  const cnt={G:0,F:0,C:0};R.forEach(p=>cnt[p.pos]=(cnt[p.pos]||0)+1);const byT={};R.forEach(p=>(byT[p.team]=byT[p.team]||[]).push(p));
  const tot=W.map(w=>R.reduce((a,p)=>a+gw(p.team,w),0));
  return `<div class="pk-sum"><div><b>${R.length}</b><span>players</span></div>${Object.entries(cnt).map(([k,v])=>`<div><b>${v}</b><span>${posName[k]}s</span></div>`).join('')}<div><b>${R.reduce((a,p)=>a+p.fd,0).toFixed(0)}</b><span>FD pts a game, combined</span></div></div>
   <ul class="pk-fl card">${Object.entries(byT).filter(([t,a])=>a.length>=2).map(([t,a])=>`<li class="info">${esc(T(t).short)}: ${a.map(p=>esc(p.name)).join(', ')}.</li>`).join('')}${R.filter(p=>p.status).map(p=>`<li class="warn">${esc(p.name)}: ${esc(p.status.toLowerCase())}.</li>`).join('')}${miss.length?`<li class="bad">Not matched: ${esc(miss.join(', '))}.</li>`:''}</ul>
   <div class="tbox pk-t"><table><thead><tr><th class="l">Player</th><th>Min</th><th>FD/g</th>${W.map(w=>`<th>Wk of ${esc(w[2])}</th>`).join('')}</tr></thead><tbody>${R.map(p=>`<tr><td class="l main">${esc(p.name)}${status(p)}<span class="sub">${esc(p.pos)} · ${esc(p.team)}</span></td><td class="num">${f1(p.min)}</td><td class="num">${f1(p.fd)}</td>${W.map(w=>{const c=gw(p.team,w);return `<td class="num ${c>=4?'up':c<=2?'dn':''}">${c}</td>`}).join('')}</tr>`).join('')}
    <tr class="nb-tot"><td class="l main">Total games</td><td></td><td></td>${tot.map(v=>`<td class="num main">${v}</td>`).join('')}</tbody></table></div>
   <p class="note">Games per week (Monday to Sunday) from the remaining schedule. Four-game weeks in green, two or fewer in red.</p>`}

/* ---------- home board for the multi-sport homepage ---------- */
function board(){const n=N();if(!n)return '';const G=n.slate.games,P=n.players.filter(p=>p.proj).sort((a,b)=>b.proj.fd-a.proj.fd);const top=P[0];
  const big=G.slice().sort((a,b)=>b.total-a.total)[0],close=G.slice().sort((a,b)=>Math.abs(a.line)-Math.abs(b.line))[0];
  const dv=P.filter(p=>p.proj.mx>=1.08).sort((a,b)=>b.proj.fd-a.proj.fd)[0];
  const row=(href,k,v,sub,nn,ns)=>`<a class="br" href="${href}"><span class="bk">${k}</span><span class="bv">${v}<small>${sub}</small></span><span class="bn">${nn}<small>${ns}</small></span></a>`;
  return G.length?`<div class="board"><div class="bh"><b>NBA tonight</b><span>${esc(dayName(n.slate.date).replace(/^\w+, /,''))} · ${G.length} games</span></div>
   ${big?row('#nba','Top total',`${esc(big.away)} @ ${esc(big.home)}`,`${esc(tip(big.tip))} ET`,big.total.toFixed(1),'projected'):''}
   ${close?row('#nba','Closest game',`${esc(close.away)} @ ${esc(close.home)}`,`Stat Jawn line ${Math.abs(close.line).toFixed(1)}`,Math.abs(close.line).toFixed(1),'points'):''}
   ${top?row('#nba','Top projection',esc(top.name),`${esc(top.team)} vs ${esc(top.proj.opp)} · ${f1(top.proj.min)} min`,f1(top.proj.fd)+' / '+f1(top.proj.dk),'FD / DK pts'):''}
   ${dv?row('#nba-dvp','Softest matchup',esc(dv.name),`${esc(dv.proj.opp)} allow +${Math.round((dv.proj.mx-1)*100)}% to ${posName[dv.pos].toLowerCase()}s`,f1(dv.proj.fd)+' / '+f1(dv.proj.dk),'FD / DK pts'):''}</div>`:''}

async function page(M,h,ctx){bind(ctx);if(window.SJNGame&&h!=='nba-sims')SJNGame.stop();
  if(h==='nba-sims'){try{await loadSims()}catch(e){M.innerHTML='<p>The NBA sims didn’t load. That’s on us. Reload the page, or check back after the next update.</p>';return}if(location.hash.slice(1)!==h)return;simsPage(M)}
  else if(h==='nba')tonight(M);else if(h==='nba-players')players(M);else if(h==='nba-teams')teams(M);else if(h==='nba-dvp')dvp(M);else if(h.startsWith('nba-picks'))picksView(M,h.slice(10));else if(h.startsWith('nba-p-')){const p=N().players.find(x=>String(x.id)===h.slice(6));const u=S.ui.nbaP||(S.ui.nbaP={sort:'fd',dir:0,pos:'',team:'',min:15,q:''});if(p){u.q=p.name;u.pos='';u.team='';u.min=0}players(M);const b=M.querySelector(`tr[data-id="${p?.id}"] .nb-pl`);if(b)b.click()}else tonight(M)}
window.SJNBA={page,board,bind,_t:{parseNProp,propDist,parseNLine,lineP,findP}};
})();
