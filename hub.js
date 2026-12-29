/* Stat Jawn hub: home (stats on everything), Music, Culture, Markets.
   Every non-sports number loads live in the visitor's browser from free public feeds:
   iTunes Store charts, Wikipedia pageviews, TVmaze, Polymarket. No keys, no scheduled runs. */
(function(){
const H={};let C={};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem('sjh_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('sjh_'+k,JSON.stringify(v))}catch(e){}}};
const cache=new Map();
async function J(u,ttl=6e5){
  const c=cache.get(u);if(c&&Date.now()-c.t<ttl)return c.v;
  const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),9000);
  try{const r=await fetch(u,{signal:ctl.signal});if(!r.ok)throw new Error('HTTP '+r.status);const v=await r.json();cache.set(u,{t:Date.now(),v});return v}
  finally{clearTimeout(tm)}
}
const K=n=>n>=1e9?(n/1e9).toFixed(1).replace(/\.0$/,'')+'B':n>=1e6?(n/1e6).toFixed(1).replace(/\.0$/,'')+'M':n>=1e3?Math.round(n/1e3)+'K':String(Math.round(n));
const pc=p=>p==null||isNaN(p)?'–':p<.01&&p>0?'<1%':p>.99&&p<1?'>99%':Math.round(p*100)+'%';
const pts=d=>(d>0?'+':d<0?'−':'')+Math.abs(Math.round(d*100))+(Math.abs(Math.round(d*100))===1?' pt':' pts');
const ago=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':(d=>d+(d===1?' day ago':' days ago'))(Math.round(m/1440))};
const etDate=(k=0)=>new Date(Date.now()+k*864e5).toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const ext=(u,t)=>`<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
const SEC={sports:{n:'Sports',c:'var(--s-sp)',h:'#sports'},music:{n:'Music',c:'var(--s-mu)',h:'#music'},culture:{n:'Culture',c:'var(--s-cu)',h:'#culture'},markets:{n:'Markets',c:'var(--s-mk)',h:'#markets'}};

/* ---------- feeds ---------- */
const IT='https://itunes.apple.com/us/rss/';
const itunes=(kind,n,genre)=>J(`${IT}${kind}/limit=${n}${genre?'/genre='+genre:''}/json`).then(d=>[].concat(d.feed?.entry||[]).map((e,i)=>({
  rank:i+1,name:e['im:name']?.label||'',artist:e['im:artist']?.label||'',img:[].concat(e['im:image']||[]).slice(-1)[0]?.label||'',
  genre:e.category?.attributes?.label||'',date:e['im:releaseDate']?.label||'',url:[].concat(e.link||[])[0]?.attributes?.href||e.id?.label||'',
  id:e.id?.attributes?.['im:id']||(e['im:name']?.label+'|'+e['im:artist']?.label)})));
const WIKI_SKIP=/^(Main_Page|Special:|Wikipedia:|File:|Portal:|Help:|Template:|Category:|Talk:|User:|Draft:|MediaWiki:|Module:)/;
const WIKI_BOT=/^(XXX|Xxx|XHamster|Pornhub|Xvideos|XVideos|OnlyFans|Cleopatra|Bible)/;
async function wiki(){
  const day=async k=>{const d=new Date(Date.now()-k*864e5),y=d.getUTCFullYear(),m=String(d.getUTCMonth()+1).padStart(2,'0'),dd=String(d.getUTCDate()).padStart(2,'0');
    const j=await J(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${y}/${m}/${dd}`,36e5);return {d,a:j.items[0].articles}};
  let r;try{r=await day(1)}catch(e){r=await day(2)}
  r.a=r.a.filter(x=>!WIKI_SKIP.test(x.article)&&/^[\p{L}\p{N}]/u.test(x.article)&&!WIKI_BOT.test(x.article))
    .map(x=>({t:decodeURIComponent(x.article).replace(/_/g,' '),slug:x.article,v:x.views}));
  return r;
}
async function tvTonight(){
  const a=await J('https://api.tvmaze.com/schedule?country=US&date='+etDate(),36e5);const seen=new Set();
  return a.filter(e=>e.airtime>='20:00'&&e.airtime<'23:00'&&e.show?.network&&!/News|Talk Show|Sports/.test(e.show.type||'')).filter(e=>!seen.has(e.show.id)&&seen.add(e.show.id))
    .map(e=>({t:e.airtime,show:e.show.name,net:e.show.network.name,s:e.season,ep:e.number,name:e.name,prem:e.number===1,url:e.show.url}));
}
const PM='https://gamma-api.polymarket.com/events?active=true&closed=false&archived=false&order=volume24hr&ascending=false&limit=';
const TAGS=[['politics','Politics'],['economy','Economy'],['pop-culture','Pop culture'],['tech','Tech'],['world','World']];
const P=s=>{try{return JSON.parse(s||'[]').map(Number)}catch(e){return []}};
function evt(e){
  const ms=(e.markets||[]).filter(m=>m.active&&!m.closed&&!m.archived);let rows=[];
  if(ms.length>1)rows=ms.map(m=>({mid:m.id,i:0,label:m.groupItemTitle||m.question,p:P(m.outcomePrices)[0],d:m.oneDayPriceChange,w:m.oneWeekPriceChange,q:m.question})).filter(r=>r.p>=.005).sort((a,b)=>b.p-a.p);
  else if(ms[0]){const m=ms[0],o=(()=>{try{return JSON.parse(m.outcomes||'[]')}catch(x){return []}})(),pr=P(m.outcomePrices);
    rows=o.map((x,i)=>({mid:m.id,i,label:x,p:pr[i],d:m.oneDayPriceChange==null?null:i?-m.oneDayPriceChange:m.oneDayPriceChange,w:m.oneWeekPriceChange==null?null:i?-m.oneWeekPriceChange:m.oneWeekPriceChange,q:m.question}))}
  return {id:e.id,title:e.title,slug:e.slug,end:e.endDate,vol:e.volume24hr||0,img:e.image||'',rows,multi:ms.length>1};
}
const pmTag=tag=>J(PM+'14&tag_slug='+tag,12e4).then(a=>a.map(evt).filter(e=>e.rows.length));
async function pmAll(){
  const r=await Promise.allSettled(TAGS.map(([t])=>pmTag(t)));const seen=new Set(),out=[];
  r.forEach((x,k)=>x.status==='fulfilled'&&x.value.forEach(e=>{if(!seen.has(e.id)){seen.add(e.id);e.tag=TAGS[k][1];out.push(e)}}));
  if(!out.length)throw new Error('no markets');return out;
}
function movers(evs){
  const all=[];evs.forEach(e=>e.vol>=2e4&&e.rows.forEach(r=>{if(r.p>.02&&r.p<.98&&(!e.multi?r.i===0:true))all.push({e,r})}));
  const day=all.filter(x=>x.r.d!=null&&Math.abs(x.r.d)>=.005);
  if(day.length)return {span:'24 hours',list:day.sort((a,b)=>Math.abs(b.r.d)-Math.abs(a.r.d)).slice(0,8).map(x=>({...x,ch:x.r.d}))};
  return {span:'7 days',list:all.filter(x=>x.r.w!=null).sort((a,b)=>Math.abs(b.r.w)-Math.abs(a.r.w)).slice(0,8).map(x=>({...x,ch:x.r.w}))};
}
const pmURL=e=>'https://polymarket.com/event/'+encodeURIComponent(e.slug);
const wkURL=s=>'https://en.wikipedia.org/wiki/'+encodeURIComponent(s);

/* ---------- shared bits ---------- */
const offline=sec=>C.WEB?`<p class="hb-none">Couldn't load these numbers right now. They'll show again on your next refresh.</p>`
  :`<p class="hb-none">These numbers load live on <a href="https://statjawn.com/${SEC[sec]?.h||''}" target="_blank" rel="noopener">statjawn.com</a>. The preview here can't reach outside sources.</p>`;
const head=(k,title,lede)=>`<div class="hb-ph" style="--sc:${SEC[k].c}"><div class="crumb"><a href="#home">Stat Jawn</a> / ${SEC[k].n}</div><h1>${title}</h1><p class="lede" data-cl="1">${lede}</p></div>`;
const skel=n=>Array.from({length:n},()=>'<div class="hb-sk"></div>').join('');

/* ---------- home ---------- */
async function home(M){
  const w=C.S.week||{},main=(w.games||[]).filter(g=>g.main&&!g.played).sort((a,b)=>b.total-a.total),sw=C.S.meta?.current?.slate_week;
  M.innerHTML=`<div class="hb nofold">
  <section class="hm-hero">
    <div class="hm-l"><h1 class="hb-h1">Stats on everything.</h1>
      <p class="hb-sub">Sports, music, culture and the odds on what happens next. Whatever the jawn is, we count it.</p>
      <nav class="hb-jump" aria-label="Start here"><a class="hm-cta" href="#picks">Check my picks</a>${Object.entries(SEC).map(([k,s])=>`<a href="${s.h}" style="--sc:${s.c}">${s.n}</a>`).join('')}</nav>
      <article class="hm-sotd" id="hbSotd" aria-live="polite"><p class="hb-k">Stat of the day</p>${skel(2)}</article></div>
    <div class="hm-wall" id="hmWall"><div class="hm-ph0"></div><div class="hm-ph0"></div><div class="hm-ph0"></div></div>
  </section>
  <div class="hb-grid">${['sports','music','culture','markets'].map(k=>tile(k,SEC[k].n,'','hb_'+k)).join('')}</div>
  <section class="hm-def"><p><b>jawn</b> <span>/jawn/ noun</span></p><p>Any person, place or thing. Whatever you’re talking about, it’s a jawn. We’ve got the stat on it.</p></section></div>`;
  M.querySelectorAll('.hb-tb').forEach(e=>{e.classList.add('pics');e.innerHTML='<div class="hm-sk"></div>'.repeat(4)});
  const box=k=>$('#hb_'+k),cands=[],nn=C.S&&window.SJPic,t12=t=>{const[h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')};
  await SJPic.load();if(!box('sports'))return;
  const card=(href,pic,big,name,sub,extra='')=>`<div class="pc">${pic}<div class="pc-t"><a class="pc-a" href="${href}"><b class="pc-b">${big}</b><b class="pc-n">${name}</b></a>${sub?`<span>${sub}</span>`:''}${extra}</div></div>`;
  const TN={nfl:{ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAR:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SEA:'Seahawks',SF:'49ers',TB:'Buccaneers',TEN:'Titans',WAS:'Commanders'},nba:{ATL:'Hawks',BOS:'Celtics',BKN:'Nets',CHA:'Hornets',CHI:'Bulls',CLE:'Cavaliers',DAL:'Mavericks',DEN:'Nuggets',DET:'Pistons',GS:'Warriors',HOU:'Rockets',IND:'Pacers',LAC:'Clippers',LAL:'Lakers',MEM:'Grizzlies',MIA:'Heat',MIL:'Bucks',MIN:'Timberwolves',NO:'Pelicans',NY:'Knicks',OKC:'Thunder',ORL:'Magic',PHI:'76ers',PHX:'Suns',POR:'Trail Blazers',SA:'Spurs',SAC:'Kings',TOR:'Raptors',UTAH:'Jazz',WSH:'Wizards'}},tn=(sp,t)=>esc(TN[sp][t]||t);
  /* team against team, laid out like a scoreboard. Never a player's number here: it read as one player against another */
  const row=(sp,t,n)=>{const c=SJPic.cols(sp,t);return `<span style="background:${c.bg};color:${c.ink};border-color:${c.trim}"><b>${esc(t)}</b><em>${Math.round(n)}</em></span>`};
  const game=(sp,href,a,h,na,nh,what,when)=>`<div class="pc"><div class="pc-p sb" role="img" aria-label="${tn(sp,a)} ${Math.round(na)}, ${tn(sp,h)} ${Math.round(nh)}">${row(sp,a,na)}${row(sp,h,nh)}</div><div class="pc-t"><a class="pc-a" href="${href}"><b class="pc-n tm">${tn(sp,a)} at ${tn(sp,h)}</b></a><span>${what}</span><br><span>${when}</span></div></div>`;

  /* sports: scoreboards */
  const g0=main[0],nfl=g0?game('nfl','#week',g0.away,g0.home,g0.away_imp,g0.home_imp,'Score the odds expect',`NFL Week ${sw}, ${esc(String(g0.day||'').slice(0,3))} ${t12(g0.time)}`):'';
  const more=(n,L)=>`<div class="pc"><div class="pc-p lg">${L.map(x=>`<span><b>${esc(x[0])}</b>${x[1]?`<em>${x[1]}</em>`:''}</span>`).join('')}</div><div class="pc-t"><a class="pc-a" href="#sports"><b class="pc-n tm">Every other league</b></a><span>${n?n+' games today':'Scores, standings and leaders'}</span></div></div>`;
  const sp=()=>{const el=box('sports');if(!el)return;const N=C.S.nba?.slate?.games||[];
    const nb=[...N].sort((a,b)=>b.total-a.total).slice(0,nfl?2:3).map(g=>game('nba','#nba',g.away,g.home,g.proj[0],g.proj[1],'Our projected score',`NBA tonight, ${t12(g.tip.slice(11,16))}`));
    el.innerHTML=nfl+nb.join('')+`<div id="hmMore" style="display:contents">${more(0,[['NHL'],['MLB'],['Soccer'],['Golf']])}</div>`;
    if(C.WEB&&window.SJLeagues)SJLeagues.games().then(a=>{const m=$('#hmMore'),g=a.filter(x=>x.n);if(m&&g.length)m.innerHTML=more(g.reduce((t,x)=>t+x.n,0),g.sort((x,y)=>y.n-x.n).slice(0,4).map(x=>[x.name,x.n]))}).catch(()=>0)};
  if(g0)cands.push({k:'sports',big:String(g0.total),unit:'points',txt:`${esc(g0.away)} at ${esc(g0.home)} has the highest total on the NFL Week ${sw} board.`,src:'Week '+sw+' lines',href:'#week',go:'Open the NFL board',w:1});
  const nbaP=(C.loadNBA?C.loadNBA():Promise.reject()).catch(()=>0).then(sp);

  /* faces: tonight's top NBA projections and NFL players a normal game away from a bonus. Free photos first, jerseys if there are none */
  nbaP.then(async()=>{const on=new Set((C.S.nba?.slate?.games||[]).flatMap(g=>[g.away,g.home]));const L=(C.S.nba?.players||[]).filter(p=>on.has(p.team)&&p.proj&&!/^(out|doubtful|questionable)/i.test(p.inj||'')).sort((a,b)=>b.proj.fd-a.proj.fd).slice(0,5).map(p=>({sp:'nba',id:p.id,e:p.id,n:p.name,t:p.team,href:'#nba-p-'+p.id,big:p.proj.fd.toFixed(1),u:'projected FanDuel points',s:'NBA tonight vs '+p.proj.opp}));
    let B=[];try{const m=await J('mood.json'),out=new Set([...(w.out_names||[]),...(w.ir_names||[])]),U={rec:['catch','catches'],ry:['rushing yard','rushing yards'],recy:['receiving yard','receiving yards'],scr:['yard','yards'],rectd:['touchdown','touchdowns'],rtd:['touchdown','touchdowns'],py:['passing yard','passing yards']};
      const seen=new Set();B=((m.bonus||{}).rows||[]).filter(x=>U[x.k]&&x.r[1]&&x.r[0]/x.r[1]>=.6&&!out.has(x.n)&&!seen.has(x.n)&&seen.add(x.n)&&m.games.some(g=>(g.a===x.t||g.h===x.t)&&Date.parse(g.date+'T'+g.time+':00-05:00')>Date.now())).sort((a,b)=>b.m*(b.k==='rec'?12:1)-a.m*(a.k==='rec'?12:1)).slice(0,4).map(x=>({sp:'nfl',e:SJPic.nid(x.n,x.t),n:x.n,t:x.t,href:'#bonuses',big:x.a,u:'bonus on the line',s:`Needs ${x.d} ${U[x.k][x.d===1?0:1]}`}))}catch(e){}
    const Q=[L[0],B[0],L[1],B[1],L[2],B[2],L[3]].filter(Boolean);if(!Q.length)return;
    const jer=x=>x.sp==='nba'?SJPic.byId('nba',x.id,x.t,150):SJPic.byName(x.n,x.t,150);
    const put=A=>{const el=$('#hmWall');if(el)el.innerHTML=A.slice(0,3).map((x,i)=>`<figure class="face${i?'':' lead'}"><div class="fp">${x.v?`<img src="${esc(x.v.u)}" alt="${esc(x.n)}">`:jer(x)}</div><figcaption><a href="${x.href}"><b>${esc(x.n)}</b></a><span class="fb">${esc(x.big)}</span><span>${esc(x.u)}. ${esc(x.s)}</span>${x.v?`<small>${SJPic.cap(x.v)}</small>`:''}</figcaption></figure>`).join('')};
    put(Q);const wait=x=>new Promise(r=>{setTimeout(()=>r(null),6000);SJPic.find(x.sp,x.e).then(r,()=>r(null))});
    const V=await Promise.all(Q.map(async x=>{x.v=x.e?await wait(x):null;if(x.v)await new Promise(r=>{const i=new Image();i.onload=()=>r(x.wide=i.width>i.height*1.25);i.onerror=()=>{x.v=null;r()};i.src=x.v.u});return x}));
    const has=V.filter(x=>x.v);if(has.length)put([...has.filter(x=>!x.wide),...has.filter(x=>x.wide),...V.filter(x=>!x.v)])}).catch(()=>0);

  /* music: covers, next to Apple's badge */
  const mu=itunes('topsongs',100).then(s=>{const el=box('music');if(!el)return;
    el.innerHTML=s.slice(0,4).map(x=>card(esc(x.url||'#music'),`<div class="pc-p"><img src="${esc(x.img.replace(/\/\d+x\d+bb/,'/400x400bb'))}" alt="Cover of ${esc(x.name)}" loading="lazy"></div>`,'#'+x.rank,esc(x.name),esc(x.artist))).join('')+'<a class="apb hm-ap" href="https://music.apple.com/us/new/top-charts" target="_blank" rel="noopener"><img src="https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us" alt="Listen on Apple Music"></a>';
    el.querySelectorAll('.pc-a').forEach(a=>{a.target='_blank';a.rel='noopener'});
    cands.push({k:'music',big:'#1',unit:'',txt:`<b>${esc(s[0].name)}</b> by ${esc(s[0].artist)} is the top-selling song on iTunes in the US.`,src:'iTunes top songs',href:'#music',go:'See the full chart',w:1});
    const old=s.slice(0,40).filter(x=>x.date).map(x=>({x,y:+x.date.slice(0,4)})).sort((a,b)=>a.y-b.y)[0],yr=+etDate().slice(0,4);
    if(old&&yr-old.y>=20)cands.push({k:'music',big:String(yr-old.y),unit:'years old',txt:`<b>${esc(old.x.name)}</b> came out in ${old.y} and is #${old.x.rank} on iTunes today.`,src:'iTunes top songs',href:'#music',go:'See the full chart',w:2});
  }).catch(()=>{const el=box('music');if(el){el.classList.remove('pics');el.innerHTML=offline('music')}});

  /* culture: most-read articles that have a free picture */
  const cu=wiki().then(async r=>{const day=r.d.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),ok=r.a.filter(x=>!/^(Killing|Death|Murder|Deaths|Shooting|Assassination|List of|\d{4} .*(attack|shooting|crash))/i.test(x.t)).slice(0,16);let pic={};try{pic=await SJPic.wiki(ok.map(x=>decodeURIComponent(x.slug)))}catch(e){}
    const el=box('culture');if(!el)return;const P=x=>pic[decodeURIComponent(x.slug)],A=[...ok.filter(P),...ok.filter(x=>!P(x))].slice(0,4).sort((a,b)=>b.v-a.v);
    el.innerHTML=A.map(x=>{const v=P(x);return card(wkURL(x.slug),v?`<div class="pc-p"><img src="${esc(v.u)}" alt="${esc(x.t)}" loading="lazy"></div>`:`<div class="pc-p ltr" aria-hidden="true">${esc(x.t[0])}</div>`,`${K(x.v)}<small>reads ${esc(day)}</small>`,esc(x.t),'',v?`<small class="pc-c">${SJPic.cap(v)}</small>`:'')}).join('');
    el.querySelectorAll('.pc-a').forEach(a=>{a.target='_blank';a.rel='noopener'});
    const top=ok[0];if(top)cands.push({k:'culture',big:K(top.v),unit:'reads',txt:`<b>${esc(top.t)}</b> was one of the most-read Wikipedia pages on ${day}.`,src:'Wikipedia pageviews',href:'#culture',go:'See what people are reading',w:1});
  }).catch(()=>{const el=box('culture');if(el){el.classList.remove('pics');el.innerHTML=offline('culture')}});

  /* markets: before and after bars */
  const bar=(a,b)=>`<div class="mvb" role="img" aria-label="${pc(a)} before, ${pc(b)} now"><i style="height:${Math.max(3,a*100)}%"><em>${pc(a)}</em></i><i class="now" style="height:${Math.max(3,b*100)}%"><em>${pc(b)}</em></i></div>`,was=t=>Math.min(1,Math.max(0,t.r.p-t.ch));
  const mk=pmAll().then(evs=>{const el=box('markets');if(!el)return;const mv=movers(evs),seen=new Set(),L=mv.list.filter(x=>!seen.has(x.e.id)&&seen.add(x.e.id)).slice(0,4);
    el.innerHTML=L.map(x=>card(pmURL(x.e),`<div class="pc-p mk">${bar(was(x),x.r.p)}</div>`,`<span class="${x.ch>0?'up':'dn'}">${pts(x.ch)}</span><small>in ${mv.span}</small>`,esc(x.e.title),x.e.multi?esc(x.r.label):'')).join('');
    el.querySelectorAll('.pc-a').forEach(a=>{a.target='_blank';a.rel='noopener'});
    const t=mv.list[0];if(t)cands.push({k:'markets',big:pts(t.ch).replace(/ pts?$/,''),unit:'points in '+mv.span,txt:`<b>${esc(t.e.multi?t.e.title+': '+t.r.label:t.e.title)}</b> went from ${pc(was(t))} to ${pc(t.r.p)}.`,src:'Polymarket',href:'#markets',go:'See every move',w:Math.abs(t.ch)>=.1?5:1.5});
  }).catch(()=>{const el=box('markets');if(el){el.classList.remove('pics');el.innerHTML=offline('markets')}});
  await Promise.allSettled([mu,cu,mk]);
  const so=$('#hbSotd');if(!so)return;if(!cands.length){so.remove();return}
  const day=Math.floor((Date.now()-5*36e5)/864e5),strong=cands.filter(c=>c.w>=5),pool=strong.length?strong:cands,pick=pool[day%pool.length];
  so.style.setProperty('--sc',SEC[pick.k].c);
  so.innerHTML=`<p class="hb-k">Stat of the day <span>${SEC[pick.k].n}</span></p><p class="hm-big">${pick.big}${pick.unit?`<small>${esc(pick.unit)}</small>`:''}</p><p class="hb-txt">${pick.txt}</p><p class="hb-src">${esc(pick.src)} · <a href="${pick.href}">${pick.go}</a></p>`;
}
function tile(k,n,sub,id){const s=SEC[k];return `<section class="hb-tile" style="--sc:${s.c}"><a class="hb-th" href="${s.h}"><h2>${n}</h2><span>${sub}</span></a><div class="hb-tb" id="${id}">${skel(3)}</div><a class="hb-more" href="${s.h}">Open ${n}</a></section>`}
function row(href,k,v,n,ns,soft,img,dir){return `<a class="hb-r${soft?' soft':''}" href="${href}">${img?`<img src="${esc(img)}" alt="" loading="lazy" width="36" height="36">`:`<span class="hb-rk${dir?' '+dir:''}">${k}</span>`}<span class="hb-rv">${img?`<b class="hb-rn">${k}</b> `:''}${v}</span>${n!==''&&n!=null?`<span class="hb-rn2">${n}<small>${ns}</small></span>`:''}</a>`}

/* ---------- music ---------- */
const MTABS=[['all','All genres','topsongs',100,0],['hiphop','Hip-hop/Rap','topsongs',100,18],['rnb','R&B/Soul','topsongs',100,15],['pop','Pop','topsongs',100,14],['country','Country','topsongs',100,6],['albums','Albums','topalbums',100,0]];
async function music(M){
  const tab=MTABS.find(t=>t[0]===LS.get('mtab','all'))||MTABS[0];
  M.innerHTML=`<div class="hb nofold" style="--sc:${SEC.music.c}">${head('music','Music','The top-selling songs and albums in America on the iTunes Store, loaded live. Moves are counted from your last visit.')}
    <div class="hb-tabs" role="tablist">${MTABS.map(t=>`<button role="tab" aria-selected="${t===tab}" data-mt="${t[0]}">${esc(t[1])}</button>`).join('')}</div>
    <div class="hb-facts" id="muFacts">${skel(3)}</div><a class="apb" href="https://music.apple.com/us/new/top-charts" target="_blank" rel="noopener"><img src="https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us" alt="Listen on Apple Music"></a><div id="muList">${skel(8)}</div>
    <p class="hb-note">Source: iTunes Store charts (US), which rank by purchases. Streaming charts like Spotify and Billboard need paid access, so they aren't here yet.</p></div>`;
  M.querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{LS.set('mtab',b.dataset.mt);music(M)});
  let s;try{s=await itunes(tab[2],tab[3],tab[4])}catch(e){$('#muFacts').innerHTML='';$('#muList').innerHTML=offline('music');return}
  if(!$('#muList'))return;
  const key='msnap_'+tab[0],snap=LS.get(key,null),now=Date.now();
  const prev=snap&&now-snap.t>=36e5?snap:null;
  if(!snap||now-snap.t>12*36e5)LS.set(key,{t:now,r:Object.fromEntries(s.map(x=>[x.id,x.rank])),prev:snap?.r?{t:snap.t,r:snap.r}:null});
  const base=prev||(snap?.prev||null);
  const mv=x=>{if(!base)return '<span class="hb-mv"></span>';const r=base.r[x.id];if(r==null)return '<span class="hb-mv new">New</span>';const d=r-x.rank;return d>0?`<span class="hb-mv up">▲${d}</span>`:d<0?`<span class="hb-mv dn">▼${-d}</span>`:'<span class="hb-mv">–</span>'};
  const prim=a=>a.split(/,| & | feat\.? | x /i)[0].trim();
  const cnt={};s.forEach(x=>{const a=prim(x.artist);cnt[a]=(cnt[a]||0)+1});const topA=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];
  const yrs=s.filter(x=>x.date).map(x=>({x,y:+x.date.slice(0,4)})).sort((a,b)=>a.y-b.y);
  const fresh=s.filter(x=>x.date&&now-Date.parse(x.date)<30*864e5).length;
  const unit=tab[2]==='topalbums'?'albums':'songs';
  $('#muFacts').innerHTML=[
    topA&&topA[1]>1?fact(topA[1],`${unit} on the chart by ${esc(topA[0])}, the most of anyone`):'',
    yrs[0]?fact(yrs[0].y,`oldest release on the chart: ${esc(yrs[0].x.name)}, at #${yrs[0].x.rank}`):'',
    fact(fresh,`of these ${s.length} ${unit} came out in the last 30 days`)].join('');
  $('#muList').innerHTML=`<ol class="hb-chart">${s.map(x=>`<li><span class="hb-cr">${x.rank}</span>${mv(x)}<img src="${esc(x.img)}" alt="" loading="lazy" width="48" height="48"><span class="hb-ct"><b>${ext(x.url,esc(x.name))}</b><span>${esc(x.artist)}</span></span><span class="hb-cg">${esc(x.genre)}</span><span class="hb-cy">${esc(x.date.slice(0,4))}</span></li>`).join('')}</ol>
    ${base?`<p class="hb-note">Moves compared with the chart ${esc(ago(base.t))}.</p>`:`<p class="hb-note">Come back later and each ${unit==='songs'?'song':'album'} will show how far it moved since this visit.</p>`}`;
}
const fact=(b,t)=>`<div class="hb-fact"><b>${b}</b><span>${t}</span></div>`;

/* ---------- culture ---------- */
async function culture(M){
  M.innerHTML=`<div class="hb nofold" style="--sc:${SEC.culture.c}">${head('culture','Culture','What America is reading, buying and watching, loaded live from Wikipedia, the iTunes Store and TV listings.')}
    <div class="hb-mods">
      <section class="hb-mod wide"><div class="hb-mh"><h2>Most-read on Wikipedia</h2><span id="cuWd">yesterday</span></div><div id="cuWiki">${skel(6)}</div></section>
      <section class="hb-mod"><div class="hb-mh"><h2>Top movies</h2><span>iTunes Store, US</span></div><div id="cuMov">${skel(5)}</div></section>
      <section class="hb-mod"><div class="hb-mh"><h2>Top TV seasons</h2><span>iTunes Store, US</span></div><div id="cuTv">${skel(5)}</div></section>
      <section class="hb-mod wide"><div class="hb-mh"><h2>Prime time tonight</h2><span id="cuPt">8 to 11 PM</span></div><div id="cuNow">${skel(4)}</div></section>
    </div><p class="hb-note">Box office grosses and streaming top-10s need paid data, so they aren't here yet. Wikipedia counts every page view, including from people who left in a few seconds.</p></div>`;
  wiki().then(r=>{const el=$('#cuWiki');if(!el)return;const a=r.a.slice(0,15),mx=a[0]?.v||1;
    $('#cuWd').textContent=r.d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'});
    el.innerHTML=`<ol class="hb-bars">${a.map((x,i)=>`<li><span class="hb-cr">${i+1}</span><span class="hb-bt">${ext(wkURL(x.slug),esc(x.t))}<i style="width:${(100*x.v/mx).toFixed(1)}%"></i></span><b>${x.v.toLocaleString()}</b></li>`).join('')}</ol>`}).catch(()=>{const el=$('#cuWiki');if(el)el.innerHTML=offline('culture')});
  const it=(id,kind)=>itunes(kind,10).then(s=>{const el=$(id);if(el)el.innerHTML=`<ol class="hb-chart sm">${s.map(x=>`<li><span class="hb-cr">${x.rank}</span><span class="hb-ct"><b>${ext(x.url,esc(x.name))}</b><span>${esc(x.genre)}${x.date?' · '+esc(x.date.slice(0,4)):''}</span></span></li>`).join('')}</ol>`}).catch(()=>{const el=$(id);if(el)el.innerHTML=offline('culture')});
  it('#cuMov','topmovies');it('#cuTv','toptvseasons');
  tvTonight().then(a=>{const el=$('#cuNow');if(!el)return;const pr=a.filter(x=>x.prem).length;
    $('#cuPt').textContent=`${a.length} shows · ${pr} premiere${pr===1?'':'s'}`;
    const h=t=>{let [hh,mm]=t.split(':').map(Number);return ((hh+11)%12+1)+':'+String(mm).padStart(2,'0')};
    el.innerHTML=a.length?`<div class="hb-tv">${a.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener"><span class="hb-tt">${h(x.t)}</span><b>${esc(x.show)}</b><span>${esc(x.net)} · S${x.s} E${x.ep}${x.prem?' <em>Premiere</em>':''}</span></a>`).join('')}</div>`:'<p class="hb-none">No prime-time network shows listed for tonight.</p>'}).catch(()=>{const el=$('#cuNow');if(el)el.innerHTML=offline('culture')});
}

/* ---------- markets ---------- */
const MT=[['movers','Top movers'],...TAGS];
const calls=()=>LS.get('calls',[]);
let mkTimer=0;
async function markets(M,quiet){
  const tab=MT.find(t=>t[0]===LS.get('mkt','movers'))||MT[0];
  if(!quiet)M.innerHTML=`<div class="hb nofold" style="--sc:${SEC.markets.c}">${head('markets','Markets','The odds on politics, the economy, pop culture, tech and world events, from real-money prediction markets. Make your own calls and Stat Jawn checks them every time you come back.')}
    <section class="hb-calls" id="mkCalls"></section>
    <div class="hb-tabs" role="tablist">${MT.map(t=>`<button role="tab" aria-selected="${t===tab}" data-mk="${t[0]}">${esc(t[1])}</button>`).join('')}</div>
    <div id="mkList">${skel(6)}</div>
    <p class="hb-note">Odds are Polymarket prices: what traders pay for a share that pays $1 if it happens, so 30¢ reads as a 30% chance. Stat Jawn doesn't take bets or place trades, and this is research, not advice. Your calls are saved in this browser only.</p></div>`;
  M.querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>{LS.set('mkt',b.dataset.mk);markets(M)});
  renderCalls();
  let evs;try{evs=tab[0]==='movers'?await pmAll():await pmTag(tab[0])}catch(e){const el=$('#mkList');if(el)el.innerHTML=offline('markets');return}
  const el=$('#mkList');if(!el)return;
  if(tab[0]==='movers'){const mv=movers(evs);
    el.innerHTML=`<p class="hb-k">Biggest odds moves, last ${mv.span}</p><div class="hb-mvs">${mv.list.map(x=>`<div class="hb-mvr"><span class="hb-rk ${x.ch>0?'up':'dn'}">${pts(x.ch)}</span><span class="hb-rv"><b>${ext(pmURL(x.e),esc(x.e.multi?x.r.label:x.e.title))}</b><span class="sub">${x.e.multi?esc(x.e.title)+' · ':''}${esc(x.e.tag||'')}</span></span><span class="hb-odd">${pc(Math.min(1,Math.max(0,x.r.p-x.ch)))} → <b>${pc(x.r.p)}</b></span>${callBtn(x.e,x.r)}</div>`).join('')||'<p class="hb-none">No big moves right now.</p>'}</div>
      <p class="hb-k" style="margin-top:26px">Most traded today</p><div class="hb-evs">${evs.sort((a,b)=>b.vol-a.vol).slice(0,8).map(card).join('')}</div>`}
  else el.innerHTML=`<div class="hb-evs">${evs.map(card).join('')}</div>`;
  el.querySelectorAll('[data-call]').forEach(b=>b.onclick=()=>toggleCall(JSON.parse(b.dataset.call),M));
  clearTimeout(mkTimer);mkTimer=setTimeout(()=>{if(location.hash==='#markets'&&!document.hidden)markets(M,true)},12e4);
}
function card(e){const rows=e.rows.slice(0,e.multi?4:2);
  return `<article class="hb-ev"><header><div><h3>${ext(pmURL(e),esc(e.title))}</h3><span>${K(e.vol)} traded today${e.end?' · ends '+esc(new Date(e.end).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})):''}</span></div></header>
    ${rows.map(r=>`<div class="hb-or"><span class="hb-ol">${esc(r.label)}</span><span class="hb-ob"><i style="width:${Math.max(1,r.p*100).toFixed(1)}%"></i></span><b>${pc(r.p)}</b>${r.d!=null&&Math.abs(r.d)>=.01?`<span class="hb-mv ${r.d>0?'up':'dn'}">${r.d>0?'▲':'▼'}${Math.abs(Math.round(r.d*100))}</span>`:'<span class="hb-mv"></span>'}${callBtn(e,r)}</div>`).join('')}
    ${e.rows.length>rows.length?`<p class="hb-sub2">${ext(pmURL(e),`${e.rows.length-rows.length} more outcomes`)}</p>`:''}</article>`}
function callBtn(e,r){const on=calls().some(c=>c.mid===r.mid&&c.i===r.i);
  const d={mid:r.mid,i:r.i,label:e.multi?(e.title+': '+r.label):(r.label+': '+e.title),title:e.title,slug:e.slug,p0:r.p};
  return `<button class="hb-cb${on?' on':''}" data-call='${esc(JSON.stringify(d))}' aria-pressed="${on}">${on?'Called':'Call it'}</button>`}
function toggleCall(d,M){let c=calls();const k=c.findIndex(x=>x.mid===d.mid&&x.i===d.i);
  if(k>=0)c.splice(k,1);else c.unshift({...d,t:Date.now()});LS.set('calls',c.slice(0,60));
  M.querySelectorAll('[data-call]').forEach(b=>{const x=JSON.parse(b.dataset.call),on=calls().some(y=>y.mid===x.mid&&y.i===x.i);b.classList.toggle('on',on);b.textContent=on?'Called':'Call it';b.setAttribute('aria-pressed',on)});
  renderCalls()}
async function renderCalls(){
  const el=$('#mkCalls');if(!el)return;const c=calls();
  if(!c.length){el.innerHTML=`<div class="hb-ce"><b>Make a call.</b> Tap <i>Call it</i> next to any outcome to log it at today's odds. Each visit, Stat Jawn shows how the odds moved since your call, and grades it when the market settles.</div>`;return}
  el.innerHTML=`<div class="hb-mh"><h2>Your calls</h2><span>checking…</span></div>`;
  let now={};
  try{const ids=[...new Set(c.map(x=>x.mid))];for(let k=0;k<ids.length;k+=20){const a=await J('https://gamma-api.polymarket.com/markets?'+ids.slice(k,k+20).map(i=>'id='+i).join('&'),6e4);a.forEach(m=>now[m.id]=m)}}catch(e){}
  let W=0,L=0,mv=0,open=0;
  const rows=c.map(x=>{const m=now[x.mid],p=m?P(m.outcomePrices)[x.i]:null;let st='',cls='';
    if(m&&m.closed){if(p>=.99){W++;st='Hit';cls='up'}else if(p<=.01){L++;st='Miss';cls='dn'}else st='Settling'}
    else if(p!=null){open++;mv+=p-x.p0;const d=p-x.p0;st=Math.abs(d)<.005?'No move':pts(d);cls=d>0?'up':d<0?'dn':''}
    return `<div class="hb-cl"><span class="hb-rv"><b>${ext(pmURL(x),esc(x.label))}</b><span class="sub">called ${esc(ago(x.t))} at ${pc(x.p0)}</span></span><span class="hb-odd">${p==null?'–':'now <b>'+pc(p)+'</b>'}</span><span class="hb-st ${cls}">${st||'–'}</span><button class="hb-x" data-rm="${esc(x.mid)}|${x.i}" aria-label="Remove this call">×</button></div>`}).join('');
  el.innerHTML=`<div class="hb-mh"><h2>Your calls</h2><span>${W+L?`${W}–${L} settled · `:''}${open?`${open} open, average move ${pts(mv/open)}`:''}</span></div>${rows}`;
  el.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const [mid,i]=b.dataset.rm.split('|');LS.set('calls',calls().filter(x=>!(x.mid===mid&&String(x.i)===i)));renderCalls();
    document.querySelectorAll('[data-call]').forEach(q=>{const x=JSON.parse(q.dataset.call);if(x.mid===mid&&String(x.i)===i){q.classList.remove('on');q.textContent='Call it'}})});
}

/* ---------- entry ---------- */
H.isHub=h=>h===''||h==='home'||h==='music'||h==='culture'||h==='markets';
H.page=async(h,ctx)=>{C=ctx;const M=$('#main');clearTimeout(mkTimer);
  if(h==='music')return music(M);if(h==='culture')return culture(M);if(h==='markets')return markets(M);return home(M)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&location.hash==='#markets'&&$('#mkList'))markets($('#main'),true)});

const css=`
.hb{--sc:var(--accline)}
.hb-hero{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:40px;align-items:stretch;padding:40px 0 30px}
.hb-h1{font-size:clamp(52px,6.4vw,96px);text-wrap:balance;font-weight:700;line-height:.86;letter-spacing:-.01em;margin:0 0 20px}
.hb-sub{font-size:clamp(17px,1.6vw,21px);line-height:1.4;color:var(--ink2);max-width:34ch;margin:0 0 24px}
.hb-jump{display:flex;flex-wrap:wrap;gap:8px}
.hb-jump a{display:inline-flex;align-items:center;gap:8px;min-height:42px;padding:0 16px;border-radius:999px;border:1px solid var(--line2);color:var(--ink);font-weight:700;text-decoration:none;font-size:15px}
.hb-jump a::before{content:"";width:9px;height:9px;border-radius:50%;background:var(--sc)}
.hb-jump a:hover{border-color:var(--sc);text-decoration:none}
.hb-sotd{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:26px 28px 22px;border-top:6px solid var(--sc);display:flex;flex-direction:column}
.hb-k{font-size:13px;font-weight:700;color:var(--mute);margin:0 0 8px;display:flex;gap:10px;align-items:center}
.hb-k span{color:var(--sc);font-weight:700}
.hb-big{font-size:clamp(64px,8vw,112px);font-weight:700;line-height:.9;margin:4px 0 12px;color:var(--ink);font-variant-numeric:tabular-nums}
.hb-big small{font-size:clamp(16px,1.6vw,20px);font-weight:700;color:var(--sc);margin-left:12px;letter-spacing:0}
.hb-txt{font-size:17px;line-height:1.45;margin:0 0 12px;max-width:52ch;text-wrap:pretty}
.hb-src{font-size:13px;color:var(--mute);margin:0}
.hb-also{margin-top:auto;padding-top:18px;border-top:1px solid var(--line);margin-top:20px}
.hb-also a{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:baseline;padding:7px 0;color:var(--ink);text-decoration:none;font-size:13.5px;border-left:3px solid var(--sc);padding-left:10px;margin-bottom:6px}
.hb-also a b{font-weight:700;font-size:16px;white-space:nowrap}
.hb-also a span{color:var(--ink2);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.hb-also a:hover span{color:var(--ink)}
.hb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:8px 0 72px}
.hb-tile{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:0;overflow:hidden;display:flex;flex-direction:column}
.hb-th{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;padding:16px 18px 12px;border-bottom:1px solid var(--line);color:var(--ink);text-decoration:none;box-shadow:inset 0 4px 0 var(--sc)}
.hb-th h2{margin:0;font-size:24px;font-weight:700}
.hb-th span{color:var(--mute);font-size:13px}
.hb-th:hover{text-decoration:none}.hb-th:hover h2{color:var(--sc)}
.hb-tb{padding:6px 10px;flex:1}
.hb-r{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:9px 8px;border-radius:10px;color:var(--ink);text-decoration:none;min-height:48px}
.hb-r+.hb-r{border-top:1px solid var(--line)}
.hb-r:hover{background:var(--panel2);text-decoration:none}
.hb-r img{width:36px;height:36px;border-radius:6px;object-fit:cover;background:var(--panel2)}
.hb-rk{min-width:52px;white-space:nowrap;font-weight:700;font-size:17px;color:var(--sc);font-variant-numeric:tabular-nums}
.hb-rk.up{color:var(--good)}.hb-rk.dn{color:var(--bad)}
.hb-rv{min-width:0;font-size:14px;line-height:1.3;overflow:hidden;text-overflow:ellipsis}
.hb-rv .sub{color:var(--mute);font-size:12.5px;margin-left:4px}
.hb-rn{font-weight:700;color:var(--sc);margin-right:2px}
.hb-rn2{font-weight:700;font-size:22px;text-align:right;line-height:1}.hb-rn2 small{display:block;font-size:11px;font-weight:600;color:var(--mute);}
.hb-r.soft .hb-rk{font-size:13px;min-width:0;color:var(--ink)}
.hb-r.soft .hb-rv{color:var(--mute)}
.hb-foot{font-size:12px;color:var(--mute);margin:6px 8px 4px}
.hb-more{display:block;padding:12px 18px;border-top:1px solid var(--line);font-weight:700;font-size:14px;color:var(--ink)}
.hb-more:hover{color:var(--sc);text-decoration:none}
.hb-none{color:var(--mute);font-size:14px;padding:12px 8px;margin:0}
.hb-sk{height:38px;border-radius:8px;margin:8px 4px;background:linear-gradient(90deg,var(--panel2),var(--line),var(--panel2));background-size:200% 100%;animation:hbsk 1.4s linear infinite}
@keyframes hbsk{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.hb-sk{animation:none}}
.hb-ph{padding:22px 0 8px;border-bottom:4px solid var(--sc);margin-bottom:18px}
.hb-ph h1{font-size:clamp(44px,6vw,80px);font-weight:700;line-height:.9;margin:0 0 10px}
.hb-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 16px}
.hb-tabs button{min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);background:var(--panel);color:var(--ink2);font-weight:700;font-size:13.5px;cursor:pointer}
.hb-tabs button[aria-selected=true]{background:var(--sc);border-color:var(--sc);color:#0b1224}
.hb-facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:18px}
.hb-fact{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px 16px;border-left:4px solid var(--sc)}
.hb-fact b{display:block;font-size:40px;font-weight:700;line-height:1}
.hb-fact span{font-size:13.5px;color:var(--ink2)}
.hb-chart{list-style:none;margin:0;padding:0;background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.hb-chart li{display:grid;grid-template-columns:34px 40px 48px minmax(0,1fr) 130px 46px;gap:12px;align-items:center;padding:8px 14px;border-top:1px solid var(--line)}
.hb-chart li:first-child{border-top:0}
.hb-chart.sm li{grid-template-columns:28px minmax(0,1fr)!important}.hb-chart img{width:48px;height:48px;border-radius:6px;object-fit:cover;background:var(--panel2)}
.hb-cr{font-weight:700;font-size:20px;text-align:right;font-variant-numeric:tabular-nums}
.hb-ct{min-width:0;display:flex;flex-direction:column}.hb-ct b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hb-ct b a{color:var(--ink)}
.hb-ct span{font-size:13px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hb-cg{font-size:12.5px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hb-cy{font-size:12.5px;color:var(--mute);text-align:right}
.hb-mv{font-size:12px;font-weight:700;color:var(--mute);font-variant-numeric:tabular-nums;text-align:center}
.hb-mv.up{color:var(--good)}.hb-mv.dn{color:var(--bad)}.hb-mv.new{color:var(--sc)}
.hb-chart.sm{border:0;border-radius:0;background:none}.hb-chart.sm li{grid-template-columns:24px 40px minmax(0,1fr);padding:7px 2px}.hb-chart.sm img{width:40px;height:40px}.hb-chart.sm .hb-cr{font-size:17px}
.hb-note{font-size:12.5px;color:var(--mute);margin:14px 2px 0;max-width:90ch}
.hb-mods{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.hb-mod{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:4px 16px 12px}.hb-mod.wide{grid-column:1/-1}
.hb-mh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;padding:12px 0 8px;border-bottom:1px solid var(--line);margin-bottom:6px}
.hb-mh h2{margin:0;font-size:18px}.hb-mh span{font-size:12.5px;color:var(--mute)}
.hb-bars{list-style:none;margin:0;padding:0}
.hb-bars li{display:grid;grid-template-columns:26px minmax(0,1fr) 90px;gap:12px;align-items:center;padding:6px 0}
.hb-bt{position:relative;min-height:28px;display:flex;align-items:center;padding:0 10px;overflow:hidden}
.hb-bt a{position:relative;z-index:1;color:var(--ink);font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hb-bt i{position:absolute;left:0;top:0;bottom:0;background:color-mix(in srgb,var(--sc) 22%,transparent);border-left:3px solid var(--sc);border-radius:0 6px 6px 0}
.hb-bars b{text-align:right;font-variant-numeric:tabular-nums;font-size:14px}
.hb-tv{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;padding:6px 0}
.hb-tv a{display:grid;grid-template-columns:44px minmax(0,1fr);column-gap:10px;padding:10px;border:1px solid var(--line);border-radius:10px;color:var(--ink);text-decoration:none}
.hb-tv a:hover{border-color:var(--sc);text-decoration:none}
.hb-tt{grid-row:1/3;font-weight:700;font-size:18px;color:var(--sc)}
.hb-tv b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hb-tv span{font-size:12.5px;color:var(--mute)}
.hb-tv em{font-style:normal;font-weight:700;color:var(--sc);margin-left:4px}
.hb-calls{margin-bottom:18px}
.hb-calls:not(:empty){background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:4px 16px 10px;border-left:4px solid var(--sc)}
.hb-ce{padding:12px 0;font-size:14px;color:var(--ink2)}.hb-ce b{color:var(--ink)}
.hb-cl{display:grid;grid-template-columns:minmax(0,1fr) auto 80px 32px;gap:12px;align-items:center;padding:8px 0;border-top:1px solid var(--line)}
.hb-cl:first-of-type{border-top:0}
.hb-cl b a,.hb-mvr b a{color:var(--ink)}
.hb-st{font-weight:700;font-size:14px;text-align:right;font-variant-numeric:tabular-nums}.hb-st.up{color:var(--good)}.hb-st.dn{color:var(--bad)}
.hb-x{width:32px;height:32px;border-radius:8px;border:1px solid var(--line2);background:none;color:var(--mute);font-size:18px;cursor:pointer}
.hb-mvs{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:2px 14px}
.hb-mvr{display:grid;grid-template-columns:76px minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.hb-mvr:first-child{border-top:0}
.hb-mvr .sub{display:block;margin:2px 0 0}
.hb-odd{font-size:13.5px;color:var(--mute);white-space:nowrap;font-variant-numeric:tabular-nums}.hb-odd b{color:var(--ink);font-size:15px}
.hb-cb{min-height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--line2);background:none;color:var(--ink);font-weight:700;font-size:12.5px;cursor:pointer;white-space:nowrap}
.hb-cb:hover{border-color:var(--sc)}.hb-cb.on{background:var(--sc);border-color:var(--sc);color:#0b1224}
.hb-evs{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}
.hb-ev{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:14px 16px 10px}
.hb-ev header{display:flex;gap:12px;align-items:flex-start;margin-bottom:10px}
.hb-ev header img{width:40px;height:40px;border-radius:8px;object-fit:cover;flex:none}
.hb-ev h3{margin:0 0 2px;font-size:15px;line-height:1.25}.hb-ev h3 a{color:var(--ink)}.hb-ev header span{font-size:12px;color:var(--mute)}
.hb-or{display:grid;grid-template-columns:minmax(0,1fr) 70px 42px 34px auto;gap:8px;align-items:center;padding:5px 0;font-size:13.5px}
.hb-ol{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hb-ob{height:8px;border-radius:4px;background:var(--panel2);overflow:hidden}.hb-ob i{display:block;height:100%;background:var(--sc)}
.hb-or b{text-align:right;font-variant-numeric:tabular-nums}
.hb-sub2{font-size:12.5px;margin:6px 0 2px}.hb-sub2 a{color:var(--mute)}
@media(max-width:980px){.hb-hero{grid-template-columns:minmax(0,1fr);gap:24px;padding-top:22px}}
@media(max-width:760px){.hb-grid,.hb-mods{grid-template-columns:minmax(0,1fr)}.hb-facts{grid-template-columns:minmax(0,1fr)}.hb-fact{display:flex;align-items:baseline;gap:12px}.hb-fact b{font-size:30px;flex:none}
 .hb-chart li{grid-template-columns:28px 34px 44px minmax(0,1fr);gap:9px;padding:8px 10px}.hb-chart img{width:44px;height:44px}.hb-cg,.hb-cy{display:none}
 .hb-sotd{padding:20px 18px 16px}.hb-txt{font-size:16px}
 .hb-mvr{grid-template-columns:auto minmax(0,1fr) auto;row-gap:6px}.hb-mvr .hb-rk{font-size:15px;min-width:0}.hb-mvr .hb-cb{grid-column:2/-1;justify-self:start}
 .hb-cl{grid-template-columns:minmax(0,1fr) auto 32px}.hb-cl .hb-odd{grid-column:1;grid-row:2;justify-self:start}.hb-cl .hb-st{grid-row:1/3;grid-column:2}.hb-cl .hb-x{grid-row:1/3;grid-column:3}
 .hb-or{grid-template-columns:minmax(0,1fr) 54px 40px 30px auto}.hb-evs{grid-template-columns:minmax(0,1fr)}
 .hb-bars li{grid-template-columns:22px minmax(0,1fr) 76px;gap:8px}.hb-tabs{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin-right:-12px;padding-right:12px}.hb-tabs button{flex:none}}
:root{--s-sp:#6cd0d6;--s-mu:#c3adf7;--s-cu:#92bbff;--s-mk:#f7a58f}
:root[data-theme=light]{--s-sp:#06727c;--s-mu:#6a50c7;--s-cu:#2a62c4;--s-mk:#b8442f}
:root[data-theme=light] .hb-tabs button[aria-selected=true],:root[data-theme=light] .hb-cb.on{color:#fff}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
window.SJHub=H;
})();
