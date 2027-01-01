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
const WIKI_BOT=/^(X|Xxx|XHamster|Pornhub|Xvideos|XVideos|OnlyFans|Cleopatra|Bible)/;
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
    .map(e=>({t:e.airtime,show:e.show.name,net:e.show.network.name,s:e.season,ep:e.number,name:e.name,prem:e.number===1,r:e.runtime,url:e.show.url}));
}
const PM='https://gamma-api.polymarket.com/events?active=true&closed=false&archived=false&order=volume24hr&ascending=false&limit=';
const TAGS=[['politics','Politics'],['economy','Economy'],['pop-culture','Pop culture'],['tech','Tech'],['world','World']];
const P=s=>{try{return JSON.parse(s||'[]').map(Number)}catch(e){return []}};
const TK=m=>{try{return JSON.parse(m.clobTokenIds||'[]')}catch(e){return []}};
function evt(e){
  const ms=(e.markets||[]).filter(m=>m.active&&!m.closed&&!m.archived);let rows=[];
  if(ms.length>1)rows=ms.map(m=>({mid:m.id,i:0,tok:TK(m)[0],label:m.groupItemTitle||m.question,p:P(m.outcomePrices)[0],d:m.oneDayPriceChange,w:m.oneWeekPriceChange,q:m.question})).filter(r=>r.p>=.005).sort((a,b)=>b.p-a.p);
  else if(ms[0]){const m=ms[0],o=(()=>{try{return JSON.parse(m.outcomes||'[]')}catch(x){return []}})(),pr=P(m.outcomePrices);
    rows=o.map((x,i)=>({mid:m.id,i,tok:TK(m)[i],label:x,p:pr[i],d:m.oneDayPriceChange==null?null:i?-m.oneDayPriceChange:m.oneDayPriceChange,w:m.oneWeekPriceChange==null?null:i?-m.oneWeekPriceChange:m.oneWeekPriceChange,q:m.question}))}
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
  const S=C.S,w=S.week||{},sw=S.meta?.current?.slate_week,WEB=C.WEB,now=Date.now();
  const TN=TEAMN;
  const nm=(sp,t)=>esc(TN[sp][t]||t),t12=t=>{const[h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')},pct=v=>v>.99?'99%+':v<.01?'<1%':Math.round(v*100)+'%',sum=a=>a.reduce((x,y)=>x+y,0);
  const js=(src,g)=>window[g]?Promise.resolve():new Promise((r,x)=>{const e=document.createElement('script');e.src=src;e.onload=r;e.onerror=x;document.head.appendChild(e)});
  const sx=(k,t,href,go,body,c)=>`<section class="sx" style="--sc:${c||SEC[k].c}"><header class="sx-h"><h2>${t}</h2><i></i>${href?`<a href="${href}">${go}</a>`:''}</header>${body}</section>`,sk='<div class="hx-sk"></div>';
  M.innerHTML=`<div class="hb hx nofold">
  <div class="hx-top"><h1>Stats on everything.</h1><nav aria-label="Start here"><a class="hm-cta" href="#picks">Check my picks</a><a href="#nba-sims">NBA sims</a><a href="#gamesims">NFL sims</a><a href="#mood">Player mood</a></nav></div>
  <div class="tick hx-tick" id="hxTick" role="group" aria-label="Games. Pick one to see it below">${'<div class="hx-sk" style="height:84px;min-width:138px"></div>'.repeat(9)}</div><p class="tk-h">Swipe the scores for more games.</p>
  <div id="hxPd"></div>
  <section class="ev" id="hxEv" aria-live="polite">${sk}</section>
  ${sx('sports','The board','#sports','Open Sports',`<div class="hx-2"><div class="pn" id="hxBoard">${sk}</div><div class="hx-col"><div class="pn" id="hxOdds">${sk}</div><div class="pn" id="hxRec">${sk}</div></div></div>`)}
  ${sx('sports','Storylines','#mood','Mood, bonuses, revenge games',`<div class="hx-3"><div class="pn" id="hxBonus">${sk}</div><div class="pn" id="hxRev">${sk}</div><div class="pn" id="hxMood">${sk}</div></div><div id="hxNews"></div>`,'var(--rust)')}
  ${sx('music','Music','#music','Open Music',`<div id="hb_music">${sk}</div>`)}
  ${sx('culture','Culture','#culture','Open Culture',`<div id="hb_culture">${sk}</div>`)}
  ${sx('markets','Markets','#markets','Open Markets',`<div id="hb_markets">${sk}</div>`)}
  <section class="hm-def"><p><b>jawn</b> <span>/jawn/ noun</span></p><p>Any person, place or thing. Whatever you’re talking about, it’s a jawn. We’ve got the stat on it.</p></section></div>`;
  const el=id=>{const e=document.getElementById(id);return e&&M.contains(e)?e:null},gone=()=>!el('hxEv');
  const [,,ns,fs,mood,calls]=await Promise.all([SJPic.load(),(C.loadNBA?C.loadNBA():Promise.reject()).catch(()=>0),J('nbasims.json').catch(()=>null),S.gsims||J('gamesims.json').then(j=>S.gsims=j).catch(()=>null),J('mood.json').catch(()=>null),J('calls/index.json').catch(()=>null)]);
  if(gone())return;
  el('hxPd').innerHTML=potdHTML(S.nba,ns);potdOn(M);
  const N=S.nba||{},NP=(N.players||[]),out=p=>/^(out|doubtful)/i.test(p.inj||''),off=new Set([...(w.out_names||[]),...(w.ir_names||[])]);

  /* ---------- every game we sim, in one list ---------- */
  const et=(d,t)=>Date.parse(d+'T'+t+':00-05:00'),G=[];
  (N.slate?.games||[]).forEach(g=>{const s=(ns?.date===N.slate.date?ns.games:[]).find(x=>x.id===g.id);G.push({sp:'nba',id:g.id,a:g.away,h:g.home,pa:g.proj[0],ph:g.proj[1],at:Date.parse(g.tip+':00-05:00'),when:t12(g.tip.slice(11,16)),d:g.tip.slice(0,10),tv:g.tv,s:s?.sum,inp:s?.inp,line:s?.mkt?s.line:null,ou:g.mkt?.total})});
  (w.games||[]).filter(g=>!g.played).forEach(g=>{const s=(fs&&+fs.week===+w.week?fs.games:[]).find(x=>x.id===g.id);G.push({sp:'nfl',id:g.id,a:g.away,h:g.home,pa:g.away_imp,ph:g.home_imp,at:et(g.date,g.time),when:String(g.day||'').slice(0,3)+' '+t12(g.time),d:g.date,s:s?.sum,inp:s?.inp,line:g.spread,ou:g.total,qa:g.away_qb,qh:g.home_qb})});
  G.sort((a,b)=>a.at-b.at||(a.sp<b.sp?1:-1));
  const best=t=>NP.filter(p=>p.team===t&&p.proj&&!out(p)).sort((a,b)=>b.proj.fd-a.proj.fd),star=g=>g.sp==='nba'?(best(g.a)[0]?.proj.fd||0)+(best(g.h)[0]?.proj.fd||0):0;
  const open=G.filter(g=>g.s&&g.at>now-9e6),tn8=open.filter(g=>g.sp==='nba').sort((a,b)=>star(b)-star(a)),cur0=tn8[0]||[...open].sort((a,b)=>b.ou-a.ou)[0]||G.find(g=>g.s);
  const chip=g=>{const A=SJPic.cols(g.sp,g.a),H=SJPic.cols(g.sp,g.h);return `<a href="#home" data-pick="${g.sp}:${esc(g.id)}" data-lg="${g.sp}" data-d="${g.d}" data-a="${esc(g.a)}" data-h="${esc(g.h)}" style="--ta:${A.bg};--tb:${H.bg}"><span class="tc"><i style="background:${A.bg};border-color:${A.trim}"></i>${esc(g.a)}</span><span class="sc">${Math.round(g.pa)}</span><span class="tc"><i style="background:${H.bg};border-color:${H.trim}"></i>${esc(g.h)}</span><span class="sc">${Math.round(g.ph)}</span><span class="ft"><b>${g.sp.toUpperCase()}</b>${g.when}<span class="pj">Projected</span></span></a>`};
  el('hxTick').innerHTML=G.map(chip).join('');

  /* ---------- the feature: one game, 20,000 sims, play it yourself ---------- */
  let cur=null,tally={};
  const dark=()=>getComputedStyle(document.documentElement).colorScheme.includes('dark'),lum=h=>{const n=parseInt(h.slice(1),16);return ((n>>16)*.3+((n>>8)&255)*.59+(n&255)*.11)/255};
  const vis=(sp,t)=>{const c=SJPic.cols(sp,t),ok=x=>dark()?lum(x)>.36:lum(x)<.62;const L=lum(c.bg);return ok(c.bg)?c.bg:(dark()?L<.11:L>.9)&&ok(c.trim)?c.trim:`color-mix(in srgb,${c.bg} ${dark()?(L<.11?45:66):70}%,${dark()?'#fff':'#000'})`};
  const face=(sp,p)=>`<figure class="ev-f" data-ph="${sp}|${esc(p.e||'')}"><div class="ev-j">${p.j}</div><figcaption><b>${esc(p.n)}</b><span>${p.x}</span><small></small></figcaption></figure>`;
  const chk=S.checkedAt?`<p class="lvc">Checked against the live injury report at ${esc(S.checkedAt)}.</p>`:'';
  const men=(g,t,qb)=>g.sp==='nba'?best(t).slice(0,2).map(p=>({e:p.id,n:p.name,j:SJPic.byId('nba',p.id,t,90),x:`Projected<br>FanDuel ${p.proj.fd.toFixed(1)}<br>DraftKings ${p.proj.dk.toFixed(1)}`})):
    [qb&&!off.has(qb)&&{e:SJPic.nid(qb,t),n:qb,j:SJPic.byName(qb,t,90),x:'Quarterback'},...((w.bets?.td||[]).filter(p=>p.team===t&&!off.has(p.name)).slice(0,1).map(p=>({e:SJPic.nid(p.name,t),n:p.name,j:SJPic.byName(p.name,t,90),x:Math.round(p.p_td*100)+'% to score'})))].filter(Boolean);
  const feature=g=>{const E=el('hxEv');if(!E)return;cur=g;const k=g.sp+g.id;tally[k]=tally[k]||{a:0,h:0};
    M.querySelectorAll('[data-pick]').forEach(a=>{const on=a.dataset.pick===g.sp+':'+g.id;a.classList.toggle('on',on);on?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current')});
    const A=SJPic.cols(g.sp,g.a),H=SJPic.cols(g.sp,g.h),s=g.s,va=vis(g.sp,g.a),vh=vis(g.sp,g.h);
    const side=(c,t,cl,win,av,m)=>`<div class="ev-s ${cl}" style="background:${c.bg};color:${c.ink};--tr:${c.trim}"><span class="ev-w" aria-hidden="true">${esc(t)}</span><div class="ev-n"><p>${cl==='aw'?'Away':'Home'}</p><h2>${nm(g.sp,t)}</h2><b class="ev-p">${pct(win)}</b><span>to win, average score ${Math.round(av)}</span></div><div class="ev-m">${m.map(p=>face(g.sp,p)).join('')}</div></div>`;
    const R=g.sp==='nfl'?30:36,B=[];for(let i=-R;i<=R;i++)B.push([i,0]);if(s)Object.entries(s.hist).forEach(([d,n])=>{const i=Math.max(-R,Math.min(R,+d))+R;B[i][1]+=n});const mx=Math.max(1,...B.slice(1,-1).map(b=>b[1])),W=100/B.length;
    const fav=g.line==null?'':g.line===0?'The odds call it even':`The odds have the ${nm(g.sp,g.line>0?g.h:g.a)} by ${Math.abs(g.line)}`,us=s?(s.home.win>=s.away.win?g.h:g.a):'',split=s&&g.line&&((g.line>0)!==(s.home.win>s.away.win))&&Math.abs(s.home.win-.5)>.03;
    E.innerHTML=`<div class="ev-t">${side(A,g.a,'aw',s?s.away.win:.5,s?s.away.avg:g.pa,men(g,g.a,g.qa))}${side(H,g.h,'hm',s?s.home.win:.5,s?s.home.avg:g.ph,men(g,g.h,g.qh))}</div>
     ${s?`<div class="ev-b"><div class="ev-x"><h3>${split?`We like the ${nm(g.sp,us)}. The odds don’t.`:`How ${s.n.toLocaleString()} sims came out`}</h3><p>${g.sp==='nba'?'NBA':'NFL Week '+sw}, ${g.when}${g.tv?' on '+esc(g.tv):''}. ${fav?fav+(g.ou?`, total ${g.ou}`:'')+'. ':''}Each bar is a final margin. Taller means it happened more.</p>
       <div class="ev-go"><button type="button" id="evPlay">Play this game</button><a href="${g.sp==='nba'?'#nba-sims':'#gamesims'}" id="evWatch">Watch it play out</a><p id="evOut"><span>Draws one of those games at random and drops it on the chart.</span></p></div></div>
      <div class="ev-c"><div class="ev-l"><span style="--k:${va}">${nm(g.sp,g.a)} win</span><span style="--k:${vh}">${nm(g.sp,g.h)} win</span></div><div class="ev-h" role="img" aria-label="${nm(g.sp,g.a)} win ${pct(s.away.win)}, ${nm(g.sp,g.h)} win ${pct(s.home.win)}">${B.map(([d,n])=>`<i style="height:${Math.min(100,100*n/mx).toFixed(1)}%;background:${d<0?va:d>0?vh:'var(--mute)'}"></i>`).join('')}${g.line!=null&&Math.abs(g.line)<R?`<em class="ev-o" style="left:${((g.line+R+.5)*W).toFixed(2)}%"><span>Odds</span></em>`:''}<em class="ev-d" id="evDot" hidden></em></div><div class="ev-ax"><span>by ${R}+</span><span>by ${R/2}</span><span>Even</span><span>by ${R/2}</span><span>by ${R}+</span></div></div></div>`:''}`;
    const al=C.alerts?C.alerts(g.sp,g.id):[];if(al.length)E.insertAdjacentHTML('afterbegin',`<p class="lvn"><b>${al.map(esc).join(', ')} ${al.length>1?'are':'is'} out.</b> These numbers were run with ${al.length>1?'them':'him'} playing. New ones come with the next update.</p>`);
    E.querySelectorAll('[data-ph]').forEach(f=>{const[sp,e]=f.dataset.ph.split('|');if(!e)return;SJPic.find(sp,e).then(v=>{if(!v||!f.isConnected)return;const i=new Image();i.alt='';i.onload=()=>{if(!f.isConnected)return;f.querySelector('.ev-j').replaceChildren(i);f.classList.add('ph');f.querySelector('small').innerHTML=SJPic.cap(v)};i.src=v.u}).catch(()=>0)});
    /* once it starts: the real score up top, our pregame call underneath */
    E.dataset.lg=g.sp;E.dataset.d=g.d;E.dataset.a=g.a;E.dataset.h=g.h;
    evL=()=>{if(!E.isConnected||cur!==g)return;const L=window.SJLive?.get(g.sp,g.d,g.a,g.h);if(!L||L.state==='pre')return;
      const fin=L.state==='post',hp=g.ph>g.pa,won=(L.h>L.a)===hp,X=(q,f)=>{const n=E.querySelector(q);if(n)f(n)};
      X('.lvn',n=>n.remove());
      [['aw',L.a,s?.away.win,g.pa],['hm',L.h,s?.home.win,g.ph]].forEach(([c,v,w2,av])=>{X('.ev-s.'+c+' .ev-p',n=>n.textContent=v);X('.ev-s.'+c+' .ev-n>span',n=>n.textContent=`Our pregame call: ${Math.round(av)} points${w2!=null?`, ${pct(w2)} to win`:''}`)});
      let p=E.querySelector('.ev-lv');if(!p){p=document.createElement('p');p.className='ev-lv';E.querySelector('.ev-t').append(p)}
      p.innerHTML=(fin?'':'<span class="lv-dot"></span>')+esc(L.detail||(fin?'Final':'Live'));
      X('.ev-x h3',n=>n.textContent=`We picked the ${nm(g.sp,hp?g.h:g.a)}${fin?L.h===L.a?'. It ended in a tie':won?' and got it right':' and got it wrong':' before the game'}.`);
      X('.ev-x>p',n=>n.textContent=`${g.line==null?'':g.line===0?'The odds called it even. ':`The odds had the ${nm(g.sp,g.line>0?g.h:g.a)} by ${Math.abs(g.line)}${g.ou?`, total ${g.ou}`:''}. `}The chart is our ${s?s.n.toLocaleString():''} sims from before it started. Each bar is a final margin, and taller means it happened more.`);
      X('.ev-go',n=>{if(!n.querySelector('.ev-bx'))n.querySelector('#evWatch')?.insertAdjacentHTML('afterend',`<a class="ev-bx" href="#lg-${g.sp}-g${esc(L.id)}"></a>`);n.querySelector('.ev-bx').textContent=fin?'Box score':'Live box score'})};
    evL();
    const b=el('evPlay');if(!b)return;el('evWatch').onclick=()=>{try{localStorage.setItem('nbaSimG',JSON.stringify(g.id))}catch(e){}};
    b.onclick=async()=>{b.disabled=true;try{await(g.sp==='nba'?js('nbasim.js?v=2','SJNSim'):js('simeng.js?v=2','SJSim'))}catch(e){b.disabled=false;el('evOut').textContent='The sim didn’t load. Try again.';return}
      if(cur!==g||!b.isConnected)return;const r=(g.sp==='nba'?SJNSim:SJSim).play({away:g.inp.away,home:g.inp.home},s.seed+Math.floor(Math.random()*s.n)).sc,T=tally[k],d=r.H-r.A;d>0?T.h++:d<0?T.a++:0;
      const o=el('evOut'),dot=el('evDot'),done=()=>{if(cur!==g||!o.isConnected)return;o.innerHTML=`<b>${esc(g.a)} ${r.A}, ${esc(g.h)} ${r.H}</b><span>${T.a+T.h===1?'Run it back and see if it holds up.':`You’ve played ${T.a+T.h}: ${nm(g.sp,g.a)} ${T.a}, ${nm(g.sp,g.h)} ${T.h}`}</span>`;const i=Math.max(-R,Math.min(R,d))+R;dot.hidden=false;dot.style.left=((i+.5)*W)+'%';dot.style.bottom=Math.min(100,100*B[i][1]/mx)+'%';dot.classList.remove('go');void dot.offsetWidth;dot.classList.add('go');b.disabled=false;b.textContent='Play it again'};
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return done();dot.hidden=true;const t0=performance.now(),st=t=>{if(cur!==g||!o.isConnected)return;const q=Math.min(1,(t-t0)/900);if(q>=1)return done();o.innerHTML=`<b>${esc(g.a)} ${Math.round(r.A*q)}, ${esc(g.h)} ${Math.round(r.H*q)}</b><span>&nbsp;</span>`;requestAnimationFrame(st)};requestAnimationFrame(st)}};
  if(cur0)feature(cur0);else el('hxEv').remove();
  el('hxTick').onclick=e=>{const a=e.target.closest('[data-pick]');if(!a)return;e.preventDefault();const g=G.find(x=>x.sp+':'+x.id===a.dataset.pick);if(g){feature(g);const t=el('hxEv').getBoundingClientRect();if(t.top>innerHeight*.75)el('hxEv').scrollIntoView({behavior:'smooth',block:'start'})}};

  /* ---------- the board: projections with form, and touchdown chances ---------- */
  const fd=r=>r[3]+1.2*r[4]+1.5*r[5]+3*r[7]+3*r[8]-r[9],on=new Set((N.slate?.games||[]).flatMap(g=>[g.away,g.home])),ply=NP.filter(p=>on.has(p.team)&&p.proj&&!out(p));
  const nrow=(p,hot)=>{const L=(p.log||[]).slice(-10).map(fd),mx=Math.max(...L,p.proj.fd),d=(hot===true?p.l5.fd:p.proj.fd)-p.fd;return `<a class="bd two" href="#nba-p-${p.id}"><span class="bd-j">${SJPic.byId('nba',p.id,p.team,40)}</span><span class="bd-n"><b>${esc(p.name)}</b><small>${esc(p.team)} vs ${esc(p.proj.opp)}${/^quest/i.test(p.inj||'')?' <em>Questionable</em>':''}</small></span><span class="bd-s" role="img" aria-label="Last ${L.length} games: ${L.map(x=>Math.round(x)).join(', ')} points">${L.map(x=>`<i class="${x>=p.fd?'up':''}" style="height:${Math.max(6,100*x/mx)}%"></i>`).join('')}</span><span class="bd-d ${d>=0?'up':'dn'}">${d>=0?'+':'−'}${Math.abs(d).toFixed(1)}</span><b class="bd-v" aria-label="Projected: FanDuel ${p.proj.fd.toFixed(1)}, DraftKings ${p.proj.dk.toFixed(1)}"><span>${p.proj.fd.toFixed(1)} <small>FD</small></span><span>${p.proj.dk.toFixed(1)} <small>DK</small></span></b></a>`};
  const tds=(w.bets?.td||[]).filter(p=>!off.has(p.name)).slice(0,9),BT={};
  if(ply.length){BT.top=['Top tonight','Projected fantasy points tonight on FanDuel (FD) and DraftKings (DK). Bars are his last 10 games in FanDuel points, solid when he beat his season average.',()=>[...ply].sort((a,b)=>b.proj.fd+b.proj.dk-a.proj.fd-a.proj.dk).slice(0,9).map(p=>nrow(p)).join('')];
    BT.hot=['Heating up','Players scoring more over their last five games than their season average, in FanDuel points. The big numbers are tonight’s projections on FanDuel (FD) and DraftKings (DK).',()=>[...ply].filter(p=>p.l5&&p.proj.fd>=25&&p.gp>=12).sort((a,b)=>(b.l5.fd-b.fd)-(a.l5.fd-a.fd)).slice(0,9).map(p=>nrow(p,true)).join('')]}
  if(tds.length)BT.td=['NFL touchdowns',`Chance to score in Week ${sw}, from where each player gets his work.`,()=>tds.map(p=>`<a class="bd" href="#p-${esc(p.id)}"><span class="bd-j">${SJPic.byName(p.name,p.team,40)}</span><span class="bd-n"><b>${esc(p.name)}</b><small>${esc(p.pos)}, ${esc(p.game.replace('@',' at '))}</small></span><span class="bd-bar"><i style="width:${p.p_td*100}%"></i></span><span class="bd-d">${CF.chip(CF.td(p.p_td),1)}</span><b class="bd-v">${Math.round(p.p_td*100)}%</b></a>`).join('')];
  const bd=k=>{const E=el('hxBoard');E.innerHTML=`<div class="hx-tabs" role="group" aria-label="Board">${Object.keys(BT).map(x=>`<button type="button" aria-pressed="${x===k}" data-b="${x}">${BT[x][0]}</button>`).join('')}</div><p class="pn-s">${BT[k][1]}</p>${BT[k][2]()}${chk}`;E.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{bd(b.dataset.b);E.querySelector(`[data-b="${b.dataset.b}"]`).focus()})};
  Object.keys(BT).length?bd(Object.keys(BT)[0]):el('hxBoard').innerHTML='<p class="pn-s">The next board posts with the next slate.</p>';

  /* ---------- us against the odds, and our record ---------- */
  const bg=Object.fromEntries((w.bets?.games||[]).map(g=>[g.id,g])),ds=(w.bets?.picks||[]).filter(p=>p.kind==='side'&&p.tier==='bet'&&bg[p.game]).slice(0,4),by=(g,v)=>Math.abs(v)<.05?'even':`${esc(v>0?g.home:g.away)} by ${Math.abs(v).toFixed(1).replace('.0','')}`;
  if(ds.length){const m=Math.max(7,...ds.flatMap(p=>[Math.abs(bg[p.game].spread),Math.abs(bg[p.game].m_spread)]))*1.12,x=v=>(50+50*v/m).toFixed(1);
    el('hxOdds').innerHTML=`<h3>Where we disagree with the odds</h3><p class="pn-s">NFL Week ${sw}. Hollow is the odds, solid is our line.</p>${ds.map(p=>{const g=bg[p.game],a=+x(g.spread),b=+x(g.m_spread);return `<a class="od" href="#week-bets"><span><b>${esc(p.pick)}</b><small>${esc(p.game.replace('@',' at '))}</small>${p.conf?CF.chip(p.conf.l):''}</span><span class="od-t" aria-hidden="true"><i class="ze"></i><i class="ln" style="left:${Math.min(a,b)}%;width:${Math.abs(a-b)}%"></i><i class="o" style="left:${a}%"></i><i class="u" style="left:${b}%"></i></span><small class="od-w">Odds ${by(g,g.spread)}. Us ${by(g,g.m_spread)}.</small></a>`}).join('')}`}else el('hxOdds').remove();
  const wk=(calls?.weeks||[]).filter(x=>x.graded&&x.bets_summary?.bet);
  if(wk.length){const T=f=>sum(wk.map(f)),W=T(x=>x.bets_summary.bet.w),Lo=T(x=>x.bets_summary.bet.l),Pu=T(x=>x.bets_summary.bet.p),ts=T(x=>x.bets_summary.td.scored),tnn=T(x=>x.bets_summary.td.n);
    el('hxRec').innerHTML=`<h3>Our record, wins and losses</h3><div class="rc"><b>${W} of ${W+Lo}</b><span>top NFL bets were right${Pu?`, plus ${Pu} tie${Pu>1?'s':''}`:''}.</span></div><div class="rc-w">${wk.map(x=>{const b=x.bets_summary.bet;return `<div><small>Week ${x.week}</small><span role="img" aria-label="${b.w} right, ${b.l} wrong${b.p?', '+b.p+' tied':''}">${'<i class="w">✓</i>'.repeat(b.w)}${'<i class="l">✕</i>'.repeat(b.l)}${'<i>=</i>'.repeat(b.p)}</span></div>`}).join('')}</div><p class="pn-s"><a href="#record">See what we said and what happened</a>. <a href="#record-nba">Our NBA record</a></p>`}else el('hxRec').remove();

  /* ---------- storylines ---------- */
  if(mood){const live=t=>mood.games.some(g=>(g.a===t||g.h===t)&&et(g.date,g.time)>now),U={rec:['catch','catches'],ry:['rushing yard','rushing yards'],recy:['receiving yard','receiving yards'],scr:['yard','yards'],rectd:['TD catch','TD catches'],rtd:['rushing TD','rushing TDs'],ttd:['touchdown','touchdowns'],py:['passing yard','passing yards']},seen=new Set();
    const B=((mood.bonus||{}).rows||[]).filter(x=>U[x.k]&&!off.has(x.n)&&live(x.t)&&(x.d===1||x.r[0]/x.r[1]>=.5)).sort((a,b)=>b.h/b.g-a.h/a.g||0).filter(x=>!seen.has(x.n)&&seen.add(x.n)).slice(0,6);
    el('hxBonus').innerHTML=B.length?`<h3>Money on the line</h3><p class="pn-s">What each player needs this week to hit a contract bonus.</p>${B.map(x=>`<a class="bn" href="#bonuses"><span class="bn-t"><b>${esc(x.n)}</b><b>${esc(x.a)}</b></span><span class="bn-b"><i style="width:${Math.min(100,100*x.h/x.g)}%"></i></span><small>${x.d} ${U[x.k][x.d===1?0:1]} away (${x.h.toLocaleString()} of ${x.g.toLocaleString()})${x.c==='if Dallas makes the playoffs'?', if Dallas makes the playoffs':''}</small></a>`).join('')}`:'<h3>Money on the line</h3><p class="pn-s">No open bonuses left this week.</p>';
    const V=(mood.revenge||[]).filter(r=>['QB','RB','WR','TE'].includes(r.p)&&r.r>=.2&&r.g>=5&&!off.has(r.n)&&live(r.t)).sort((a,b)=>b.g-a.g).slice(0,6),vm=Math.max(1,...V.map(r=>r.g));
    el('hxRev').innerHTML=`<h3>Revenge games</h3><p class="pn-s">Facing the team he used to play for, by games he played there.</p>${V.map(r=>{const c=SJPic.cols('nfl',r.o);return `<a class="rv" href="#mood"><span class="bd-j">${SJPic.byName(r.n,r.t,38)}</span><span class="rv-n"><b>${esc(r.n)}</b><small>${nm('nfl',r.t)} against ${nm('nfl',r.o)}</small></span><span class="rv-g" style="background:${c.bg};color:${c.ink};border-color:${c.trim}">${r.g}</span></a>`}).join('')||'<p class="pn-s">None left this week.</p>'}`;
    const P=mood.players.filter(p=>p.m!=null&&p.w?.[0]&&!off.has(p.n)&&live(p.t)),pick=[...P.filter(p=>p.m===2).slice(0,3),...P.filter(p=>p.m<0).sort((a,b)=>a.m-b.m).slice(0,2)],ML={'2':'Way up','1':'Up','0':'Even','-1':'Down','-2':'Way down'};
    el('hxMood').innerHTML=`<h3>Player mood</h3><p class="pn-s">What beat writers and players are saying before kickoff.</p>${pick.map(p=>`<div class="md"><span class="md-m ${p.m>0?'up':'dn'}"><i style="height:${{'2':100,'1':74,'-1':42,'-2':22}[p.m]}%"></i></span><span><b>${esc(p.n)}</b> <em class="${p.m>0?'up':'dn'}">${ML[p.m]}</em><small>${esc(p.w[0].t)} <a href="${/^https:/.test(p.w[0].u)?esc(p.w[0].u):'#mood'}" target="_blank" rel="noopener">${esc(p.w[0].s)}</a></small></span></div>`).join('')}`;
  }else ['hxBonus','hxRev','hxMood'].forEach(i=>el(i).remove());
  if(WEB&&window.SJLeagues?.heads)SJLeagues.heads().then(a=>{const e=el('hxNews');if(e&&a.length)e.innerHTML=`<div class="nw"><h3>Latest headlines</h3><ul>${a.map(x=>`<li><a href="${esc(x.u)}" target="_blank" rel="noopener"><em>${esc(x.k)}</em>${esc(x.t)}</a><small>via ESPN · ${esc(x.w)}</small></li>`).join('')}</ul></div>`}).catch(()=>0);

  /* ---------- music ---------- */
  itunes('topsongs',100).then(s=>{const e=el('hb_music');if(!e)return;const art=(x,n)=>esc(x.img.replace(/\/\d+x\d+bb/,`/${n}x${n}bb`)),gc={};s.forEach(x=>{const k=x.genre||'Other';gc[k]=(gc[k]||0)+1});const gs=Object.entries(gc).sort((a,b)=>b[1]-a[1]),top=gs.slice(0,5),rest=100*(1-sum(top.map(x=>x[1]))/s.length);
    e.innerHTML=`<div class="mz"><a class="mz-1" href="${esc(s[0].url||'#music')}" target="_blank" rel="noopener"><img src="${art(s[0],600)}" alt="Cover of ${esc(s[0].name)}"><span><em>1</em><b>${esc(s[0].name)}</b><small>${esc(s[0].artist)}</small></span></a><div><ol class="mz-l" start="2">${s.slice(1,9).map(x=>`<li><a href="${esc(x.url||'#music')}" target="_blank" rel="noopener"><em>${x.rank}</em><img src="${art(x,120)}" alt=""><span><b>${esc(x.name)}</b><small>${esc(x.artist)}</small></span></a></li>`).join('')}</ol>
     <div class="gn"><h3>What the top 100 sounds like</h3><div class="gn-b" role="img" aria-label="${top.map(x=>x[0]+' '+x[1]).map(esc).join(', ')}">${top.map((x,i)=>`<i style="flex:${x[1]};opacity:${1-i*.17}"></i>`).join('')}${rest>0?`<i style="flex:${rest/100*s.length};background:var(--line2)"></i>`:''}</div><p>${top.map((x,i)=>`<span><i style="opacity:${1-i*.17}"></i>${esc(x[0])} <b>${x[1]}</b></span>`).join('')}</p></div>
     <a class="apb" href="https://music.apple.com/us/new/top-charts" target="_blank" rel="noopener"><img src="https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us" alt="Listen on Apple Music"></a></div></div>`}).catch(()=>{const e=el('hb_music');if(e)e.innerHTML=offline('music')});

  /* ---------- culture: a month of reads for each topic, never a letter tile ---------- */
  wiki().then(async r=>{const ymd=d=>d.toISOString().slice(0,10).replace(/-/g,''),end=r.d,st=new Date(+end-29*864e5),ok=r.a.filter(x=>!/^(Killing|Death|Murder|Deaths|Shooting|Assassination|List of|\d{4} .*(attack|shooting|crash))/i.test(x.t)).slice(0,7);
    const day=end.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'}),D=await Promise.all(ok.map(x=>J(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/${encodeURIComponent(decodeURIComponent(x.slug))}/daily/${ymd(st)}00/${ymd(end)}00`,36e5).then(j=>j.items.map(i=>i.views)).catch(()=>null)));
    const e=el('hb_culture');if(!e)return;const tv=await tvTonight().catch(()=>[]);if(!el('hb_culture'))return;
    const area=(v,h)=>{const m=Math.max(...v),n=v.length,p=v.map((y,i)=>`${(100*i/(n-1)).toFixed(2)} ${(h-(h-3)*y/m).toFixed(2)}`);return `<svg viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${h}L${p.join('L')}L100 ${h}Z" fill="var(--sc)" opacity=".28"/><path d="M${p.join('L')}" fill="none" stroke="var(--sc)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`};
    const up=v=>{if(!v||v.length<10)return '';const b=[...v.slice(0,-3)].sort((a,b)=>a-b),md=b[b.length>>1]||1,k=v[v.length-1]/md;return k>=1.5?`${k>=10?Math.round(k):k.toFixed(1)} times its usual`:'about its usual'};
    const it=(x,i,big)=>`<a class="cu${big?' big':''}" href="${wkURL(x.slug)}" target="_blank" rel="noopener" data-w="${esc(decodeURIComponent(x.slug))}"><span class="cu-h"><b>${esc(x.t)}</b><span><strong>${K(x.v)}</strong> reads ${esc(day)}${D[i]?`, ${up(D[i])}`:''}</span></span>${D[i]&&D[i].length>1?area(D[i],big?46:30):''}</a>`;
    e.innerHTML=`<p class="pn-s">The Wikipedia pages people are looking up most, with the last 30 days of reads.</p><div class="cz"><div class="cz-g">${ok.map((x,i)=>it(x,i,!i)).join('')}</div>${tv.length?`<div class="pn tv"><h3>On TV tonight</h3>${tv.sort((a,b)=>b.prem-a.prem||(a.t<b.t?-1:1)).slice(0,7).sort((a,b)=>a.t<b.t?-1:1).map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener"><time>${t12(x.t)}</time><span><b>${esc(x.show)}</b><small>${esc(x.net)}${x.prem?', season premiere':''}</small></span></a>`).join('')}<p class="hb-note">via <a href="https://www.tvmaze.com" target="_blank" rel="noopener">TVmaze</a></p></div>`:''}</div>`;
    SJPic.wiki(ok.map(x=>decodeURIComponent(x.slug))).then(P=>e.querySelectorAll('[data-w]').forEach(a=>{const v=P[a.dataset.w];if(!v)return;const i=new Image();i.alt='';i.onload=()=>{if(a.isConnected&&!a.classList.contains('pic')){a.classList.add('pic');a.prepend(i);const s=document.createElement('small');s.className='cu-c';s.textContent=`Photo: ${v.a}, ${v.l}, Commons`;a.append(s)}};i.src=v.u})).catch(x=>console.warn('No Wikipedia photos',x));
  }).catch(()=>{const e=el('hb_culture');if(e)e.innerHTML=offline('culture')});

  /* ---------- markets ---------- */
  pmAll().then(evs=>{const e=el('hb_markets');if(!e)return;const mv=movers(evs),seen=new Set(),L=mv.list.filter(x=>!seen.has(x.e.id)&&seen.add(x.e.id)).slice(0,6),big=[...evs].sort((a,b)=>b.vol-a.vol).slice(0,6);
    e.innerHTML=`<div class="hx-2 mkx"><div class="pn"><h3>Biggest moves in ${mv.span}</h3><p class="pn-s">Hollow is where the odds were. Solid is now.</p>${L.map(x=>{const b=x.r.p,a=Math.min(1,Math.max(0,b-x.ch));return `<a class="mk" href="${pmURL(x.e)}" target="_blank" rel="noopener"><span><b>${esc(x.e.title)}</b>${x.e.multi?`<small>${esc(x.r.label)}</small>`:''}</span><span class="mk-t" role="img" aria-label="${pc(a)} before, ${pc(b)} now"><i class="ln ${x.ch>0?'up':'dn'}" style="left:${100*Math.min(a,b)}%;width:${100*Math.abs(a-b)}%"></i><i class="o" style="left:${100*a}%"></i><i class="u ${x.ch>0?'up':'dn'}" style="left:${100*b}%"></i></span><span class="mk-v"><b>${pc(b)}</b><small class="${x.ch>0?'up':'dn'}">${pts(x.ch)}</small></span></a>`}).join('')}</div>
     <div class="pn"><h3>Where the money is today</h3><p class="pn-s">Most traded on Polymarket in 24 hours.</p>${big.map(x=>{const r=x.multi?x.rows[0]:x.rows[0];return `<a class="mny" href="${pmURL(x)}" target="_blank" rel="noopener"><span><b>${esc(x.title)}</b><small>${esc(r.label)} ${pc(r.p)}</small></span><strong>$${K(x.vol)}</strong><i style="width:${100*x.vol/big[0].vol}%"></i></a>`}).join('')}</div></div>`}).catch(()=>{const e=el('hb_markets');if(e)e.innerHTML=offline('markets')});
}
function tile(k,n,sub,id){const s=SEC[k];return `<section class="hb-tile" style="--sc:${s.c}"><a class="hb-th" href="${s.h}"><h2>${n}</h2><span>${sub}</span></a><div class="hb-tb" id="${id}">${skel(3)}</div><a class="hb-more" href="${s.h}">Open ${n}</a></section>`}
function row(href,k,v,n,ns,soft,img,dir){return `<a class="hb-r${soft?' soft':''}" href="${href}">${img?`<img src="${esc(img)}" alt="" loading="lazy" width="36" height="36">`:`<span class="hb-rk${dir?' '+dir:''}">${k}</span>`}<span class="hb-rv">${img?`<b class="hb-rn">${k}</b> `:''}${v}</span>${n!==''&&n!=null?`<span class="hb-rn2">${n}<small>${ns}</small></span>`:''}</a>`}

const TEAMN={nfl:{ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAR:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SEA:'Seahawks',SF:'49ers',TB:'Buccaneers',TEN:'Titans',WAS:'Commanders'},nba:{ATL:'Hawks',BOS:'Celtics',BKN:'Nets',CHA:'Hornets',CHI:'Bulls',CLE:'Cavaliers',DAL:'Mavericks',DEN:'Nuggets',DET:'Pistons',GS:'Warriors',HOU:'Rockets',IND:'Pacers',LAC:'Clippers',LAL:'Lakers',MEM:'Grizzlies',MIA:'Heat',MIL:'Bucks',MIN:'Timberwolves',NO:'Pelicans',NY:'Knicks',OKC:'Thunder',ORL:'Magic',PHI:'76ers',PHX:'Suns',POR:'Trail Blazers',SA:'Spurs',SAC:'Kings',TOR:'Raptors',UTAH:'Jazz',WSH:'Wizards'}};

/* ---------- shared by the four topic pages ---------- */
const tnm=(sp,t)=>esc(TEAMN[sp][t]||t),t12=t=>{const[h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')},pct=v=>v>.99?'99%+':v<.01?'<1%':Math.round(v*100)+'%',sum=a=>a.reduce((x,y)=>x+y,0);
const sx=(k,t,href,go,body)=>`<section class="sx" style="--sc:${SEC[k].c}"><header class="sx-h"><h2>${t}</h2><i></i>${href?`<a href="${href}">${go}</a>`:''}</header>${body}</section>`,sk=(h=220)=>`<div class="hx-sk" style="height:${h}px"></div>`;
const area=(v,h,c='var(--sc)')=>{const m=Math.max(...v)||1,n=v.length,p=v.map((y,i)=>`${(100*i/(n-1)).toFixed(2)} ${(h-(h-3)*y/m).toFixed(2)}`);return `<svg viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${h}L${p.join('L')}L100 ${h}Z" fill="${c}" opacity=".26"/><path d="M${p.join('L')}" fill="none" stroke="${c}" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`};
const page=(k,h1,lede,feat,body)=>`<div class="hb hx px nofold" style="--sc:${SEC[k].c}"><section class="px-h"><div class="px-t"><h1>${h1}</h1><p>${lede}</p></div><div class="px-f" id="pxF">${feat}</div></section>${body}</div>`;
const tabs=(id,L,on)=>`<div class="hx-tabs" role="group" aria-label="${id}">${L.map(([k,t])=>`<button type="button" data-t="${k}" aria-pressed="${k===on}">${t}</button>`).join('')}</div>`;
const onTabs=(el,f)=>el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{f(b.dataset.t);el.querySelector(`[data-t="${b.dataset.t}"]`)?.focus()});
const lumi=h=>{const n=parseInt(h.slice(1),16);return [[n>>16,.2126],[(n>>8)&255,.7152],[n&255,.0722]].reduce((a,[v,w])=>{v/=255;return a+w*(v<=.03928?v/12.92:((v+.055)/1.055)**2.4)},0)},hx6=(s,d)=>/^[0-9a-f]{6}$/i.test(s||'')?'#'+s:d,inkOn=c=>lumi(c)>.3?'#14191a':'#fff';

/* ---------- sports ---------- */
let spT=0,spPull=null,evL=null;
addEventListener('sjlive',()=>evL&&evL());
const spBack=()=>{if(!document.hidden&&spPull&&$('#spB'))spPull()};document.addEventListener('visibilitychange',spBack);addEventListener('online',spBack);
async function sports(M){
  const S=C.S,w=S.week||{},sw=S.meta?.current?.slate_week,off=new Set([...(w.out_names||[]),...(w.ir_names||[])]);
  M.innerHTML=page('sports','Sports','Every score, every league, and what our numbers say before the game starts.',`<div class="px-n"><b>&nbsp;</b><span>Counting today’s games…</span></div>`,`
   <nav class="px-nav" aria-label="Sports pages"><a href="#week">NFL Week ${sw}</a>${C.S.week?.stakes&&C.S.week.week<=18?'<a href="#race">Playoff race</a>':''}<a href="#nba">NBA tonight</a><a href="#picks">Check my picks</a><a href="#nba-sims">NBA sims</a><a href="#gamesims">NFL sims</a><a href="#mood">Player mood</a><a href="#bonuses">Bonus watch</a></nav>
   <div id="spPd"></div>
   ${sx('sports','Scoreboard','','',`<div id="spB">${sk(260)}</div>`)}
   ${sx('sports','Who wins','#nba-sims','Watch the sims',`<div class="hx-2 ev2"><div class="pn" id="spW">${sk(320)}</div><div class="pn" id="spR">${sk(320)}</div></div>`)}
   ${sx('sports','Season leaders','#all-stats','Every NFL stat',`<div class="pn" id="spL">${sk(260)}</div>`)}
   ${sx('sports','Injuries and news','#lg-nfl-injuries','Full injury report',`<div class="hx-2 ev2"><div class="pn" id="spI">${sk(200)}</div><div class="pn" id="spN">${sk(200)}</div></div>`)}
   ${sx('sports','Every league','','',`<div id="spX"></div>`)}`);
  const el=id=>{const e=document.getElementById(id);return e&&M.contains(e)?e:null};
  if(window.SJLeagues)SJLeagues.strip(el('spX'),{WEB:C.WEB});
  const [,ns,fs]=await Promise.all([Promise.all([SJPic.load(),(C.loadNBA?C.loadNBA():Promise.reject()).catch(()=>0)]),J('nbasims.json').catch(()=>null),S.gsims||J('gamesims.json').then(j=>S.gsims=j).catch(()=>null)]);
  if(!el('spB'))return;el('spPd').innerHTML=potdHTML(S.nba,ns);potdOn(M);const N=S.nba||{},day=etDate();

  /* scoreboard: live feeds, our projections if they can't load */
  const bar=(x,st,win)=>{const c=hx6(x.c,'#3c5054'),alt=hx6(x.c2,'#9fb4b7');return `<span class="${win===false?'lo':''}" style="background:${c};color:${inkOn(c)};border-color:${alt}"><b>${x.r?`<small>${x.r}</small>`:''}${esc(x.ab)}</b><em>${x.s}</em></span>`};
  const tileG=g=>`<a class="gt" href="${g.href}">${bar(g.a,g.st,g.st==='post'?g.a.w:null)}${bar(g.h,g.st,g.st==='post'?g.h.w:null)}<span class="gt-f"><b>${esc(g.lg)}</b><span class="${g.st==='in'?'lg-live':''}">${esc(g.when)}</span>${g.note?`<small>${esc(g.note)}</small>`:''}</span></a>`;
  const own=()=>{const c=(sp,t)=>{const x=SJPic.cols(sp,t);return {ab:t,c:x.bg.slice(1),c2:x.trim.slice(1)}};return [...(N.slate?.games||[]).map(g=>({k:'nba',lg:'NBA',st:'pre',when:t12(g.tip.slice(11,16)),note:'Projected',a:{...c('nba',g.away),s:Math.round(g.proj[0])},h:{...c('nba',g.home),s:Math.round(g.proj[1])},href:'#nba',at:Date.parse(g.tip+':00-05:00')})),...(w.games||[]).filter(g=>!g.played).map(g=>({k:'nfl',lg:'NFL',st:'pre',when:String(g.day||'').slice(0,3)+' '+t12(g.time),note:'Projected',a:{...c('nfl',g.away),s:Math.round(g.away_imp)},h:{...c('nfl',g.home),s:Math.round(g.home_imp)},href:'#week',at:Date.parse(g.date+'T'+g.time+':00-05:00')}))]};
  let pickB=LS.get('spb','all'),all=null;
  const draw=()=>{const e=el('spB');if(!e||!all)return;const ks=[...new Map(all.map(g=>[g.k,g.lg])).entries()],nl=all.filter(g=>g.st==='in').length;if(pickB!=='all'&&pickB!=='live'&&!ks.some(k=>k[0]===pickB)||pickB==='live'&&!nl)pickB='all';
    const L=pickB==='live'?all.filter(g=>g.st==='in'):pickB==='all'?all.filter(g=>g.big):all.filter(g=>g.k===pickB);
    e.innerHTML=tabs('League',[['all','Top games'],...(nl?[['live',`Live now ${nl}`]]:[]),...ks],pickB)+`<div class="gts">${L.slice(0,pickB==='all'?20:60).map(tileG).join('')||'<p class="pn-s">No games here right now.</p>'}</div>`;onTabs(e,k=>{pickB=k;LS.set('spb',k);draw()})};
  const count=b=>{const f=el('pxF');if(!f)return;const nl=b.filter(g=>g.st==='in').length,fin=b.filter(g=>g.st==='post').length,td=b.filter(g=>g.today);f.innerHTML=td.length?`<div class="px-n"><b>${td.length}</b><span>games today${nl?`, ${nl} live right now`:fin?`, ${fin} final`:''}</span></div>${(()=>{const c={};td.forEach(g=>c[g.lg]=(c[g.lg]||0)+1);const L=Object.entries(c).sort((a,b)=>b[1]-a[1]);return `<div class="px-lg">${L.slice(0,6).map(([k,n])=>`<span><b>${n}</b>${esc(k)}</span>`).join('')}</div>`})()}`:'<div class="px-n"><span>No games today. Next up is below.</span></div>'};
  const pull=async()=>{clearTimeout(spT);let b=[];if(C.WEB&&window.SJLeagues?.board)try{b=await SJLeagues.board()}catch(e){}
    if(!el('spB'))return;if(all){const got=new Set(b.map(g=>g.k));b.push(...all.filter(g=>g.note!=='Projected'&&!got.has(g.k)))}
    const o=own();if(!b.length){all=o.map(g=>({...g,big:1,today:new Date(g.at).toLocaleDateString('en-CA',{timeZone:'America/New_York'})===day}))}
    else{const have=new Set(b.map(g=>g.k));all=[...b,...o.filter(g=>!have.has(g.k)).map(g=>({...g,big:1}))]}
    const r={in:0,pre:1,post:2};all.sort((a,b)=>r[a.st]-r[b.st]||a.at-b.at);draw();count(all);if(C.WEB)spT=setTimeout(()=>{if(el('spB')&&!document.hidden)pull()},all.some(g=>g.st==='in')?3e4:12e4)};
  spPull=pull;pull();

  /* win chances */
  const nb=(ns&&ns.date===N.slate?.date?ns.games:[]).map(g=>({sp:'nba',a:g.inp.away.code,h:g.inp.home.code,p:g.sum.away.win,when:t12(g.tip.slice(11,16)),l:g.mkt?g.line:null})),nf=(fs&&+fs.week===+w.week?fs.games:[]).map(g=>({sp:'nfl',a:g.inp.away.code,h:g.inp.home.code,p:g.sum.away.win,when:String(g.day||'').slice(0,3)+' '+t12(g.time),l:(w.games||[]).find(x=>x.id===g.id)?.spread}));
  const W={};if(nb.length)W.nba=['NBA tonight',nb];if(nf.length)W.nfl=['NFL Week '+sw,nf];
  const wd=k=>{const e=el('spW');if(!e)return;e.innerHTML=tabs('Win chances',Object.entries(W).map(([k,v])=>[k,v[0]]),k)+`<p class="pn-s">Each side’s share of 20,000 simulated games. The line is an even game.</p>`+W[k][1].map(g=>{const A=SJPic.cols(g.sp,g.a),H=SJPic.cols(g.sp,g.h);return `<a class="wb" href="${g.sp==='nba'?'#nba-sims':'#gamesims'}"><span class="wb-n${g.p>=.5?' f':''}">${tnm(g.sp,g.a)}</span><span class="wb-b" role="img" aria-label="${tnm(g.sp,g.a)} ${pct(g.p)}, ${tnm(g.sp,g.h)} ${pct(1-g.p)}"><i style="flex:${g.p};background:${A.bg};color:${A.ink}">${g.p>.13?pct(g.p):''}</i><i style="flex:${1-g.p};background:${H.bg};color:${H.ink}">${g.p<.87?pct(1-g.p):''}</i></span><span class="wb-n${g.p<.5?' f':''}">${tnm(g.sp,g.h)}</span><small>${g.when}${g.l==null?'':g.l===0?', even odds':`, odds ${esc(g.l>0?g.h:g.a)} by ${Math.abs(g.l)}`}</small></a>`}).join('')+(S.checkedAt?`<p class="lvc">Injuries checked at ${esc(S.checkedAt)}.${(()=>{const a=W[k][1].flatMap(g=>(C.alerts?C.alerts(g.sp,g.a+'@'+g.h):[]).map(n=>`${esc(n)} (${tnm(g.sp,g.a)} at ${tnm(g.sp,g.h)})`));return a.length?` Out, but still counted in these sims: ${a.join(', ')}.`:''})()}</p>`:'');onTabs(e,wd)};
  Object.keys(W).length?wd(Object.keys(W)[0]):el('spW').innerHTML='<p class="pn-s">New sims post with the next slate.</p>';

  /* offense against defense, every team */
  let D=null;try{if(C.loadSeason)await C.loadSeason(S.meta.current.season);D=S.D?.[S.meta.current.season]}catch(e){}
  if(!el('spR'))return;
  const Q={};if(N.teams)Q.nba=['NBA',Object.values(N.teams).map(t=>({t:t.abbr,o:t.ortg,d:t.drtg})),'points scored per 100 possessions','points allowed per 100 possessions'];
  if(D?.t_rows){const T={},c=D.t_cols.length;D.t_rows.forEach(r=>{const x=T[r[0]]=T[r[0]]||[0,0,0,0];x[0]+=r[7];x[1]+=r[6];x[2]+=r[7+c];x[3]+=r[6+c]});Q.nfl=['NFL',Object.entries(T).map(([t,x])=>({t,o:x[0]/x[1],d:x[2]/x[3]})),'points added per play on offense','points allowed per play on defense']}
  const rd=k=>{const e=el('spR');if(!e)return;const L=Q[k][1],ox=L.map(x=>x.o),dx=L.map(x=>x.d),a=Math.min(...ox),b=Math.max(...ox),c=Math.min(...dx),d=Math.max(...dx),mo=sum(ox)/L.length,md=sum(dx)/L.length,X=v=>6+88*(v-a)/(b-a),Y=v=>7+84*(v-c)/(d-c);
    const pts=L.map(x=>({...x,x:X(x.o),y:Y(x.d)}));for(let r=0;r<60;r++)for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const p=pts[i],q=pts[j],ax=8.6-Math.abs(p.x-q.x),ay=5.4-Math.abs(p.y-q.y);if(ax>0&&ay>0){const m=ay/2+.05,s=p.y<=q.y?1:-1;p.y-=s*m;q.y+=s*m}}
    const top=[...L].sort((p,q)=>(q.o-q.d)-(p.o-p.d));
    e.innerHTML=tabs('Power map',Object.entries(Q).map(([k,v])=>[k,v[0]+' power map']),k)+`<p class="pn-s">Right is a better offense, up is a better defense. Best overall: ${top.slice(0,3).map(x=>tnm(k,x.t)).join(', ')}.</p><div class="pm" role="img" aria-label="Offense and defense for every ${Q[k][0]} team. Best overall: ${top.slice(0,5).map(x=>tnm(k,x.t)).join(', ')}"><i class="v" style="left:${X(mo)}%"></i><i class="h" style="top:${Y(md)}%"></i><em style="right:0;top:0">Good at both</em><em style="left:0;top:0">Wins with defense</em><em style="right:0;bottom:0">Wins with offense</em><em style="left:0;bottom:0">Struggling</em>${pts.map(x=>{const c=SJPic.cols(k,x.t);return `<span title="${tnm(k,x.t)}" style="left:${x.x.toFixed(1)}%;top:${Math.max(3,Math.min(97,x.y)).toFixed(1)}%;background:${c.bg};color:${c.ink};border-color:${c.trim}">${esc(x.t)}</span>`}).join('')}</div><p class="pn-s pm-s">Measured by ${Q[k][2]} and ${Q[k][3]}.</p>`;onTabs(e,rd)};
  Object.keys(Q).length?rd(Object.keys(Q)[0]):el('spR').remove();

  /* season leaders */
  const LD={},np=(N.players||[]).filter(p=>p.gp>=(N.players.reduce((m,x)=>Math.max(m,x.gp),0)*.55));
  [['pts','Points','points a game'],['reb','Rebounds','rebounds a game'],['ast','Assists','assists a game'],['tpm','Threes','threes a game'],['blk','Blocks','blocks a game']].forEach(([k,t,u])=>{if(np.length)LD['n'+k]=['NBA '+t.toLowerCase(),[...np].sort((a,b)=>b[k]-a[k]).slice(0,10).map(p=>({j:SJPic.byId('nba',p.id,p.team,44),n:p.name,t:p.team,v:p[k].toFixed(1),x:p[k],href:'#nba-p-'+p.id})),u]});
  if(D?.p_rows){const ix=Object.fromEntries(D.p_cols.map((c,i)=>[c,i+5])),T={};D.p_rows.forEach(r=>{const x=T[r[0]]=T[r[0]]||{t:r[2],w:0};if(r[1]>=x.w){x.w=r[1];x.t=r[2]}for(const k of ['pyd','ryd','recyd','rtd','rectd','rec'])x[k]=(x[k]||0)+(r[ix[k]]||0)});
    const P=Object.entries(T).map(([id,x])=>({id,n:D.players[id]?.[0]||'',...x,td:x.rtd+x.rectd})).filter(p=>p.n);[['pyd','passing yards'],['ryd','rushing yards'],['recyd','receiving yards'],['td','touchdowns']].forEach(([k,t])=>LD['f'+k]=['NFL '+t,[...P].sort((a,b)=>b[k]-a[k]).slice(0,10).map(p=>({j:SJPic.byId('nfl',p.id,p.t,44),n:p.n,t:p.t,v:Math.round(p[k]).toLocaleString(),x:p[k],href:'#p-'+p.id})),k==='td'?'rushing and receiving touchdowns':t+' this season'])}
  const ld=k=>{const e=el('spL');if(!e)return;const[,L,u]=LD[k],f=L[0];e.innerHTML=tabs('Season leaders',Object.entries(LD).map(([k,v])=>[k,v[0]]),k)+`<div class="ld"><a class="ld-1" href="${f.href}"><span class="ld-j" id="ldJ">${f.j.replace(/width="44" height="44"/,'width="150" height="150"')}</span><span><b>${esc(f.n)}</b><strong>${f.v}</strong><small>${u}, ${esc(f.t)}</small></span><small class="ld-c"></small></a><ol start="2">${L.slice(1).map((p,i)=>`<li><a href="${p.href}"><em>${i+2}</em>${p.j}<span><b>${esc(p.n)}</b><small>${esc(p.t)}</small></span><i><i style="width:${(100*p.x/f.x).toFixed(1)}%"></i></i><strong>${p.v}</strong></a></li>`).join('')}</ol></div>`;onTabs(e,ld);
    const nba=k[0]==='n',id=f.href.replace(/^#(nba-)?p-/,''),x=nba?id:SJPic.espn('nfl',id);if(x)SJPic.find(nba?'nba':'nfl',x).then(v=>{const j=document.getElementById('ldJ');if(!v||!j||!j.closest('a').textContent.includes(f.n))return;const i=new Image();i.alt='';i.onload=()=>{j.replaceChildren(i);j.classList.add('ph');j.closest('a').querySelector('.ld-c').textContent=`Photo: ${v.a}, ${v.l}, Commons`};i.src=v.u}).catch(()=>0)};
  Object.keys(LD).length?ld(LD.npts?'npts':Object.keys(LD)[0]):el('spL').closest('.sx').remove();

  /* injuries and headlines */
  const none=t=>`<h3>${t}</h3><p class="pn-s">${C.WEB?'Couldn’t load these right now. They’ll show on your next refresh.':'These load live on statjawn.com.'}</p>`;
  if(C.WEB&&SJLeagues.hurt)SJLeagues.hurt().then(a=>{const e=el('spI');if(e)e.innerHTML=`<h3>Latest injury updates</h3>${a.map(i=>`<div class="ij"><span class="lg-st ${/out|injured|suspen/i.test(i.st)?'dn':'q'}">${esc(i.st)}</span><span><b>${esc(i.n)}</b><small>${esc(i.k)}, ${esc(i.team)}${i.what?', '+esc(i.what):''}</small></span><small>${esc(i.w)}</small></div>`).join('')}`}).catch(()=>{const e=el('spI');if(e)e.innerHTML=none('Latest injury updates')});else el('spI').innerHTML=none('Latest injury updates');
  if(C.WEB&&SJLeagues.heads)SJLeagues.heads().then(a=>{const e=el('spN');if(e)e.innerHTML=`<h3>Headlines</h3>${a.map(x=>`<div class="hl"><a href="${esc(x.u)}" target="_blank" rel="noopener"><em>${esc(x.k)}</em>${esc(x.t)}</a><small>via ESPN · ${esc(x.w)}</small></div>`).join('')}`}).catch(()=>{const e=el('spN');if(e)e.innerHTML=none('Headlines')});else el('spN').innerHTML=none('Headlines');
}

/* ---------- music ---------- */
const MTABS=[['all','All genres','topsongs',100,0],['hiphop','Hip-hop','topsongs',100,18],['rnb','R&B','topsongs',100,15],['pop','Pop','topsongs',100,14],['country','Country','topsongs',100,6],['rock','Rock','topsongs',100,21],['latin','Latin','topsongs',100,12],['albums','Albums','topalbums',100,0]];
const GN1=[[18,'Hip-hop'],[15,'R&B'],[14,'Pop'],[6,'Country'],[21,'Rock'],[12,'Latin'],[17,'Dance'],[22,'Gospel']];
const art=(x,n)=>esc(x.img.replace(/\/\d+x\d+bb/,`/${n}x${n}bb`)),APB='<a class="apb" href="https://music.apple.com/us/new/top-charts" target="_blank" rel="noopener"><img src="https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us" alt="Listen on Apple Music"></a>';
async function music(M){
  const tab=MTABS.find(t=>t[0]===LS.get('mtab','all'))||MTABS[0],alb=tab[2]==='topalbums',unit=alb?'albums':'songs';
  M.innerHTML=page('music','Music','What America is buying right now, from the live iTunes charts.',`<div class="pod">${'<span></span>'.repeat(3)}</div>`,`
    <div class="px-bar">${tabs('Chart',MTABS.map(t=>[t[0],esc(t[1])]),tab[0])}${APB}</div>
    <div id="muS">${sk(240)}</div>
    ${sx('music',alb?'Top 100 albums':tab[0]==='all'?'Top 100 songs':'Top 100 '+esc(tab[1]),'','',`<div id="muList">${sk(500)}</div>`)}
    ${sx('music','No. 1 in every genre','','',`<div class="g1" id="muG">${sk(180)}</div>`)}
    <p class="hb-note">iTunes Store charts (US) rank by purchases. Streaming charts like Spotify and Billboard need paid access, so they aren’t here yet.</p>`);
  onTabs(M.querySelector('.px-bar'),k=>{LS.set('mtab',k);music(M)});
  Promise.all(GN1.map(([g,n])=>itunes('topsongs',10,g).then(s=>({n,s:s[0]})).catch(()=>null))).then(a=>{const e=$('#muG');if(!e)return;a=a.filter(x=>x&&x.s);if(!a.length){e.closest('.sx').remove();return}e.innerHTML=a.map(x=>`<a href="${esc(x.s.url)}" target="_blank" rel="noopener"><img src="${art(x.s,300)}" alt="" loading="lazy"><em>${x.n}</em><b>${esc(x.s.name)}</b><small>${esc(x.s.artist)}</small></a>`).join('')});
  let s;try{s=await itunes(tab[2],tab[3],tab[4]);if(!s.length)throw 0}catch(e){if($('#muList')){$('#muS').innerHTML='';$('#pxF').innerHTML='';$('#muList').innerHTML=offline('music')}return}
  if(!$('#muList')||LS.get('mtab','all')!==tab[0])return;
  const key='msnap_'+tab[0],snap=LS.get(key,null),now=Date.now(),prev=snap&&now-snap.t>=36e5?snap:null;
  if(!snap||now-snap.t>12*36e5)LS.set(key,{t:now,r:Object.fromEntries(s.map(x=>[x.id,x.rank])),prev:snap?.r?{t:snap.t,r:snap.r}:null});
  const base=prev||(snap?.prev||null),mv=x=>{if(!base)return '';const r=base.r[x.id];if(r==null)return '<span class="mvx new">New</span>';const d=r-x.rank;return d>0?`<span class="mvx up">Up ${d}</span>`:d<0?`<span class="mvx dn">Down ${-d}</span>`:''};
  $('#pxF').innerHTML=`<div class="pod">${[1,0,2].map(i=>s[i]).filter(Boolean).map(x=>`<a class="p${x.rank}" href="${esc(x.url)}" target="_blank" rel="noopener"><img src="${art(x,x.rank===1?500:360)}" alt="Cover of ${esc(x.name)}"><em>${x.rank}</em><b>${esc(x.name)}</b><small>${esc(x.artist)}</small></a>`).join('')}</div>`;
  const yr=+etDate().slice(0,4),Y=s.filter(x=>x.date).map(x=>({x,y:+x.date.slice(0,4)})),E=[['Before 1980',0,1979],['1980s',1980,1989],['1990s',1990,1999],['2000s',2000,2009],['2010s',2010,2019],[`2020 to ${yr-1}`,2020,yr-1],[String(yr),yr,yr+1]].map(([n,a,b])=>({n,L:Y.filter(q=>q.y>=a&&q.y<=b)})),em=Math.max(1,...E.map(e=>e.L.length));
  const prim=a=>a.split(/,| & | feat\.? | x /i)[0].trim(),cnt={};s.forEach(x=>{const a=prim(x.artist);(cnt[a]=cnt[a]||[]).push(x)});const top=Object.entries(cnt).filter(a=>a[1].length>1).sort((a,b)=>b[1].length-a[1].length||a[1][0].rank-b[1][0].rank).slice(0,6);
  const old=[...Y].sort((a,b)=>a.y-b.y).filter(q=>yr-q.y>=15).slice(0,6),fresh=s.filter(x=>x.date&&now-Date.parse(x.date)<30*864e5).length;
  $('#muS').innerHTML=`<div class="hx-3"><div class="pn"><h3>When these ${unit} came out</h3><p class="pn-s">${fresh} of ${s.length} are less than a month old.</p><div class="dc" role="img" aria-label="${E.map(e=>e.n+': '+e.L.length).join(', ')}">${E.map(e=>`<span><b>${e.L.length}</b><i style="height:${Math.max(2,100*e.L.length/em)}%"></i><small>${e.n}</small></span>`).join('')}</div></div>
    <div class="pn"><h3>Most ${unit} on the chart</h3><p class="pn-s">Lead artists with more than one.</p>${top.map(([a,L])=>`<div class="ar"><img src="${art(L[0],120)}" alt=""><span><b>${esc(a)}</b><small>Best: ${esc(L[0].name)}, #${L[0].rank}</small></span><strong>${L.length}</strong></div>`).join('')||'<p class="pn-s">Everyone on this chart has just one.</p>'}</div>
    <div class="pn"><h3>Oldies still selling</h3><p class="pn-s">On the chart 15 or more years after release.</p>${old.map(q=>`<a class="ar" href="${esc(q.x.url)}" target="_blank" rel="noopener"><img src="${art(q.x,120)}" alt=""><span><b>${esc(q.x.name)}</b><small>${esc(q.x.artist)}, #${q.x.rank}</small></span><strong>${q.y}</strong></a>`).join('')||'<p class="pn-s">Nothing that old here today.</p>'}</div></div>`;
  const hd=M.querySelectorAll('.sx-h h2')[0];if(hd&&s.length<100)hd.textContent=hd.textContent.replace('Top 100','Top '+s.length);
  const li=x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener"><em>${x.rank}</em><img src="${art(x,120)}" alt="" loading="lazy"><span><b>${esc(x.name)}</b><small>${esc(x.artist)}</small></span><span class="ch-r">${mv(x)}<small>${esc(x.genre)}${x.date?', '+x.date.slice(0,4):''}</small></span></a></li>`;
  const full=n=>{$('#muList').innerHTML=`<ol class="ch" start="4">${s.slice(3,n).map(li).join('')}</ol>${n<s.length?`<button type="button" class="px-more" id="muAll">Show all ${s.length}</button>`:''}<p class="hb-note">${base?`Moves compared with the chart ${esc(ago(base.t))}.`:'Come back later and you’ll see how far each one moved since this visit.'}</p>`;const b=$('#muAll');if(b)b.onclick=()=>full(s.length)};full(33);
}

/* ---------- culture ---------- */
async function culture(M){
  M.innerHTML=page('culture','Culture','What America is looking up, watching and buying.',sk(170),`
    ${sx('culture','What everyone’s looking up','','',`<div id="cuWiki">${sk(420)}</div>`)}
    ${sx('culture','Prime time tonight','','',`<div id="cuNow">${sk(300)}</div>`)}
    ${sx('culture','What people are buying to watch','','',`<div class="hx-2 ev2"><div class="pn" id="cuMov">${sk(300)}</div><div class="pn" id="cuTv">${sk(300)}</div></div>`)}
    <p class="hb-note">Wikipedia counts every page view, including people who left in a few seconds. TV listings via <a href="https://www.tvmaze.com" target="_blank" rel="noopener">TVmaze</a>. Box office grosses and streaming top 10s need paid data, so they aren’t here yet.</p>`);
  wiki().then(async r=>{const ymd=d=>d.toISOString().slice(0,10).replace(/-/g,''),end=r.d,st=new Date(+end-29*864e5),a=r.a.slice(0,15),day=end.toLocaleDateString('en-US',{weekday:'long',timeZone:'UTC'});
    const V=await Promise.all(a.map(x=>J(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/${encodeURIComponent(decodeURIComponent(x.slug))}/daily/${ymd(st)}00/${ymd(end)}00`,36e5).then(j=>j.items.map(i=>i.views)).catch(()=>null)));
    const L=a.map((x,i)=>{const v=V[i];let k=null;if(v&&v.length>=10){const b=[...v.slice(0,-3)].sort((p,q)=>p-q);k=v[v.length-1]/(b[b.length>>1]||1)}return {...x,i:i+1,h:v&&v.length>1?v:null,k}}),kt=k=>k==null?'New page':k>=100?'100x usual or more':k>=1.5?`${k>=10?Math.round(k):k.toFixed(1)}x usual`:'About usual';
    const f=$('#pxF'),e=$('#cuWiki');if(!f||!e)return;const t=L[0];f.innerHTML=`<a class="cfx" href="${wkURL(t.slug)}" target="_blank" rel="noopener"><small>Most read ${esc(day)}</small><b>${esc(t.t)}</b><span><strong>${K(t.v)}</strong> reads${t.k?`, ${t.k>=1.5?(t.k>=100?'over 100':t.k>=10?Math.round(t.k):t.k.toFixed(1))+' times its usual':'about its usual'}`:''}</span>${t.h?area(t.h,34,'currentColor'):''}</a>`;
    const mx=L[0].v,dr=k=>{const Z=k==='jump'?L.filter(x=>x.k!=null).sort((p,q)=>q.k-p.k):L;e.innerHTML=tabs('Order',[['read','Most read'],['jump','Biggest jump']],k)+`<p class="pn-s">${k==='jump'?`${esc(day)}’s reads against a normal day for that page.`:`Reads on ${esc(day)}, with the last 30 days beside each one.`}</p><ol class="wl">${Z.map((x,i)=>`<li><a href="${wkURL(x.slug)}" target="_blank" rel="noopener"><em>${i+1}</em><span class="wl-n"><b>${esc(x.t)}</b><i><i style="width:${(100*x.v/mx).toFixed(1)}%"></i></i></span><span class="wl-s">${x.h?area(x.h,30):''}</span><span class="wl-v"><strong>${k==='jump'?(x.k>=100?'100+':x.k>=10?Math.round(x.k):x.k.toFixed(1))+'x':K(x.v)}</strong><small>${k==='jump'?K(x.v)+' reads':kt(x.k)}</small></span></a></li>`).join('')}</ol>`;onTabs(e,dr)};dr('read')}).catch(()=>{const e=$('#cuWiki');if(e){e.innerHTML=offline('culture');$('#pxF').innerHTML=''}});
  const it=(id,kind,t)=>itunes(kind,50).then(s=>{const el=$(id);if(!el)return;const gc={};s.forEach(x=>{const k=x.genre||'Other';gc[k]=(gc[k]||0)+1});const G=Object.entries(gc).sort((a,b)=>b[1]-a[1]).slice(0,5),rest=s.length-sum(G.map(g=>g[1]));
    el.innerHTML=`<h3>${t}</h3><p class="pn-s">iTunes Store, US</p><ol class="mvl">${s.slice(0,10).map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener"><em>${x.rank}</em><span><b>${esc(x.name)}</b><small>${esc(x.genre)}${x.date?', '+x.date.slice(0,4):''}</small></span></a></li>`).join('')}</ol><div class="gn"><h3>Top ${s.length} by genre</h3><div class="gn-b" aria-hidden="true">${G.map((x,i)=>`<i style="flex:${x[1]};opacity:${1-i*.17}"></i>`).join('')}${rest?`<i style="flex:${rest};background:var(--line2)"></i>`:''}</div><p>${G.map((x,i)=>`<span><i style="opacity:${1-i*.17}"></i>${esc(x[0])} <b>${x[1]}</b></span>`).join('')}</p></div>`}).catch(()=>{const el=$(id);if(el)el.innerHTML=offline('culture')});
  it('#cuMov','topmovies','Top movies');it('#cuTv','toptvseasons','Top TV seasons');
  tvTonight().then(a=>{const el=$('#cuNow');if(!el)return;if(!a.length){el.innerHTML='<p class="pn-s">No prime-time network shows listed for tonight.</p>';return}
    const BIG=['ABC','CBS','NBC','FOX','The CW','PBS'],by={};a.forEach(x=>(by[x.net]=by[x.net]||[]).push(x));const nets=Object.keys(by).sort((p,q)=>(BIG.indexOf(p)+1||99)-(BIG.indexOf(q)+1||99)||by[q].length-by[p].length||(p<q?-1:1)),mn=t=>{const[h,m]=t.split(':').map(Number);return (h-20)*60+m},pr=a.filter(x=>x.prem).length;
    const dr=all=>{el.innerHTML=`<p class="pn-s">${a.length} shows from 8 to 11 PM Eastern${pr?`, ${pr} season premiere${pr===1?'':'s'}, marked in color`:''}.</p><div class="tg-w" tabindex="0" role="region" aria-label="TV guide"><div class="tg"><div class="tg-r tg-h"><b></b><div>${[8,8.5,9,9.5,10,10.5].map(h=>`<span>${Math.floor(h)}:${h%1?'30':'00'}</span>`).join('')}</div></div>${nets.slice(0,all?99:10).map(n=>`<div class="tg-r"><b>${esc(n)}</b><div>${by[n].sort((x,y)=>mn(x.t)-mn(y.t)).map((x,i,A)=>{const s=mn(x.t),nx=A[i+1]?mn(A[i+1].t):180,e=Math.min(180,nx,s+(x.r||60));return `<a class="${x.prem?'pr':''}" style="left:${s/1.8}%;width:${Math.max(6,(e-s)/1.8)}%" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.show)}, ${t12(x.t)}"><b>${esc(x.show)}</b><small>${t12(x.t)}${x.prem?', season premiere':x.s&&x.ep?`, S${x.s} E${x.ep}`:''}</small></a>`}).join('')}</div></div>`).join('')}</div></div>${!all&&nets.length>10?`<button type="button" class="px-more" id="tgA">Show all ${nets.length} channels</button>`:''}`;const b=$('#tgA');if(b)b.onclick=()=>dr(1)};dr(0)}).catch(()=>{const el=$('#cuNow');if(el)el.innerHTML=offline('culture')});
}

/* ---------- markets ---------- */
const MT=[['movers','Today'],...TAGS];
const calls=()=>LS.get('calls',[]);
let mkTimer=0;
const db=(x,ch)=>{const b=x,a=Math.min(1,Math.max(0,b-ch)),c=ch>0?'up':'dn';return `<span class="mk-t" role="img" aria-label="${pc(a)} before, ${pc(b)} now"><i class="ln ${c}" style="left:${100*Math.min(a,b)}%;width:${100*Math.abs(a-b)}%"></i><i class="o" style="left:${100*a}%"></i><i class="u ${c}" style="left:${100*b}%"></i></span>`};
async function markets(M,quiet){
  const tab=MT.find(t=>t[0]===LS.get('mkt','movers'))||MT[0];
  if(!quiet)M.innerHTML=page('markets','Markets','What real money says will happen next. Make your own calls and we’ll keep score.',sk(170),`
    <section class="hb-calls" id="mkCalls"></section><div class="px-bar">${tabs('Topic',MT.map(t=>[t[0],esc(t[1])]),tab[0])}</div><div id="mkList">${sk(500)}</div>
    <p class="hb-note">Odds are Polymarket prices: what traders pay for a share that pays $1 if it happens, so 30¢ reads as a 30% chance. Stat Jawn doesn’t take bets or place trades, and this is research, not advice. Your calls are saved in this browser only.</p>`);
  const pb=M.querySelector('.px-bar');if(pb)onTabs(pb,k=>{LS.set('mkt',k);markets(M)});
  if(!quiet)renderCalls();
  let evs;try{evs=tab[0]==='movers'?await pmAll():await pmTag(tab[0])}catch(e){const el=$('#mkList');if(el&&!quiet){el.innerHTML=offline('markets');$('#pxF').innerHTML=''}return}
  const el=$('#mkList');if(!el||LS.get('mkt','movers')!==tab[0])return;
  const mv=movers(evs),lead=mv.list[0],title=x=>x.e.multi?`${esc(x.e.title)}: ${esc(x.r.label)}`:esc(x.e.title);
  if(lead){const a=Math.min(1,Math.max(0,lead.r.p-lead.ch));$('#pxF').innerHTML=`<a class="cfx mf" href="${pmURL(lead.e)}" target="_blank" rel="noopener"><small>Biggest move in ${mv.span}</small><b>${title(lead)}</b><span class="mf-n"><s>${pc(a)}</s><strong>${pc(lead.r.p)}</strong></span><span id="mfH"></span></a>`;
    if(lead.r.tok)J(`https://clob.polymarket.com/prices-history?market=${encodeURIComponent(lead.r.tok)}&interval=1w&fidelity=180`,3e5).then(j=>{const h=(j.history||[]).map(x=>+x.p).filter(x=>x>=0),e=$('#mfH');if(e&&h.length>5){e.innerHTML=area(h,30,'currentColor')+'<small>Odds over the last 7 days</small>'}}).catch(()=>0)}else $('#pxF').innerHTML='';
  if(tab[0]==='movers'){const seen=new Set(),flat=evs.flatMap(e=>(e.multi?e.rows:e.rows.slice(0,1)).map(r=>({e,r}))),flip=evs.filter(e=>!e.multi&&e.rows[0]&&Math.abs(e.rows[0].p-.5)<=.08).concat(evs.filter(e=>e.multi&&e.rows.length>1&&e.rows[0].p-e.rows[1].p<=.06&&e.rows[0].p>.15)).sort((a,b)=>b.vol-a.vol).slice(0,6);
    const now=Date.now(),soon=evs.filter(e=>e.end&&Date.parse(e.end)>now&&Date.parse(e.end)<now+14*864e5).sort((a,b)=>Date.parse(a.end)-Date.parse(b.end)).slice(0,6);
    el.innerHTML=`${sx('markets','On the move','','',`<div class="pn"><p class="pn-s">Biggest changes in ${mv.span}. Hollow is before, solid is now.</p>${mv.list.map(x=>`<div class="mk mkc"><span><b>${ext(pmURL(x.e),esc(x.e.multi?x.r.label:x.e.title))}</b><small>${x.e.multi?esc(x.e.title)+', ':''}${esc(x.e.tag||'')}</small></span>${db(x.r.p,x.ch)}<span class="mk-v"><b>${pc(x.r.p)}</b><small class="${x.ch>0?'up':'dn'}">${pts(x.ch)}</small></span>${callBtn(x.e,x.r)}</div>`).join('')||'<p class="pn-s">No big moves right now.</p>'}</div>`)}
     ${flip.length||soon.length?sx('markets','Worth a look','','',`<div class="hx-2 ev2">${flip.length?`<div class="pn"><h3>Too close to call</h3><p class="pn-s">Traders are split.</p>${flip.map(e=>{const r=e.rows,p=r[0].p,q=r[1]?.p??1-p;return `<div class="tc2"><b>${ext(pmURL(e),esc(e.title))}</b><span class="wb-b" aria-hidden="true"><i style="flex:${p};background:var(--sc);color:var(--on)">${pc(p)}</i><i style="flex:${q};background:var(--panel2);color:var(--ink)">${pc(q)}</i></span><small><span>${esc(r[0].label)}</span><span>${esc(r[1]?.label||'No')}</span></small></div>`}).join('')}</div>`:''}${soon.length?`<div class="pn"><h3>Answer coming soon</h3><p class="pn-s">Set to end in the next two weeks.</p>${soon.map(e=>{const d=Math.max(0,Math.ceil((Date.parse(e.end)-now)/864e5));return `<div class="so"><strong>${d<=1?'1 day':d+' days'}</strong><span><b>${ext(pmURL(e),esc(e.title))}</b><small>${esc(e.rows[0].label)} ${pc(e.rows[0].p)}</small></span>${callBtn(e,e.rows[0])}</div>`}).join('')}</div>`:''}</div>`):''}
     ${sx('markets','Most traded today','','',`<div class="hb-evs">${[...evs].sort((a,b)=>b.vol-a.vol).slice(0,9).map(card).join('')}</div>`)}`}
  else el.innerHTML=sx('markets',esc(tab[1]),'','',`<div class="hb-evs">${evs.map(card).join('')}</div>`);
  el.querySelectorAll('[data-call]').forEach(b=>b.onclick=()=>toggleCall(JSON.parse(b.dataset.call),M));
  clearTimeout(mkTimer);mkTimer=setTimeout(()=>{if(location.hash==='#markets'&&!document.hidden)markets(M,true)},12e4);
}
function card(e){const rows=e.rows.slice(0,e.multi?4:2);
  return `<article class="hb-ev"><header><div><h3>${ext(pmURL(e),esc(e.title))}</h3><span>$${K(e.vol)} traded today${e.end?', ends '+esc(new Date(e.end).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})):''}</span></div></header>
    ${rows.map(r=>`<div class="oc"><span class="oc-b" style="--w:${Math.max(1.5,r.p*100).toFixed(1)}%"><span>${esc(r.label)}</span><b>${pc(r.p)}</b></span>${callBtn(e,r)}</div>`).join('')}
    ${e.rows.length>rows.length?`<p class="hb-sub2">${ext(pmURL(e),`${e.rows.length-rows.length} more outcomes`)}</p>`:''}</article>`}

/* ---------- our record: what we said, what happened ---------- */
let recT;
async function record(M){
  let ix;try{ix=await J('calls/index.json')}catch(e){M.innerHTML=page('sports','Our record','Our top NFL bets, saved before kickoff, next to what happened.','','<p class="pn-s">Couldn’t load the record right now. Try a refresh.</p>');return}
  const wk=(ix.weeks||[]).filter(x=>x.graded&&x.bets_summary?.bet).sort((a,b)=>b.season-a.season||b.week-a.week);
  const T=(k,f)=>sum(wk.map(x=>x.bets_summary[k]?.[f]||0)),W=T('bet','w'),L=T('bet','l'),P=T('bet','p'),ts=T('td','scored'),tn=T('td','n'),te=T('td','expected');
  const nm=t=>tnm('nfl',t),two=g=>g.split('@');
  /* our number v the closing line: past weeks from the grader, this week live */
  const lt=x=>x.season===2026&&x.week<17,E1=wk.filter(x=>!lt(x)),L1=wk.filter(lt),cv=G=>['better','same','worse'].map(k=>sum(G.map(x=>x.bets_summary.clv?.[k]||0))),wn=G=>G.length>1?`Weeks ${G[G.length-1].week} to ${G[0].week}`:'Week '+G[0]?.week,cw=C.S.week,cl=cw&&!wk.some(x=>x.season===cw.season&&x.week===cw.week)?(cw.bets?.picks||[]).filter(p=>p.tier==='bet'&&p.now!=null):[],cd=p=>p.kind==='total'?(p.now-p.line)*(p.side==='over'?1:-1):p.line-p.now;
  const cbar=(n,[a,b,c],sub)=>{const t=a+b+c;return t?`<div class="rcd-v"><p><b>${n}</b><small>${sub}</small></p><div class="rcd-vb" role="img" aria-label="${a} better, ${b} the same, ${c} worse">${[['g',a],['s',b],['b',c]].map(([k,v])=>v?`<i class="${k}" style="flex:${v}"><b>${v}</b></i>`:'').join('')}</div></div>`:''};
  const clv=()=>{const early=cv(E1),late=cv(L1),live=[cl.filter(p=>cd(p)>0).length,cl.filter(p=>cd(p)===0).length,cl.filter(p=>cd(p)<0).length];if(!sum(early)&&!sum(late)&&!cl.length)return '';
    return sx('sports','Did we get a better number than the closing line?','','',`<div class="pn"><p class="pn-s">The closing line is the last number before kickoff, and the hardest one to beat. If we take a team at +4.5 and it closes at +3.5, we got a better number. Doing that often is an earlier sign of good picks than wins and losses.</p><p class="rcd-vk" aria-hidden="true"><span><i class="g"></i>Better</span><span><i class="s"></i>Same</span><span><i class="b"></i>Worse</span></p>${cl.length?cbar(`Week ${cw.week}, so far`,live,`Top bets posted ${esc(cl[0].posted||'early')}, against the line right now`):''}${cbar(wn(E1),early,'Posted early in the week')}${cbar(wn(L1),late,'Saved close to kickoff')}</div>`)};
  M.innerHTML=page('sports','Our record','Our top NFL bets, saved before kickoff, next to what really happened.',
    `<div class="rcd-h"><div><b>${W}</b><span>right</span></div><div><b>${L}</b><span>wrong</span></div>${P?`<div><b>${P}</b><span>${P>1?'ties':'tie'}</span></div>`:''}</div><div class="rcd-b" role="img" aria-label="${W} right, ${L} wrong, ${P} tied"><i style="flex:${W}"></i>${P?`<i class="t" style="flex:${P}"></i>`:''}<i class="l" style="flex:${L}"></i></div>`,
    `${recSw('record')}<div id="rkM">${sk(420)}</div>${clv()}${sx('sports','How we choose our bets','','',`<div class="pn"><p class="pn-s">Two kinds of bets, and how often each would have won in past seasons.</p><ul class="rcd-x">${[['Spread, 2.5 to 6 points off the odds',557,484,1],['Under when the wind is 15 mph or more, since 1999',384,290,1]].map(([n,a,b,k])=>{const p=100*a/(a+b);return `<li class="${k?'y':'n'}"><span><b>${n}</b></span><span class="rcd-xb" role="img" aria-label="${p.toFixed(0)} percent right"><i style="width:${p}%"></i></span><strong>${p.toFixed(1)}% <small>${a}‑${b}</small></strong></li>`}).join('')}</ul><p class="rcd-xk"><i></i>The line marks 52.4%, what you need to break even at normal odds.</p><p class="pn-s">Touchdowns: our top five players each week scored 69% of the time from 2023 to 2026.</p></div>`)}${sx('sports','The fine print','','',`<ul class="rcd-n"><li>${W} of ${W+L} is ${Math.round(100*W/(W+L))}%. At normal odds you need about 52% to break even.</li><li>These are our top bets. Smaller leans went ${T('lean','w')}‑${T('lean','l')}${T('lean','p')?'-'+T('lean','p'):''}, and games flagged only for a big gap with the odds went ${T('gap','w')}‑${T('gap','l')}${T('gap','p')?'-'+T('gap','p'):''}.</li><li>Want every table? <a href="#research-calls">Open the full research tracker</a>.</li></ul>`)}`);
  const say=p=>{const l=+p.line;if(p.kind==='total')return p.side==='over'?`${Math.floor(l)+1} or more total points`:`${Math.ceil(l)-1} or fewer total points`;const n=nm(p.team);if(l<0){const k=Math.floor(-l)+1;return k===1?`${n} win`:`${n} win by ${k} or more`}const k=Math.ceil(l)-1;return k>0?`${n} win, or lose by ${k} or less`:`${n} win`};
  const read=p=>{const m=String(p.score||'').match(/(\d+)\D+?(\d+)\s*$/);if(!m||!p.res)return null;const[a,h]=two(p.game),A=+m[1],H=+m[2],l=+p.line;let d,hap;
    if(p.kind==='total'){d=(A+H-l)*(p.side==='over'?1:-1);hap=`${A+H} total points`}else{const me=p.team===h?H:A,op=p.team===h?A:H;d=me-op+l;hap=me===op?`${nm(p.team)} tied`:`${nm(p.team)} ${me>op?'won':'lost'} by ${Math.abs(me-op)}`}
    return {d,hap,fin:`${nm(a)} ${A}, ${nm(h)} ${H}`}};
  const row=p=>{const r=read(p);if(!r)return '';const n=Math.abs(r.d),v=p.res==='win'?'w':p.res==='loss'?'l':'t',pt=n%1?n.toFixed(1):n,w=Math.min(50,Math.max(1.5,50*n/28));
    return `<li class="rcd ${v}"><i class="rcd-i" aria-hidden="true">${v==='w'?'✓':v==='l'?'✕':'='}</i><div class="rcd-t"><small>${two(p.game).map(nm).join(' at ')}</small><p><span>We said</span><b>${say(p)}</b></p><p><span>Happened</span><b>${r.hap}</b></p><small>Final: ${r.fin}</small>${p.clv?`<small>Closing line: ${pl(p.close,p)}. Our number was ${p.clv>0?'better':'worse'} by ${Math.abs(p.clv)}.</small>`:''}</div><div class="rcd-c" role="img" aria-label="${v==='t'?'Tie, landed right on the number':(v==='w'?'Right':'Wrong')+' by '+pt+' points'}"><span class="rcd-l"><i style="width:${v==='t'?0:w}%"></i></span><b>${v==='t'?'Tie':(v==='w'?'Right':'Wrong')+' by '+pt}</b></div></li>`};
  /* this week: every game, with the pick or a plain "no bet" */
  const w=C.S.week,nw=w&&!wk.some(x=>x.season===w.season&&x.week===w.week)?w:null,NP=nw?.bets?.picks||[],GM=nw?[...nw.games].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)):[];
  const TB=[...(nw&&NP.length?[['now','This week']]:[]),...wk.map(x=>[x.season+'-'+x.week,'Week '+x.week]),['all','All weeks']];
  const pl=(v,p)=>p.kind==='total'?v:v>0?'+'+v:v===0?'even':String(v).replace('-','−');
  const now=E=>{const top=NP.filter(p=>p.tier==='bet').length,when=g=>`${new Date(g.date+'T12:00').toLocaleDateString('en-US',{weekday:'long'})}, ${t12(g.time)}`;
    E.innerHTML=`${tabs('Week',TB,'now')}${sx('sports',`Week ${nw.week}: ${top} top bets, ${GM.length} games checked`,'#week-bets','Why we like them',`<div class="pn"><p class="pn-s">A top bet stays at the line we posted, even if the odds move. It only comes down if a starting quarterback changes. We grade them on Tuesday.</p><div class="rcd-g">${GM.map(g=>{const o={bet:0,lean:1,gap:2},L=NP.filter(p=>p.game===g.id).sort((a,b)=>o[a.tier]-o[b.tier]);return `<div><span><b>${nm(g.away)} at ${nm(g.home)}</b><small>${when(g)}${g.played?', final':''}</small></span><ul>${L.length?L.map(p=>`<li><em class="${p.tier==='bet'?'rcd-tb':''}">${{bet:'Top bet',lean:'Lean',gap:'Big gap'}[p.tier]}</em><span>${say(p)}${p.now!=null&&p.now!==p.line?`<small>Posted at ${pl(p.line,p)}, now ${pl(p.now,p)}</small>`:''}${p.tier==='bet'&&p.conf?CF.chip(p.conf.l):''}</span></li>`).join(''):`<li><em>${g.played?'Final':'No bet'}</em>${g.played?'Graded on Tuesday':'Too close to the odds'}</li>`}</ul></div>`}).join('')}</div></div>`)}`;recT='now';onTabs(E,show)};
  const show=async k=>{const E=$('#rkM');if(!E)return;if(k==='now')return now(E);const list=k==='all'?wk:wk.filter(x=>x.season+'-'+x.week===k);
    const D=(await Promise.all(list.map(x=>J('calls/'+x.file).then(c=>({x,c}),()=>null)))).filter(Boolean);if(!E.isConnected)return;
    const bets=D.flatMap(({c})=>(c.grades?.bets?.picks||[]).filter(p=>p.tier==='bet')).map(p=>({p,d:read(p)?.d??-99})).sort((a,b)=>b.d-a.d).map(o=>o.p),td=D.flatMap(({x,c})=>(c.grades?.bets?.td||[]).filter(p=>p.act!=null).map(p=>({...p,wk:x.week}))).sort((a,b)=>b.p_td-a.p_td);
    const c=r=>bets.filter(p=>p.res===r).length,cw=c('win'),cl=c('loss'),cp=c('push'),name=k==='all'?`All ${wk.length} weeks`:'Week '+list[0]?.week;
    E.innerHTML=`${tabs('Week',TB,k)}
     ${sx('sports',`${name}: ${cw} right, ${cl} wrong${cp?`, ${cp} tie${cp>1?'s':''}`:''}`,'','',`<div class="pn rcd-p"><p class="rcd-k" aria-hidden="true"><span></span><span>Points we were wrong by</span><span>Points we were right by</span></p><ul class="rcd-u">${bets.map(row).join('')}</ul></div>`)}
     ${td.length?sx('sports',`Touchdown picks: ${td.filter(p=>p.scored).length} of ${td.length} scored`,'','',`<div class="pn"><p class="pn-s">Players we gave the best chance to score. The bar is the chance we gave him. ${k==='all'?`Our chances added up to about ${Math.round(te)}, and ${ts} scored.`:''}</p><div class="rcd-d">${td.map(p=>`<div class="${p.scored?'w':'l'}"><i class="rcd-i" aria-hidden="true">${p.scored?'✓':'✕'}</i><span><b>${esc(p.name)}</b><small>${nm(p.team)}${k==='all'?', Week '+p.wk:''}</small></span><span class="rcd-q"><i style="width:${p.p_td*100}%"></i></span><em>${Math.round(p.p_td*100)}%</em><strong>${p.scored?(p.act>1?p.act+' touchdowns':'Scored'):'No touchdown'}</strong></div>`).join('')}</div></div>`):''}`;
    recT=k;onTabs(E,show)};
  if(wk.length)await show(TB.some(t=>t[0]===recT)?recT:wk[0].season+'-'+wk[0].week);else $('#rkM').innerHTML='<p class="pn-s">The first graded week shows here on Tuesday.</p>';
}

/* ---------- playoff race: what every team is playing for ---------- */
function race(M){
  const w=C.S.week,K=w?.stakes?.teams;if(!K||w.week>18){M.innerHTML=page('sports','Playoff race','The regular season is over.','','<p class="pn-s">This page comes back next season. <a href="#week">See this week’s playoff games</a>.</p>');return}
  const CF={A:'BUF MIA NE NYJ BAL CIN CLE PIT HOU IND JAX TEN DEN KC LV LAC'.split(' ')},nm=t=>tnm('nfl',t),P=v=>v>=.995&&v<1?'99%+':v>0&&v<.01?'<1%':Math.round(v*100)+'%',rc=r=>{const w=Math.floor(r[0]),t=r[0]%1?1:0;return t?`${w}‑${r[1]-w-1}‑1`:`${w}‑${r[1]-w}`};
  const G={};w.games.forEach(g=>{G[g.away]={g,o:g.home,at:1};G[g.home]={g,o:g.away}});
  const what=(t,v)=>{const up=(a,b)=>Math.abs(a-b)>=.015;if(!G[t]||G[t].g.played)return ['This week',null];
    if(v.k==='locked')return ['Playoff seed is set',null];
    if(up(v.one_w,v.one_l)&&v.one>0&&v.in===1&&Math.abs(v.one_w-v.one_l)>=Math.abs(v.div_w-v.div_l)-.001)return ['Chance at the top seed',v.one_w,v.one_l];
    if(up(v.div_w,v.div_l)&&v.div<1&&(v.in===1||v.div_w-v.div_l>=v.in_w-v.in_l-.001))return ['Chance to win the division',v.div_w,v.div_l];
    if(v.in<1&&up(v.in_w,v.in_l))return ['Chance to make the playoffs',v.in_w,v.in_l];return ['Playing for a better seed',null]};
  const row=([t,v])=>{const [n,a,b]=what(t,v),g=G[t];return `<li class="rce"><a href="#team-${t}"><b>${nm(t)}</b><small>${rc(v.rec)}${g?`, ${g.g.played?'played':'plays'} ${g.at?'at ':''}${nm(g.o)}`:''}</small></a><span class="rce-q" role="img" aria-label="${P(v.in)} to make the playoffs"><i style="width:${v.in*100}%"></i></span><strong>${v.in===1?'In':P(v.in)}</strong><span class="rce-w"><small>${n}</small>${a!=null?`<span><em>Win ${P(a)}</em><em class="l">Lose ${P(b)}</em></span>`:''}</span></li>`};
  const conf=(c,n)=>{const A=Object.entries(K).filter(([t])=>CF.A.includes(t)===(c==='A')),L=A.filter(x=>x[1].k!=='out').sort((a,b)=>b[1].in-a[1].in||b[1].one-a[1].one||b[1].div-a[1].div||b[1].rec[0]-a[1].rec[0]),O=A.filter(x=>x[1].k==='out').sort((a,b)=>b[1].rec[0]-a[1].rec[0]);
    return sx('sports',n,'','',`<div class="pn"><p class="rce-k" aria-hidden="true"><span>Team</span><span>Chance to make the playoffs</span><span>What this week’s game changes</span></p><ul class="rce-u">${L.map(row).join('')}</ul>${O.length?`<p class="rce-o"><b>Out of the race</b> ${O.map(([t])=>`<a href="#team-${t}">${nm(t)}</a>`).join(', ')}</p>`:''}</div>`)};
  const a=Object.values(K),n=k=>a.filter(v=>k(v)).length;
  M.innerHTML=page('sports','Playoff race',`What every team is playing for in Week ${w.week}.`,`<div class="rcd-h"><div><b>${n(v=>v.in===1)}</b><span>are in</span></div><div><b>${n(v=>v.k==='race')}</b><span>still fighting</span></div><div><b>${n(v=>v.k==='out')}</b><span>are out</span></div></div>`,
   `${conf('A','AFC')}${conf('N','NFC')}${sx('sports','When stars sit out','','',`<div class="pn"><p class="pn-s">How often regular starters sat out or left early in the last week of the season, 2015 to 2025.</p><ul class="rcd-x rce-x">${[['Playoff seed already set',73,112],['In, with little left to gain',38,126],['Out of the race',19,753],['Still fighting for a spot',15,300]].map(([n,p,k],i)=>`<li class="${i<2?'y':'n'}"><span><b>${n}</b><small>${k} regulars</small></span><span class="rcd-xb" role="img" aria-label="${p} percent"><i style="width:${p}%"></i></span><strong>${p}%</strong></li>`).join('')}</ul><p class="pn-s">This is a last-week effect. A week earlier, regulars played about as normal no matter what their team had at stake.</p></div>`)}<p class="pn-s rce-f">We play out the rest of the season ${(w.stakes.n||20000).toLocaleString()} times using the betting lines and the NFL’s tiebreakers. “In” and “out” mean it came out that way every time. Updated with each NFL refresh.</p>`);
}

/* ---------- our NBA record: every score we posted before tip-off, next to the final ---------- */
let rnT;
const recSw=on=>`<nav class="hx-tabs rcd-sw" aria-label="Which record">${[['potd','Pick of the day'],['record','NFL bets'],['record-nba','NBA scores']].map(([h,t])=>`<a href="#${h}"${h===on?' aria-current="page"':''}>${t}</a>`).join('')}</nav>`;
async function recordNBA(M){
  const H='Our NBA record',P0='Every NBA score we post, saved before tip-off, next to the final.';
  M.innerHTML=page('sports',H,P0,'',recSw('record-nba')+sk(420));
  try{await C.loadNBA()}catch(e){}
  if(location.hash!=='#record-nba')return;
  const R=C.S.nba?.record,D=R?.done||[];
  if(!D.length){M.innerHTML=page('sports',H,P0,'',recSw('record-nba')+'<p class="pn-s">Couldn’t load the NBA record right now. Try a refresh.</p>');return}
  const nm=t=>tnm('nba',t),two=x=>x.id.split('@'),pm=x=>x.p[1]-x.p[0],am=x=>x.s[1]-x.s[0],ok=x=>pm(x)>0===am(x)>0,N1=[...new Set(D.map(x=>x.d))].sort().reverse(),dt=(d,o)=>new Date(d+'T12:00').toLocaleDateString('en-US',o),sh=d=>dt(d,{month:'short',day:'numeric'}),W=D.filter(ok).length,L=D.length-W;
  const O=D.filter(x=>x.m[0]!=null&&x.m[0]!==0),ow=O.filter(x=>x.m[0]>0===am(x)>0).length,uw=O.filter(ok).length,avg=(A,f)=>sum(A.map(f))/A.length,um=avg(O,x=>Math.abs(pm(x)-am(x))),om=avg(O,x=>Math.abs(x.m[0]-am(x))),K=[0,1,2,3].map(i=>sum(D.map(x=>x.k[i])));
  const row=x=>{const[a,h]=two(x),v=ok(x),pk=pm(x)>0?h:a,by=Math.max(1,Math.round(Math.abs(pm(x)))),n=Math.abs(am(x)),wn=am(x)>0?h:a,ch=x.w==null?null:pk===h?x.w:1-x.w;
    return `<li class="rcd ${v?'w':'l'}"><i class="rcd-i" aria-hidden="true">${v?'✓':'✕'}</i><div class="rcd-t"><small>${nm(a)} at ${nm(h)}</small><p><span>We said</span><b>${nm(pk)} by ${by}</b></p><p><span>Happened</span><b>${nm(wn)} by ${n}</b></p><small>Final: ${nm(a)} ${x.s[0]}, ${nm(h)} ${x.s[1]}${ch!=null?`. We gave ${nm(pk)} a ${pct(ch)} chance.`:''}</small></div><div class="rcd-c" role="img" aria-label="Our pick ${v?'won':'lost'} by ${n}"><span class="rcd-l"><i style="width:${Math.min(50,Math.max(1.5,50*n/45))}%"></i></span><b>${v?'Won':'Lost'} by ${n}</b></div></li>`};
  const sg=x=>(ok(x)?1:-1)*Math.abs(am(x));
  const night=d=>{const G=D.filter(x=>x.d===d).sort((a,b)=>sg(b)-sg(a)),c=G.filter(ok).length,T=G.flatMap(x=>x.t).sort((a,b)=>b[3]-a[3]).slice(0,8),mx=Math.max(...T.flatMap(p=>[p[3],p[4]]),1);
    return `${sx('sports',`${dt(d,{weekday:'long',month:'long',day:'numeric'})}: ${c} of ${G.length} right`,'','',`<div class="pn rcd-p"><p class="rcd-k" aria-hidden="true"><span></span><span>Points our pick lost by</span><span>Points our pick won by</span></p><ul class="rcd-u">${G.map(row).join('')}</ul></div>`)}
    ${T.length?sx('sports','Top players that night','','',`<div class="pn"><p class="rcd-vk" aria-hidden="true"><span><i class="s"></i>We said</span><span><i class="g"></i>He scored</span></p><p class="pn-s">FanDuel points. These are the players we projected highest.</p><div class="rcd-pl">${T.map(p=>`<a href="#nba-p-${p[0]}"><span><b>${esc(p[1])}</b><small>${nm(p[2])}</small></span><span class="rcd-pb" role="img" aria-label="We said ${p[3].toFixed(0)}, he scored ${p[4].toFixed(0)}"><span><i class="s" style="width:${100*p[3]/mx}%"></i><em>${p[3].toFixed(0)}</em></span><span><i class="g" style="width:${100*Math.max(0,p[4])/mx}%"></i><em>${p[4].toFixed(0)}</em></span></span></a>`).join('')}</div></div>`):''}`};
  const all=()=>sx('sports',`All ${N1.length} nights: ${W} right, ${L} wrong`,'','',`<div class="pn"><p class="pn-s">One square per game. Pick a night to see its games.</p><div class="rcd-nt">${N1.map(d=>{const G=D.filter(x=>x.d===d).sort((a,b)=>ok(b)-ok(a)),c=G.filter(ok).length;return `<button type="button" data-n="${d}"><b>${sh(d)}</b><span aria-hidden="true">${G.map(x=>`<i class="${ok(x)?'w':'l'}">${ok(x)?'✓':'✕'}</i>`).join('')}</span><small>${c} of ${G.length}</small></button>`}).join('')}</div></div>`);
  const B=[[.5,.6],[.6,.7],[.7,.8],[.8,1.01]].map(([a,b])=>{const G=D.filter(x=>x.w!=null).map(x=>({c:Math.max(x.w,1-x.w),r:x.w>.5===am(x)>0})).filter(x=>x.c>=a&&x.c<b);return {a,b,n:G.length,say:G.length?avg(G,x=>x.c):0,did:G.length?avg(G,x=>x.r?1:0):0}}).filter(x=>x.n);
  const show=k=>{const E=$('#rnM');if(!E)return;if(k!=='all'&&!N1.includes(k))k=N1[0];rnT=k;const S5=N1.slice(0,5);if(k!=='all'&&!S5.includes(k))S5.push(k);
    E.innerHTML=tabs('Night',[...S5.map(d=>[d,sh(d)]),['all','All nights']],k)+(k==='all'?all():night(k));onTabs(E,show);E.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{show(b.dataset.n);E.querySelector('[aria-pressed=true]')?.focus()})};
  const bar=(n,v,s,c)=>`<div class="rcd-v"><p><b>${n}</b><small>${s}</small></p><div class="rcd-ms"><i class="${c}" style="width:${100*v/Math.max(um,om)*.8}%"></i><b>${v.toFixed(1)}</b></div></div>`,wt=(R.wait||[]).length;
  M.innerHTML=page('sports',H,P0,`<div class="rcd-h"><div><b>${W}</b><span>winners right</span></div><div><b>${L}</b><span>wrong</span></div></div><div class="rcd-b" role="img" aria-label="${W} right, ${L} wrong"><i style="flex:${W}"></i><i class="l" style="flex:${L}"></i></div>`,
   `${recSw('record-nba')}<div id="rnM"></div>
   ${sx('sports','Us against the odds','','',`<div class="pn"><p class="pn-s">How many points each one missed the final margin by, on average. Shorter is better.</p>${bar('Stat Jawn',um,`Picked ${uw} of ${O.length} winners`,'g')}${bar('The betting odds',om,`Picked ${ow} of ${O.length} winners`,'s')}</div>`)}
   ${sx('sports','When we give a team a 70% chance, does it win 70% of the time?','','',`<div class="pn"><p class="pn-s">The bar is how often our pick won. The line marks the chance we gave it, on average. The closer they are, the better.</p><ul class="rcd-x rcd-cb">${B.map(x=>`<li class="y"><span><b>${x.a===.8?'80% or more':`${Math.round(x.a*100)} to ${Math.round(x.b*100)-(x.b<1?1:0)}%`}</b><small>${x.n} games</small></span><span class="rcd-xb" role="img" aria-label="We said ${Math.round(x.say*100)} percent, it won ${Math.round(x.did*100)} percent"><i style="width:${100*x.did}%"></i><u style="left:${100*x.say}%"></u></span><strong>${Math.round(100*x.did)}% <small>won</small></strong></li>`).join('')}</ul></div>`)}
   ${sx('sports','Player points','','',`<div class="pn rcd-pp"><div><b>${(K[1]/K[0]).toFixed(1)}</b><span>FanDuel points off on a typical player</span></div><div><b>${Math.round(100*K[2]/K[0])}%</b><span>landed within 10 points of our number</span></div><p class="pn-s">${K[0].toLocaleString()} projections for players we expected to play 20 minutes or more. ${K[3]} more didn’t play and aren’t counted.</p></div>`)}
   ${sx('sports','The fine print','','',`<ul class="rcd-n"><li>Every game we’ve posted since ${dt(N1[N1.length-1],{month:'long',day:'numeric'})} is here, wins and losses. Numbers lock at tip-off and never change after that.</li><li>Games are graded the next morning.${wt?` ${wt} game${wt>1?'s are':' is'} waiting for a final box score.`:''} It’s research, not advice.</li></ul>`)}`);
  show(rnT||N1[0]);
}

/* ---------- pick of the day: one a day, chosen and locked by nba_build.py ("potd" in nba.json), graded the next morning ---------- */
let pdOff=null;
const CF=window.SJCf,pdDay=(d,o={weekday:'long',month:'long',day:'numeric'})=>new Date(d+'T12:00').toLocaleDateString('en-US',o);
const pdSay=x=>{if(x.sp==='nba')return `This is a pick to win the game, not to cover the spread.`;if(x.k==='total')return `${Math.ceil(x.ln)-1} or fewer total points wins it.`;const l=x.ln,n=esc(x.nm);return l>0?`Wins if the ${n} win, or lose by ${Math.ceil(l)-1||'less than 1'}${Math.ceil(l)-1>1?' or less':''}.`:l<0?`Wins if the ${n} win by ${Math.floor(-l)+1} or more.`:`Wins if the ${n} win.`};
const pdL=x=>x.sp==='nba'?CF.win(x.w):x.l;
const pdProof=x=>x.sp==='nba'?'In past seasons, picks like this won 72% of the time.':{3:'In past seasons, bets like this won 58% of the time.',2:x.k==='total'?'Since 1999, unders in this much wind have won 57% of the time.':'In past seasons, bets like this won 56% of the time.'}[x.l]||'';
const pdRec=P=>{const D=P?.done||[],n=k=>D.filter(x=>x.r===k).length;return {W:n('w'),L:n('l'),T:n('t'),D}};
/* Is the price worth it? Break-even against our chance, from the odds saved when the pick went up. We don't have spread prices, so that row starts at the usual -110. People can type their own odds; that stays on their screen and is never saved. */
document.head.insertAdjacentHTML('beforeend','<style>.pd-m{grid-column:1/-1;border-top:1px solid var(--line);padding:18px 32px 20px;background:var(--panel,transparent)}.pd-m h3{font-size:16px;margin:0 0 2px;letter-spacing:0}.pd-m ul{list-style:none;margin:0;padding:0}.pd-m li{display:grid;grid-template-columns:minmax(0,1.1fr) 150px minmax(0,1fr) minmax(0,.8fr) 116px;gap:8px 18px;align-items:center;padding:11px 0;border-bottom:1px solid var(--line)}.pd-m li:last-child{border-bottom:0}.pd-m li>span{font-size:14px;line-height:1.3}.pd-m li>span b{display:block;font-size:17px;font-variant-numeric:tabular-nums}.pd-m li>strong{font-size:14.5px;text-align:right}.pd-m li.hi>strong{color:var(--bad)}.pd-m li.ok>strong{color:var(--good)}.pd-m .pn-s{margin:6px 0 0}.pd-o{display:block}.pd-o>span{display:flex;border:1.5px solid var(--mute);border-radius:12px;overflow:hidden;height:44px;background:none}.pd-o>span:focus-within{outline:2px solid var(--good);outline-offset:2px}.pd-o button{flex:0 0 44px;width:44px;border:0;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:none;color:inherit;font:700 20px/1 inherit;cursor:pointer;padding:0;min-height:0;border-radius:0}.pd-o input{flex:1;min-width:0;border:0;background:none;color:inherit;font:inherit;font-size:17px;font-weight:700;padding:0;text-align:center;outline:0;height:100%;border-radius:0;border-left:1px solid var(--line);border-right:1px solid var(--line)}.pd-o small{display:block;font-size:13px;color:var(--mute);margin-top:4px}@media(max-width:600px){.pd-m{padding:16px 20px 18px}.pd-m li{grid-template-columns:1fr 1fr;gap:12px 14px;padding:14px 0}.pd-m li>strong{text-align:left;grid-column:1/-1;font-size:16px}}</style>');
const pdMy={},pdAm=o=>`${o>0?'+':'−'}${Math.abs(o)}`,pdBE=o=>o<0?-o/(100-o):100/(100+o),pdWin=o=>(o<0?1000/-o:o/10).toFixed(2);
const pdV=(o,c)=>{const d=c-pdBE(o);return d<=-.02?['hi','Price too high']:d<.02?['','About even']:['ok','Price looks OK']};
const pdPrice=(x,w)=>{const p=x.pr;if(!p||w==null)return '';
  const row=(k,n,o0,c,s)=>{const o=pdMy[x.d+k]??o0,[cl,v]=pdV(o,c);return `<li class="${cl}" data-k="${x.d+k}" data-c="${c}"><span><b>${n}</b><i style="font-style:normal" data-w>$10 wins $${pdWin(o)}</i></span><div class="pd-o"><span><button type="button" data-s="-5" aria-label="${n}: lower the odds by 5">−</button><input inputmode="numeric" maxlength="6" autocomplete="off" value="${pdAm(o)}" aria-label="Your odds: ${n}"><button type="button" data-s="5" aria-label="${n}: raise the odds by 5">+</button></span><small>${s}</small></div><span><b data-b>${pct(pdBE(o))}</b>needed to break even</span><span><b>${pct(c)}</b>${k==='s'&&p.sp?`our chance at ${pdAm(p.sp)}`:'our chance'}</span><strong role="status">${v}</strong></li>`};
  return `<div class="pd-m"><h3>Is the price worth it?</h3><p class="pn-s">Tap − or +, or type the odds your sportsbook gives you.</p><ul>${row('m','To win',p.ml,w,`Posted at ${pdAm(p.ml)}`)}${row('s',p.sp?`Spread, ${pdAm(p.sp)}`:'Spread, even',-110,p.cv,'Usual price −110')}</ul></div>`};
const pdStep=(o,d)=>{let n=Math.round((o+d)/5)*5;if(n>-100&&n<100)n=d>0?100+Math.max(0,n+100):-100+Math.min(0,n-100);if(n===-100)n=d>0?100:-105;return Math.max(-9995,Math.min(9995,n))};
function pdOdds(e){e.querySelectorAll('.pd-m li').forEach(li=>{const i=li.querySelector('input'),st=li.querySelector('strong');
  let o=+i.value.replace(/[−–]/,'-');
  const show=()=>{const [c,v]=pdV(o,+li.dataset.c);pdMy[li.dataset.k]=o;li.className=c;li.querySelector('[data-w]').textContent=`$10 wins $${pdWin(o)}`;li.querySelector('[data-b]').textContent=pct(pdBE(o));st.textContent=v},
    step=d=>{o=pdStep(o,d);i.value=pdAm(o);show()};
  i.oninput=()=>{const r=i.value,g=/^\s*\+/.test(r)?1:/^\s*[-−–]/.test(r)?-1:o>0?1:-1,n=+r.replace(/\D/g,'');
    if(n>=100){o=g*n;show();return}
    delete pdMy[li.dataset.k];li.className='';li.querySelector('[data-w]').textContent='$10 wins –';li.querySelector('[data-b]').textContent='–';st.textContent=n?'Odds start at 100':''};
  i.onblur=()=>{i.value=pdAm(o);show()};i.onfocus=()=>i.select();
  i.onkeydown=k=>{if(k.key==='ArrowUp'||k.key==='ArrowDown'){k.preventDefault();step(k.key==='ArrowUp'?5:-5)}};
  li.querySelectorAll('[data-s]').forEach(b=>{const d=+b.dataset.s;let t=0,held=0;const stop=()=>{clearTimeout(t);t=0};
    b.onpointerdown=()=>{held=0;stop();const go=()=>{held++;step(d*(held>12?5:1));t=setTimeout(go,90)};t=setTimeout(go,420)};
    b.onpointerup=b.onpointerleave=b.onpointercancel=stop;b.oncontextmenu=x=>x.preventDefault();
    b.onclick=()=>{stop();if(held){held=0;return}step(d)}})})}
/* Latest read on the pick, refreshed every run until tip-off. The posted pick, reasons and price check stay as posted. */
const pdLatest=x=>{const L=x.lt,b=[`our score ${esc(L.s)}`];if(L.w!=null)b.push(`${pct(L.w)} to win`);
  if(L.sp!=null)b.push(`line now ${esc(x.nm)} ${L.sp?pdAm(L.sp):'even'}${L.ml?` (${pdAm(L.ml)} to win)`:''}${L.cv!=null?`, ${pct(L.cv)} to cover`:''}`);
  return `<p class="pd-r"><b>Latest, ${esc(L.at)}:</b> ${b.join(' · ')}. Still our pick.</p>`};
function potdHTML(N,ns,o={}){
  const P=N?.potd,x=P?.now;if(!P)return '';const R=pdRec(P),day=etDate(),rec=R.W+R.L?`<b>${R.W} right, ${R.L} wrong</b>${R.T?`, ${R.T} tied`:''} so far.`:'';
  const last=[...(P.wait||[]),...R.D].sort((a,b)=>a.d<b.d?1:-1)[0];
  if(!x||x.off)return `<section class="pd pd-0"><div class="pd-b"><p class="pd-k">Pick of the day</p><h2>${x?.off?`Taken down before the game: ${esc(x.pick)}`:'No pick today'}</h2><p class="pn-s">${x?.off?'News before the game changed our number.':'Nothing on today’s schedule clears our bar.'} ${rec} <a href="#potd">See every pick</a></p></div></section>`;
  const c=SJPic.cols(x.sp,x.t||x.id.split('@')[1]),now=Date.parse(x.tip+':00-05:00')<=Date.now(),[a,h]=x.id.split('@'),l=pdL(x);
  const w=x.sp==='nba'?x.cw??x.w:null;
  const man=x.sp==='nba'?(N.players||[]).filter(p=>p.team===x.t&&p.proj&&!/^(out|doubtful)/i.test(p.inj||'')).sort((p,q)=>q.proj.fd-p.proj.fd).slice(0,1).map(p=>({e:p.id,n:p.name,j:SJPic.byId('nba',p.id,x.t,90),s:`${p.pts.toFixed(1)} points, ${p.reb.toFixed(1)} rebounds, ${p.ast.toFixed(1)} assists a game<br>Projected: <span class="nw1">FanDuel ${p.proj.fd.toFixed(1)},</span> <span class="nw1">DraftKings ${p.proj.dk.toFixed(1)}</span>`}))[0]
    :(()=>{const g=(C.S.week?.games||[]).find(g=>g.id===x.id),q=g&&(x.t===g.away?g.away_qb:g.home_qb);return q?{e:SJPic.nid(q,x.t||g.home),n:q,j:SJPic.byName(q,x.t||g.home,90),s:'Quarterback'}:null})();
  const al=!now&&C.alerts?C.alerts(x.sp,x.id):[],H=o.h1?'h2':'h2';
  return `<section class="pd" data-lg="${x.sp}" data-d="${x.d}" data-a="${esc(a)}" data-h="${esc(h)}" aria-label="Pick of the day">
   <div class="pd-a" style="background:${c.bg};color:${c.ink};--tr:${c.trim}"><span class="pd-w" aria-hidden="true">${esc(x.t||h)}</span><p class="pd-k">${x.d===day?'Pick of the day':'Our last pick of the day'}</p><${H}>${esc(x.pick)}</${H}><p class="pd-g">${x.sp==='nba'?'':`${tnm('nfl',a)} at ${tnm('nfl',h)}. `}${pdDay(x.d)}, ${t12(x.tip.slice(11,16))} ${+x.tip.slice(11,13)>11?'PM':'AM'} ET</p><p class="pd-g">${pdSay(x)}</p>
    ${man?`<figure class="ev-f pd-f" data-ph="${x.sp}|${esc(man.e||'')}"><div class="ev-j">${man.j}</div><figcaption><b>${esc(man.n)}</b><span>${man.s}</span><small></small></figcaption></figure>`:''}</div>
   <div class="pd-b"><div class="pd-c">${CF.big(l)}${w!=null?`<p><b>${pct(w)}</b> chance to win</p>`:''}</div><p class="pd-lv" hidden></p>
    ${al.length?`<p class="pd-x"><b>${al.map(n=>{const t=x.sp==='nba'&&(N.players||[]).find(p=>p.name===n)?.team;return esc(n)+(t?` (${tnm('nba',t)})`:'')}).join(', ')} ${al.length>1?'are':'is'} out.</b> That news came after we posted this.</p>`:''}
    <ul class="pd-y">${x.why.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${x.risk?`<p class="pd-r"><b>Watch:</b> ${esc(x.risk)}</p>`:''}${x.sp==='nba'&&x.lt?pdLatest(x):x.up?`<p class="pd-r"><b>Update:</b> by ${esc(x.up.at)} our score had moved to ${esc(x.up.s)}. The pick stayed the same.</p>`:''}
    <p class="pn-s pd-p">${pdProof(x)} ${rec} ${x.was?`Changed at ${esc(x.at)} from ${esc(x.was)}, after news. `:''}${o.full?'':'<a href="#potd">Every pick, and how we choose</a>'}</p></div>${x.sp==='nba'?pdPrice(x,w):''}</section>`}
function potdOn(M){const e=M.querySelector('.pd[data-lg]');if(!e)return;pdOdds(e);
  e.querySelectorAll('[data-ph]').forEach(f=>{const[sp,id]=f.dataset.ph.split('|');if(!id)return;SJPic.find(sp,id).then(v=>{if(!v||!f.isConnected)return;const i=new Image();i.alt='';i.onload=()=>{if(!f.isConnected)return;f.querySelector('.ev-j').replaceChildren(i);f.classList.add('ph');f.querySelector('small').innerHTML=SJPic.cap(v)};i.src=v.u}).catch(()=>0)});
  const D=e.dataset,x=C.S.nba?.potd?.now;
  const up=()=>{const g=window.SJLive?.get(D.lg,D.d,D.a,D.h),p=e.querySelector('.pd-lv');if(!p||!g||g.state==='pre')return;const fin=g.state==='post',m=(g.h-g.a)*(x.t===D.h?1:-1),v=x.sp==='nba'?m:x.k==='total'?x.ln-g.a-g.h:m+x.ln;
    p.hidden=false;p.className='pd-lv '+(fin?v>0?'w':v<0?'l':'':'');p.innerHTML=`${fin?'':'<span class="lv-dot"></span>'}<b>${tnm(D.lg,D.a)} ${g.a}, ${tnm(D.lg,D.h)} ${g.h}</b> <span>${fin?`Final. ${v>0?'We got it right.':v<0?'We got it wrong.':'It landed on the number, so it’s a tie.'}`:esc(g.detail||'Live')}</span>`};
  if(pdOff)removeEventListener('sjlive',pdOff);pdOff=()=>e.isConnected?up():(removeEventListener('sjlive',pdOff),pdOff=null);addEventListener('sjlive',pdOff);up()}
async function potd(M){
  const H1='Pick of the day',P0='One pick a day. We post it in the morning, say why, and keep score.';
  M.innerHTML=page('sports',H1,P0,'',recSw('potd')+sk(420));
  let ns=null;try{[,ns]=await Promise.all([C.loadNBA(),J('nbasims.json').catch(()=>null),SJPic.load()])}catch(e){}
  if(location.hash!=='#potd')return;const N=C.S.nba,P=N?.potd,R=pdRec(P);
  if(!P){M.innerHTML=page('sports',H1,P0,'',recSw('potd')+'<p class="pn-s">Couldn’t load today’s pick. Try a refresh.</p>');return}
  const L=[...(P.wait||[]).map(x=>({...x,r:'p'})),...R.D].sort((a,b)=>a.d<b.d?1:-1),T={w:['w','✓','Right'],l:['l','✕','Wrong'],t:['t','=','Tie'],p:['t','·','Final score to come'],off:['t','–','Taken down before the game']};
  const row=x=>{const[c,i,t]=T[x.r]||T.p,[a,h]=x.id.split('@');return `<li class="rcd pd-l ${c}"><i class="rcd-i" aria-hidden="true">${i}</i><div class="rcd-t"><small>${pdDay(x.d)}</small><p><b>${esc(x.pick)}</b></p><small>${x.s?`Final: ${tnm(x.sp,a)} ${x.s[0]}, ${tnm(x.sp,h)} ${x.s[1]}`:`${tnm(x.sp,a)} at ${tnm(x.sp,h)}`}</small></div><div class="pd-e">${CF.chip(pdL(x))}<strong>${t}</strong></div></li>`};
  const bar=(n,l,a,b)=>`<li class="y"><span>${CF.chip(l)}<small>${n}</small></span><span class="rcd-xb" role="img" aria-label="${Math.round(100*a/(a+b))} percent right"><i style="width:${100*a/(a+b)}%"></i></span><strong>${Math.round(100*a/(a+b))}% <small>${a.toLocaleString()}‑${b.toLocaleString()}</small></strong></li>`;
  M.innerHTML=page('sports',H1,P0,R.W+R.L?`<div class="rcd-h"><div><b>${R.W}</b><span>right</span></div><div><b>${R.L}</b><span>wrong</span></div>${R.T?`<div><b>${R.T}</b><span>tied</span></div>`:''}</div><div class="rcd-b" role="img" aria-label="${R.W} right, ${R.L} wrong"><i style="flex:${R.W}"></i><i class="l" style="flex:${R.L}"></i></div>`:`<div class="rcd-h"><div><b>Day 1</b><span>Our record starts with this one.</span></div></div>`,
   `${recSw('potd')}${potdHTML(N,ns,{full:1})}
   ${L.length?sx('sports','Every pick so far','','',`<div class="pn"><ul class="rcd-u">${L.map(row).join('')}</ul></div>`):''}
   ${sx('sports','How we choose it','','',`<ul class="rcd-n"><li>On NFL game days, it’s our top bet with the best rating, if we have one rated medium or high.</li><li>On other days, it’s the NBA winner we’re most sure about. We skip favorites of 10 points or more, because anyone can pick those.</li><li>It goes up around 7:30 AM ET and locks right then: the pick, our score, the chance and the reasons. If our score moves before the game, we say so on a separate line. We only change the pick if news before the game moves our number a lot, like a star being ruled out.</li><li>On NBA picks we also check the price. The break-even number is how often a bet has to win at those odds. If our chance is lower, the price is too high, even when the team is likely to win.</li><li>We check the final score the next morning. Right or wrong, it stays on this page.</li></ul>`)}
   ${sx('sports','What high, medium and low mean','','',`<div class="pn jc-t"><p class="pn-s">How often each kind of pick would have been right in past seasons.</p>
     <h3>NFL bets against the spread</h3><p class="pn-s">High has three things going for it: the team is at home, it should be a low-scoring game, and both regular quarterbacks are starting. Medium has two. The line across the bars is 52.4%, what it takes to break even.</p><ul class="rcd-x">${bar('2013 to 2026',3,69,50)}${bar('2013 to 2026',2,248,197)}${bar('2013 to 2026',1,240,237)}</ul>
     <h3>NBA winners</h3><p class="pn-s">High is a 70% chance or better. Medium is 60 to 69%.</p><ul class="rcd-x jc-w">${bar('2022 to 2026',3,1178,289)}${bar('2022 to 2026',2,989,458)}${bar('2022 to 2026',1,1002,857)}</ul>
     <h3>Touchdown scorers</h3><p class="pn-s">From our top 25 each week. High is a 50% chance or better. Medium is 40 to 49%.</p><ul class="rcd-x jc-w">${bar('2023 to 2026',3,337,208)}${bar('2023 to 2026',2,507,623)}${bar('2023 to 2026',1,116,255)}</ul>
     <p class="pn-s">This is research, not betting advice.</p></div>`)}`);
  potdOn(M);
}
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
H.isHub=h=>h===''||h==='home'||h==='record'||h==='record-nba'||h==='potd'||h==='race'||h==='sports'||h==='music'||h==='culture'||h==='markets';
H.page=async(h,ctx)=>{C=ctx;const M=$('#main');clearTimeout(mkTimer);clearTimeout(spT);spPull=evL=null;if(h==='sports')return sports(M);if(h==='record')return record(M);if(h==='record-nba')return recordNBA(M);if(h==='potd')return potd(M);if(h==='race')return race(M);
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
