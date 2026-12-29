/* Stat Jawn — Check My Picks (NFL). Reads week.json (S.week), gamesims.json (S.gsims) and the season file (cur()). */
(function(){
let S,store,normName,esc,TEAMS,TMAP,tn,CITY,cur,val,CI,games,plink;
const bind=c=>({S,store,normName,esc,TEAMS,TMAP,tn,CITY,cur,val,CI,games,plink}=c);
const SITES={FD:{cap:60000,label:'FanDuel'},DK:{cap:50000,label:'DraftKings'}};
const TABS=[['dfs','DFS lineups'],['props','Player props'],['lines','Game lines'],['bb','Best ball']];
const pc=v=>(v*100).toFixed(1)+'%',pc0=v=>Math.round(v*100)+'%',f1=v=>(+v).toFixed(1),money=v=>'$'+Math.round(v).toLocaleString();
const C=x=>(CITY&&CITY[x]?.[0])||x,A=x=>(CITY&&CITY[x]?.[1])||x;
const amer=o=>o>0?'+'+o:String(o);
const implied=o=>o<0?-o/(-o+100):100/(o+100);
const fair=p=>p<=0?'—':p>=1?'—':p>=.5?'−'+Math.round(100*p/(1-p)):'+'+Math.round(100*(1-p)/p);
const payout=o=>o<0?100/-o:o/100;

/* ---------- team names ---------- */
let TM=null;
function teamMap(){if(TM)return TM;TM={};const amb=new Set();
  const add=(k,c)=>{k=k.toLowerCase().trim();if(!k)return;if(TM[k]&&TM[k]!==c)amb.add(k);else TM[k]=c};
  Object.entries(TEAMS).forEach(([c,full])=>{add(c,c);add(full,c);const w=full.split(' ');add(w[w.length-1],c);add(w.slice(0,-1).join(' '),c)});
  if(TMAP)Object.entries(TMAP).forEach(([k,c])=>add(k,c));
  ['jac:JAX','wsh:WAS','kan:KC','gnb:GB','nwe:NE','nor:NO','sfo:SF','tam:TB','lvr:LV','ny giants:NYG','ny jets:NYJ','la rams:LA','la chargers:LAC','niners:SF','bucs:TB','pats:NE','commies:WAS'].forEach(s=>{const [k,c]=s.split(':');add(k,c)});
  amb.forEach(k=>delete TM[k]);return TM}
function teamsIn(txt){const m=teamMap(),low=' '+txt.toLowerCase().replace(/[^a-z0-9@ ]/g,' ').replace(/@/g,' @ ')+' ',hits=[];
  const keys=Object.keys(m).sort((a,b)=>b.length-a.length);let rest=low;
  for(const k of keys){const re=new RegExp('(^|\\s)'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=\\s)','g');let x;while((x=re.exec(rest))){hits.push({c:m[k],i:x.index});rest=rest.slice(0,x.index)+' '.repeat(x[0].length)+rest.slice(x.index+x[0].length);re.lastIndex=0}}
  hits.sort((a,b)=>a.i-b.i);const out=[];hits.forEach(h=>{if(!out.includes(h.c))out.push(h.c)});return out}

/* ---------- shared: data ---------- */
const W=()=>S.week||{};
const outSet=()=>new Set([...(W().out_names||[]),...(W().ir_names||[])].map(normName)),qSet=()=>new Set((W().q_names||[]).map(normName));
function simGames(){return S.gsims&&S.week&&+S.gsims.week!==+S.week.week?[]:S.gsims?.games||[]}
function propIndex(){if(S._pidx)return S._pidx;const all=[];simGames().forEach(g=>g.sum.props.forEach(p=>all.push({...p,g,nn:normName(p.name)})));S._pidx=all;return all}

/* find a player named somewhere inside a free-text line */
function findName(line,cands){const nl=' '+normName(line)+' ';let best=null;
  for(const c of cands){if(c.nn&&nl.includes(' '+c.nn+' ')&&(!best||c.nn.length>best.nn.length))best=c}
  if(best)return best;
  const tokens=nl.trim().split(' ');const byLast={};
  cands.forEach(c=>{const parts=c.nn.split(' ');const last=parts[parts.length-1];if(last.length<3)return;(byLast[last]=byLast[last]||[]).push(c)});
  for(let i=tokens.length-1;i>=0;i--){const L=byLast[tokens[i]];if(!L)continue;if(L.length===1)return L[0];
    const first=tokens[i-1];const f=first&&L.filter(c=>c.nn.split(' ')[0][0]===first[0]);if(f&&f.length===1)return f[0];
    return {ambiguous:L}}
  const byFirst={};cands.forEach(c=>{const f=c.nn.split(' ')[0];if(f.length>=4)(byFirst[f]=byFirst[f]||[]).push(c)});
  for(const t of tokens){const F=byFirst[t];if(F&&F.length===1)return F[0]}
  return null}

/* ---------- CSV ---------- */
function parseCSV(t){const rows=[];let row=[],cell='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch}
    else if(ch==='"')q=true;else if(ch===','){row.push(cell);cell=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=ch}
  if(cell!==''||row.length){row.push(cell);rows.push(row)}return rows}

/* =====================================================================
   DFS
   ===================================================================== */
const SLOT=/^(QB|RB|WR|TE|FLEX|DST|DEF|D)\d?$/i;
function poolIndex(){if(S._dfsIdx)return S._dfsIdx;const I={FD:{id:{},nm:{}},DK:{id:{},nm:{}}};
  for(const s of ['FD','DK'])(W().pool?.[s]||[]).forEach(p=>{I[s].id[String(p.id)]=p;const k=normName(p.name);I[s].nm[k]=I[s].nm[k]||p;
    if(p.pos==='DST'||p.pos==='D'||p.pos==='DEF'){[p.team,p.team+' dst',p.team+' d',p.team+' def',TEAMS[p.team],(TEAMS[p.team]||'').split(' ').pop()].forEach(a=>{if(a)I[s].nm[normName(a)]=p})}});
  return S._dfsIdx=I}
function resolveCell(raw,site){const I=poolIndex();const c=String(raw||'').trim();if(!c)return null;
  let m;
  if((m=c.match(/^(.+?)\s*\((\d{4,})\)\s*$/))){const p=I.DK.id[m[2]]||I.DK.nm[normName(m[1])];return p?{p,site:'DK'}:{stub:m[1].trim(),site:'DK'}}
  if((m=c.match(/^(\d+-\d+)(?::(.*))?$/))){const p=I.FD.id[m[1]]||(m[2]&&I.FD.nm[normName(m[2])]);return p?{p,site:'FD'}:m[2]?{stub:m[2].trim(),site:'FD'}:{miss:m[1]}}
  if(/^\d{5,}$/.test(c)){const p=I.DK.id[c];return p?{p,site:'DK'}:{miss:c}}
  if(SLOT.test(c)||/^\$?[\d.,]+$/.test(c))return null;
  const k=normName(c);if(!k||k.length<2)return null;
  const order=site==='DK'?['DK','FD']:['FD','DK'];for(const s of order)if(I[s].nm[k])return {p:I[s].nm[k],site:s,byName:true};
  return /[a-z]{2,}\s+[a-z]{2,}/i.test(c)?{miss:c}:null}
function parseLineups(text,prefSite){
  let rows=parseCSV(text.replace(/\t/g,','));
  rows=rows.map(r=>r.length===1&&/ \/ |\||;/.test(r[0])?r[0].split(/ \/ |\||;/):r);
  let hdr=-1,cols=null;
  for(let i=0;i<Math.min(rows.length,12);i++){const r=rows[i].map(x=>x.trim());const idx=r.map((x,j)=>SLOT.test(x)?j:-1).filter(j=>j>=0);if(idx.length>=8){hdr=i;cols=idx;break}}
  const hdrSite=hdr>=0?(rows[hdr].some(x=>/^DST$/i.test(x.trim()))?'DK':rows[hdr].some(x=>/^DEF$|^D$/i.test(x.trim()))?'FD':null):null;
  const out=[];
  rows.forEach((r,i)=>{if(i<=hdr&&hdr>=0)return;const cells=cols?cols.map(j=>r[j]):r;
    const res=cells.map(c=>resolveCell(c,prefSite||hdrSite)).filter(Boolean);const hits=res.filter(x=>x.p);
    if(hits.length+res.filter(x=>x.stub).length<5||!hits.length)return;
    const sites={};hits.forEach(h=>sites[h.site]=(sites[h.site]||0)+(h.byName?1:3));
    const site=hdrSite&&!hits.some(h=>!h.byName)?hdrSite:Object.entries(sites).sort((a,b)=>b[1]-a[1])[0][0];
    const I=poolIndex()[site];
    const players=res.filter(x=>x.p||x.stub).map(h=>h.stub?(I.nm[normName(h.stub)]||stubPlayer(h.stub)):h.site===site?h.p:(I.nm[normName(h.p.name)]||h.p));
    out.push({row:i+1,site,players,miss:res.filter(x=>x.miss).map(x=>x.miss),entry:cols?(r[0]||'').trim():''})});
  return out}
function stubPlayer(name){const k=normName(name);let pos='',team='';
  try{const d=typeof cur==='function'&&cur();if(d){const p=Object.values(d.P).filter(p=>normName(p.name)===k).sort((a,b)=>(b.sp?.season?.g||0)-(a.sp?.season?.g||0))[0];if(p){pos=p.pos;team=tn(p.team)}}}catch(e){}
  const g=(W().games||[]).find(g=>g.away===team||g.home===team);
  return {name,pos,team,opp:g?(g.away===team?g.home:g.away):'',game:g?g.id:'',sal:0,proj:0,ceil:0,own:0,stub:true}}
function simMap(site){const k='_simm'+site;if(S[k])return S[k];const m={};(W().sims?.[site]?.players||[]).forEach(p=>m[normName(p.name)]=p);return S[k]=m}
function checkLineup(L){const w=W(),out=outSet(),q=qSet(),cap=SITES[L.site].cap,isD=p=>/^(DST|D|DEF)$/.test(p.pos);
  const P=L.players,flags=[];const sal=P.reduce((a,p)=>a+(+p.sal||0),0),proj=P.reduce((a,p)=>a+(+p.proj||0),0),ceil=P.reduce((a,p)=>a+(+p.ceil||0),0),own=P.reduce((a,p)=>a+(+p.own||0),0);
  const sm=simMap(L.site);const lifts=P.map(p=>sm[normName(p.name)]?.ratio).filter(x=>x!=null);const lift=lifts.length?lifts.reduce((a,b)=>a*b,1)**(1/lifts.length):null;
  const bad=(t)=>flags.push({k:'bad',t}),warn=t=>flags.push({k:'warn',t}),info=t=>flags.push({k:'info',t});
  if(P.length+L.miss.length!==9)bad(`${P.length+L.miss.length} players found; a full lineup has 9.`);
  if(L.miss.length)bad(`Not on this slate: ${L.miss.join(', ')}.`);
  const seen=new Set();P.forEach(p=>{if(seen.has(p.name))bad(`${p.name} is in this lineup twice.`);seen.add(p.name)});
  if(sal>cap)bad(`Salary ${money(sal)} is over the ${money(cap)} cap.`);
  P.filter(p=>out.has(normName(p.name))).forEach(p=>bad(`${p.name} is ruled out.`));
  P.filter(p=>q.has(normName(p.name))).forEach(p=>warn(`${p.name} is questionable.`));
  P.filter(p=>p.stub).forEach(p=>warn(`${p.name} has no Stat Jawn projection this week, so salary and points for him aren't counted.`));
  P.filter(p=>!p.stub&&!isD(p)&&(+p.proj||0)<=3).forEach(p=>warn(`${p.name} projects ${f1(p.proj||0)} points.`));
  const qb=P.find(p=>p.pos==='QB');
  if(qb){const mates=P.filter(p=>p.team===qb.team&&(p.pos==='WR'||p.pos==='TE'));const back=P.filter(p=>p.team===qb.opp&&!isD(p));
    if(!mates.length)warn(`${qb.name} has no pass catcher with him.`);
    else{(mates.length>=3?warn:info)(`${A(qb.team)} stack: ${qb.name} + ${mates.map(p=>p.name).join(', ')}${back.length?`; bring-back ${back.map(p=>p.name).join(', ')}`:''}.`)}}
  const rbs=P.filter(p=>p.pos==='RB');for(let i=0;i<rbs.length;i++)for(let j=i+1;j<rbs.length;j++)if(rbs[i].game===rbs[j].game)warn(`${rbs[i].name} and ${rbs[j].name} are RBs in the same game.`);
  const blk=new Set((w.rules?.rb_block||[]).map(x=>x[0]));rbs.filter(p=>blk.has(p.team)).forEach(p=>warn(`${p.name}: ${A(p.team)} is a big road underdog this week.`));
  const dst=P.find(isD);if(dst){const vs=P.filter(p=>!isD(p)&&p.team===dst.opp);if(vs.length)warn(`Your ${A(dst.team)} defense faces ${vs.map(p=>p.name).join(', ')}.`)}
  const gm=new Set(P.map(p=>p.game));info(`${gm.size} games used.`);
  const lvl=flags.some(f=>f.k==='bad')?'bad':flags.some(f=>f.k==='warn')?'warn':'ok';
  return {...L,sal,proj,ceil,own,lift,flags,lvl,cap}}

function dfsView(root){const saved=store.get('pk_dfs','');
  root.innerHTML=`<div class="pk-in card"><label class="pk-l" for="pk-dfs">Paste lineups or upload a CSV</label>
   <p class="pk-h">FanDuel or DraftKings entry files, optimizer exports, or one lineup per line with names separated by commas.</p>
   <textarea id="pk-dfs" rows="7" spellcheck="false" placeholder="Jared Goff, Jahmyr Gibbs, Bijan Robinson, Amon-Ra St. Brown, …">${esc(saved)}</textarea>
   <div class="pk-act"><button class="btn pri" id="pk-go">Check lineups</button><label class="btn ghost pk-file">Upload CSV<input type="file" id="pk-file" accept=".csv,.txt" multiple hidden></label><button class="btn ghost" id="pk-ex">Load an example</button><button class="btn ghost" id="pk-clr">Clear</button></div></div><div id="pk-res"></div>`;
  const ta=root.querySelector('#pk-dfs'),res=root.querySelector('#pk-res');
  const run=()=>{store.set('pk_dfs',ta.value.slice(0,400000));const L=parseLineups(ta.value);if(!ta.value.trim()){res.innerHTML='';return}
    if(!L.length){res.innerHTML=`<div class="card pk-empty">Didn’t catch a lineup in there. Each one needs at least five players from this week's ${esc(W().slate_name||'main')} slate, one lineup per row.</div>`;return}
    res.innerHTML=dfsResults(L.map(checkLineup))};
  root.querySelector('#pk-go').onclick=run;
  root.querySelector('#pk-clr').onclick=()=>{ta.value='';run()};
  root.querySelector('#pk-ex').onclick=()=>{const pl=(W().pool?.FD||[]).filter(p=>!outSet().has(normName(p.name))&&p.proj>3);const isD=p=>/^(D|DEF|DST)$/.test(p.pos);
    const by=(pos,max)=>pl.filter(p=>(pos==='D'?isD(p):p.pos===pos)&&p.sal<=max).sort((a,b)=>b.proj-a.proj);
    const qb=by('QB',8200)[0];const mate=by('WR',7600).find(p=>p.team===qb?.team);const used=new Set([qb,mate]);const nx=(pos,max)=>{const p=by(pos,max).find(p=>!used.has(p)&&p.game!==qb?.game||pos==='WR'&&!used.has(p));used.add(p);return p};
    const pick=[qb,nx('RB',8600),nx('RB',7000),mate,nx('WR',7000),nx('WR',5600),nx('TE',5800),nx('RB',6200),nx('D',4600)].filter(Boolean);
    ta.value=pick.map(p=>p.name).join(', ');run()};
  root.querySelector('#pk-file').onchange=async e=>{const fs=[...e.target.files];const txt=(await Promise.all(fs.map(f=>f.text()))).join('\n');ta.value=txt;run();e.target.value=''};
  if(saved.trim())run()}
function dfsResults(R){const n=R.length,site=R[0].site;const dupKey=r=>r.players.map(p=>p.name).sort().join('|');const cnt={};R.forEach(r=>{const k=dupKey(r);cnt[k]=(cnt[k]||0)+1});
  R.forEach(r=>{if(cnt[dupKey(r)]>1){r.flags.unshift({k:'warn',t:`Same nine players as ${cnt[dupKey(r)]-1} other lineup${cnt[dupKey(r)]>2?'s':''}.`});if(r.lvl==='ok')r.lvl='warn'}});
  const by={ok:0,warn:0,bad:0};R.forEach(r=>by[r.lvl]++);const avg=k=>R.reduce((a,r)=>a+r[k],0)/n;
  const exp={};R.forEach(r=>r.players.forEach(p=>{const k=p.name;(exp[k]=exp[k]||{p,c:0}).c++}));const sm=simMap(site);
  const E=Object.values(exp).sort((a,b)=>b.c-a.c||b.p.proj-a.p.proj);const out=outSet(),q=qSet();
  const tag=p=>out.has(normName(p.name))?' <span class="vtag out">Out</span>':q.has(normName(p.name))?' <span class="vtag q">Q</span>':'';
  const lvlTxt={ok:'Clean',warn:'Heads up',bad:'Fix'};
  const head=`<div class="pk-sum"><div><b>${n}</b><span>lineup${n>1?'s':''} · ${SITES[site].label}</span></div><div><b>${f1(avg('proj'))}</b><span>avg projection</span></div><div><b>${f1(avg('ceil'))}</b><span>avg ceiling</span></div><div><b>${f1(avg('own'))}%</b><span>avg total ownership</span></div>
    <div class="pk-mix"><span class="pk-dot ok"></span>${by.ok} clean <span class="pk-dot warn"></span>${by.warn} heads up <span class="pk-dot bad"></span>${by.bad} to fix</div></div>`;
  const rows=R.map((r,i)=>`<details class="pk-lu ${r.lvl}"${n<=3||r.lvl==='bad'&&by.bad<=5?' open':''}><summary><span class="pk-st ${r.lvl}">${lvlTxt[r.lvl]}</span><b>Lineup ${i+1}</b>${r.entry&&/^\d+$/.test(r.entry)?`<span class="pk-sub">entry ${esc(r.entry)}</span>`:''}<span class="pk-nums"><span>${money(r.sal)}</span><span>${f1(r.proj)} proj</span><span>${f1(r.ceil)} ceil</span><span>${f1(r.own)}% own</span>${r.lift!=null?`<span title="How often these players show up in winning sim lineups compared with the field, averaged">${r.lift.toFixed(2)}× sim</span>`:''}</span></summary>
    <div class="pk-body"><ul class="pk-fl">${r.flags.map(f=>`<li class="${f.k}">${esc(f.t)}</li>`).join('')}</ul>
    <div class="tbox pk-t"><table><thead><tr><th class="l">Player</th><th>Sal</th><th>Proj</th><th>Ceil</th><th>Own</th><th>Sim</th></tr></thead><tbody>${r.players.map(p=>{const s=sm[normName(p.name)];return `<tr><td class="l main">${esc(p.name)}${tag(p)}<span class="sub">${esc(p.pos)} · ${esc(A(p.team))} ${p.opp?'v '+esc(A(p.opp)):''}</span></td><td class="num">${p.stub?'—':money(p.sal)}</td><td class="num">${p.stub?'—':f1(p.proj)}</td><td class="num">${p.stub?'—':f1(p.ceil)}</td><td class="num">${p.stub?'—':f1(p.own)+'%'}</td><td class="num ${s?(s.ratio>=1.03?'up':s.ratio<=.97?'dn':''):''}">${s?s.ratio.toFixed(2)+'×':'—'}</td></tr>`}).join('')}</tbody></table></div></div></details>`).join('');
  const expT=n>1?`<div class="card pk-exp"><h3>Exposure</h3><p class="pk-h">Your share of lineups next to projected field ownership. Sim is how often a player lands in the top sim lineups compared with how often the field plays him.</p><div class="tbox"><table><thead><tr><th class="l">Player</th><th>Lineups</th><th>You</th><th>Field</th><th>Diff</th><th>Sim</th></tr></thead><tbody>${E.map(({p,c})=>{const you=c/n*100,d=you-(+p.own||0),s=sm[normName(p.name)];return `<tr><td class="l main">${esc(p.name)}${tag(p)}<span class="sub">${esc(p.pos)} · ${esc(A(p.team))}</span></td><td class="num">${c}</td><td class="num main">${you.toFixed(0)}%</td><td class="num">${f1(p.own)}%</td><td class="num ${d>=0?'up':'dn'}">${d>=0?'+':''}${d.toFixed(0)}</td><td class="num">${s?s.ratio.toFixed(2)+'×':'—'}</td></tr>`}).join('')}</tbody></table></div></div>`:'';
  return head+`<div class="pk-list">${rows}</div>`+expT+`<p class="note">Projections, ceilings and ownership are this week's Stat Jawn numbers for the ${esc(W().slate_name||'main')} slate. Checks are information, not orders.</p>`}

/* =====================================================================
   PROPS
   ===================================================================== */
const STATS=[
  ['rry',/rush(ing)?\s*(\+|and|&|n)\s*rec(eiving)?|rec(eiving)?\s*(\+|and|&)\s*rush|scrimmage/,'rush + rec yards'],
  ['pyd',/pass(ing)?\s*(y(ar)?ds?|yd)/,'passing yards'],
  ['ptd',/pass(ing)?\s*(td|tds|touchdowns?)/,'passing TDs'],
  ['cmp',/complet|\bcmp\b|\bcomps?\b/,'completions'],
  ['car',/carries|rush(ing)?\s*att|\bcar\b|\brush attempts/,'carries'],
  ['att',/pass(ing)?\s*att|attempts|\batt\b/,'pass attempts'],
  ['int',/intercept|\bints?\b/,'interceptions'],
  ['ryd',/rush(ing)?\s*(y(ar)?ds?|yd)/,'rushing yards'],
  ['recyd',/rec(eiving)?\s*(y(ar)?ds?|yd)/,'receiving yards'],
  ['tgt',/targets?|\btgts?\b/,'targets'],
  ['rec',/receptions?|catches|\brecs?\b/,'receptions'],
  ['td',/anytime|\batd\b|touchdowns?|\btds?\b|to score/,'touchdowns']];
const QS=new Set(['pyd','ryd','recyd','rry']);
function parseProp(line){const raw=line.trim();if(!raw||/^#/.test(raw))return null;
  const cands=propIndex();const hit=findName(raw,cands);
  if(!hit)return {raw,err:'Couldn’t find that player in this week\'s sims. Try his full name.'};
  if(hit.ambiguous)return {raw,err:`More than one player matches: ${hit.ambiguous.map(c=>c.name).join(', ')}. Add a first name.`};
  let low=' '+raw.toLowerCase()+' ';hit.name.toLowerCase().split(/\s+/).forEach(t=>{low=low.replace(t.toLowerCase(),' ')});
  let odds=null;const om=[...low.matchAll(/(?:^|\s|\()([+-]\d{3,4})(?=\s|\)|$)/g)];if(om.length){odds=+om[om.length-1][1];low=low.replace(om[om.length-1][1],' ')}
  else if(/\b(even|evs?)\b/.test(low))odds=100;
  let dir='over';const dm=low.match(/\b(over|under)\b|(?:^|\s)([ou])\s?(?=\d)/);if(dm)dir=(dm[1]||dm[2]).startsWith('u')?'under':'over';
  let stat=null,label='';for(const [k,re,l] of STATS)if(re.test(low)){stat=k;label=l;break}
  let L=null;const plus=low.match(/(\d+)\s*\+/);
  if(plus){L=+plus[1]-.5;dir='over'}else{const nm=low.replace(/\b\d{1,2}(st|nd|rd|th)\b/g,' ').match(/(\d+(?:\.\d+)?)/);if(nm)L=+nm[1]}
  if(!stat&&/y(ar)?ds?\b/.test(low)){stat=hit.pos==='QB'?'pyd':hit.pos==='RB'?'ryd':'recyd';label=STATS.find(s=>s[0]===stat)[2]}
  if(stat==='td'&&L==null)L=.5;
  if(!stat)return {raw,err:`Found ${hit.name}, but not the stat. Try words like rushing yards, receptions or anytime TD.`};
  if(L==null)return {raw,err:`Found ${hit.name} ${label}, but no line number.`};
  return {raw,P:hit,stat,label,dir,L,odds}}
function cdfQ(q,L){if(L<q[0])return 0;if(L>=q[100])return 1;let j=0;while(j<100&&q[j+1]<=L)j++;const lo=q[j],hi=q[j+1];const fr=hi>lo?(L-lo)/(hi-lo):0;return (j+fr)/100}
function propProb(x){const d=x.P.d||{};let st=x.stat;if(st==='rry'&&!d.rry&&d.ryd)st='ryd';const a=d[st];if(!a)return null;
  let over,push=0;
  if(QS.has(st)){over=1-cdfQ(a,x.L)}
  else{const g=k=>k<0?1:k<a.length?a[k]:0;if(Number.isInteger(x.L)){over=g(x.L+1);push=g(x.L)-g(x.L+1)}else over=g(Math.ceil(x.L))}
  const win=x.dir==='over'?over:1-over-push;return {win,push,lose:1-win-push,med:QS.has(st)?a[50]:null}}
function verdict(win,push,odds){const be=odds!=null?implied(odds):null;if(be==null)return {be:null,edge:null,ev:null,k:'none'};
  const ev=win*payout(odds)-(1-win-push);const edge=(win/(1-push||1))-be;return {be,edge,ev,k:edge>=.03?'good':edge<=-.03?'bad':'mid'}}
const vText={good:'Sims agree',mid:'Close call',bad:'Sims disagree',none:'Add odds to compare'};
function propsView(root){const saved=store.get('pk_props','');
  root.innerHTML=`<div class="pk-in card"><label class="pk-l" for="pk-props">Paste player props, one per line</label>
   <p class="pk-h">Name, over or under, the line and the stat. Odds are optional. Examples: <code>Jared Goff over 274.5 passing yards -115</code>, <code>Bijan u85.5 rush yds</code>, <code>Gibbs anytime TD -250</code>, <code>London 6+ receptions +140</code>.</p>
   <textarea id="pk-props" rows="6" spellcheck="false">${esc(saved)}</textarea>
   <div class="pk-act"><button class="btn pri" id="pk-go">Check props</button><button class="btn ghost" id="pk-ex">Load an example</button><button class="btn ghost" id="pk-clr">Clear</button></div></div><div id="pk-res"></div>`;
  const ta=root.querySelector('#pk-props'),res=root.querySelector('#pk-res');
  const run=()=>{store.set('pk_props',ta.value.slice(0,40000));const X=ta.value.split('\n').map(parseProp).filter(Boolean);if(!X.length){res.innerHTML='';return}
    const n=S.gsims?.n||20000;
    res.innerHTML=`<div class="pk-cards">${X.map(x=>{if(x.err)return `<div class="card pk-bet err"><div class="pk-raw">${esc(x.raw)}</div><p>${esc(x.err)}</p></div>`;
      const pr=propProb(x);if(!pr)return `<div class="card pk-bet err"><div class="pk-raw">${esc(x.raw)}</div><p>${esc(x.P.name)} has no ${esc(x.label)} in the sims (${esc(x.P.pos)}).</p></div>`;
      const v=verdict(pr.win,pr.push,x.odds);const g=x.P.g;
      return `<div class="card pk-bet ${v.k}"><div class="pk-raw">${esc(x.raw)}</div><h3>${esc(x.P.name)} <span class="pk-sub">${esc(x.P.pos)} · ${esc(A(x.P.team))}, ${esc(A(g.inp.away.code))} @ ${esc(A(g.inp.home.code))}</span></h3>
       <p class="pk-read">${x.dir==='over'?'Over':'Under'} ${x.L} ${esc(x.label)}${x.odds!=null?` at ${amer(x.odds)}`:''}</p>
       <div class="pk-meter" role="img" aria-label="Hits in ${pc0(pr.win)} of sims"><i style="width:${pr.win*100}%"></i>${v.be!=null?`<b style="left:${v.be*100}%" title="Break-even ${pc(v.be)}"></b>`:''}</div>
       <dl class="pk-dl"><div><dt>Hits in sims</dt><dd>${pc(pr.win)}</dd></div>${pr.push>.001?`<div><dt>Push</dt><dd>${pc(pr.push)}</dd></div>`:''}<div><dt>Break-even</dt><dd>${v.be!=null?pc(v.be):'—'}</dd></div><div><dt>Fair price</dt><dd>${fair(pr.win/(1-pr.push||1))}</dd></div>${pr.med!=null?`<div><dt>Sim median</dt><dd>${pr.med}</dd></div>`:''}</dl>
       <p class="pk-v ${v.k}">${vText[v.k]}${v.edge!=null?` · ${v.edge>=0?'+':''}${(v.edge*100).toFixed(1)} pts vs the price`:''}</p></div>`}).join('')}</div>
     <p class="note">Hit rates come from ${n.toLocaleString()} snap-by-snap sims of each game. Break-even is the win rate the odds need, vig included. This is research, not betting advice.</p>`};
  root.querySelector('#pk-go').onclick=run;root.querySelector('#pk-clr').onclick=()=>{ta.value='';run()};
  root.querySelector('#pk-ex').onclick=()=>{const g=simGames()[0];if(!g)return;const P=g.sum.props;const qb=P.find(p=>p.pos==='QB'),rb=P.find(p=>p.pos==='RB'),wr=P.filter(p=>p.pos==='WR')[0];
    const r5=v=>Math.round(v/5)*5+.5;ta.value=[qb&&`${qb.name} over ${r5(qb.pyd-8)} passing yards -115`,rb&&`${rb.name} under ${r5(rb.ryd)} rushing yards -110`,rb&&`${rb.name} anytime TD -150`,wr&&`${wr.name} over ${Math.max(1,Math.round(wr.rec))-0.5} receptions +105`].filter(Boolean).join('\n');run()};
  if(saved.trim())run()}

/* =====================================================================
   GAME LINES
   ===================================================================== */
function histP(h,f){let w=0,p=0,t=0;for(const k in h){const v=h[k],r=f(+k);t+=v;if(r>0)w+=v;else if(r===0)p+=v}return {win:w/t,push:p/t,lose:1-(w+p)/t}}
function parseLine(line){const raw=line.trim();if(!raw||/^#/.test(raw))return null;let low=' '+raw.toLowerCase()+' ';
  const T=teamsIn(raw);if(!T.length)return {raw,err:'Couldn’t find a team in that one.'};
  const G=simGames().find(g=>T.every(t=>t===g.inp.away.code||t===g.inp.home.code))||simGames().find(g=>T[0]===g.inp.away.code||T[0]===g.inp.home.code);
  if(!G)return {raw,err:`${C(T[0])} isn't in this week's sims.`};
  let odds=null;const om=[...low.matchAll(/(?:^|\s|\()([+-]\d{3,4})(?=\s|\)|$)/g)];if(om.length){odds=+om[om.length-1][1];low=low.replace(om[om.length-1][1],' ')}else if(/\b(even|evs?)\b/.test(low))odds=100;
  const num=(low.match(/(?:^|\s)([+-]?\d+(?:\.\d+)?)(?=\s|$)/)||[])[1];const pk=/\b(pk|pick|pick'?em)\b/.test(low);
  const dm=low.match(/\b(over|under)\b|(?:^|\s)([ou])\s?(?=\d)/);const dir=dm?((dm[1]||dm[2]).startsWith('u')?'under':'over'):null;
  const team=T[0],home=team===G.inp.home.code;
  if(/\b(ml|moneyline|money line|to win|win outright)\b/.test(low)||(!dir&&!num&&!pk))return {raw,G,kind:'ml',team,home,odds};
  if(dir&&(/team total|\btt\b/.test(low)||(T.length===1&&num&&+num<=36&&!/game total/.test(low))))return {raw,G,kind:'tt',team,home,dir,L:Math.abs(+num),odds:odds??-110,assumed:odds==null};
  if(dir&&num!=null)return {raw,G,kind:'total',dir,L:Math.abs(+num),odds:odds??-110,assumed:odds==null};
  if(num!=null||pk)return {raw,G,kind:'spread',team,home,L:pk?0:+num,odds:odds??-110,assumed:odds==null};
  return {raw,err:'Couldn\'t tell if this is a spread, total or moneyline.'}}
function lineProb(x){const s=x.G.sum;
  if(x.kind==='ml'){const t=x.home?s.home:s.away;return {win:t.win,push:s.tie,lose:1-t.win-s.tie}}
  if(x.kind==='spread')return histP(s.hist,m=>(x.home?m:-m)+x.L);
  if(x.kind==='total')return histP(s.thist,t=>x.dir==='over'?t-x.L:x.L-t);
  if(x.kind==='tt'){const h=(x.home?s.home:s.away).hist;return histP(h,t=>x.dir==='over'?t-x.L:x.L-t)}}
function lineLabel(x){const g=x.G,m=`${A(g.inp.away.code)} @ ${A(g.inp.home.code)}`;
  if(x.kind==='ml')return `${C(x.team)} moneyline${x.odds!=null?' '+amer(x.odds):''}`;
  if(x.kind==='spread')return `${C(x.team)} ${x.L===0?'pick’em':(x.L>0?'+':'−')+Math.abs(x.L)} (${amer(x.odds)}${x.assumed?', assumed':''})`;
  if(x.kind==='total')return `${m} ${x.dir} ${x.L} (${amer(x.odds)}${x.assumed?', assumed':''})`;
  return `${C(x.team)} team total ${x.dir} ${x.L} (${amer(x.odds)}${x.assumed?', assumed':''})`}
function linesView(root){const saved=store.get('pk_lines','');
  root.innerHTML=`<div class="pk-in card"><label class="pk-l" for="pk-lines">Paste spreads, totals, team totals or moneylines, one per line</label>
   <p class="pk-h">Examples: <code>DET -6.5</code>, <code>Atlanta +7 -105</code>, <code>DET@ATL over 53.5</code>, <code>Detroit team total over 29.5</code>, <code>ATL ML +240</code>. Spreads and totals without odds are checked at −110.</p>
   <textarea id="pk-lines" rows="5" spellcheck="false">${esc(saved)}</textarea>
   <div class="pk-act"><button class="btn pri" id="pk-go">Check lines</button><button class="btn ghost" id="pk-ex">Load an example</button><button class="btn ghost" id="pk-clr">Clear</button></div></div><div id="pk-res"></div>
   <div class="card pk-board"><h3>This week's games in the sims</h3><div class="tbox"><table><thead><tr><th class="l">Game</th><th>Line</th><th>Fav covers</th><th>Total</th><th>Over</th><th>Sim score</th></tr></thead><tbody>${simGames().map(g=>{const s=g.sum,a=g.inp.away.code,h=g.inp.home.code;
     return `<tr><td class="l main">${esc(A(a))} @ ${esc(A(h))}<span class="sub">${esc(g.day||'')} ${esc(g.time||'')}</span></td><td class="num">${esc(A(g.fav))} −${g.fav_by}</td><td class="num">${pc0(s.fav_cover)}</td><td class="num">${g.total}</td><td class="num">${pc0(s.over)}</td><td class="num">${f1(s.away.avg)}–${f1(s.home.avg)}</td></tr>`}).join('')}</tbody></table></div></div>`;
  const ta=root.querySelector('#pk-lines'),res=root.querySelector('#pk-res');
  const run=()=>{store.set('pk_lines',ta.value.slice(0,40000));const X=ta.value.split('\n').map(parseLine).filter(Boolean);if(!X.length){res.innerHTML='';return}
    res.innerHTML=`<div class="pk-cards">${X.map(x=>{if(x.err)return `<div class="card pk-bet err"><div class="pk-raw">${esc(x.raw)}</div><p>${esc(x.err)}</p></div>`;
      const pr=lineProb(x),v=verdict(pr.win,pr.push,x.odds);const g=x.G;
      return `<div class="card pk-bet ${v.k}"><div class="pk-raw">${esc(x.raw)}</div><h3>${esc(lineLabel(x))}</h3><p class="pk-read">${esc(C(g.inp.away.code))} @ ${esc(C(g.inp.home.code))} · market ${esc(A(g.fav))} −${g.fav_by}, total ${g.total}</p>
       <div class="pk-meter" role="img" aria-label="Wins in ${pc0(pr.win)} of sims"><i style="width:${pr.win*100}%"></i>${v.be!=null?`<b style="left:${v.be*100}%"></b>`:''}</div>
       <dl class="pk-dl"><div><dt>Wins in sims</dt><dd>${pc(pr.win)}</dd></div>${pr.push>.001?`<div><dt>Push</dt><dd>${pc(pr.push)}</dd></div>`:''}<div><dt>Break-even</dt><dd>${v.be!=null?pc(v.be):'—'}</dd></div><div><dt>Fair price</dt><dd>${fair(pr.win/(1-pr.push||1))}</dd></div><div><dt>Sim median</dt><dd>${x.kind==='total'?g.sum.medTotal:x.kind==='tt'?(x.home?g.sum.home.med:g.sum.away.med):`${A(g.inp.away.code)} ${g.sum.away.med}–${g.sum.home.med}`}</dd></div></dl>
       <p class="pk-v ${v.k}">${vText[v.k]}${v.edge!=null?` · ${v.edge>=0?'+':''}${(v.edge*100).toFixed(1)} pts vs the price`:''}</p></div>`}).join('')}</div>
     <p class="note">Each game is simulated ${(S.gsims?.n||20000).toLocaleString()} times with scoring tuned to the betting line, so these numbers show what the matchup data adds on top of the market. Research, not betting advice.</p>`};
  root.querySelector('#pk-go').onclick=run;root.querySelector('#pk-clr').onclick=()=>{ta.value='';run()};
  root.querySelector('#pk-ex').onclick=()=>{const G=simGames().slice(0,3);ta.value=G.map((g,i)=>i===0?`${g.fav} -${g.fav_by}`:i===1?`${g.inp.away.code}@${g.inp.home.code} over ${g.total}`:`${g.fav===g.inp.home.code?g.inp.away.code:g.inp.home.code} ML +${Math.round(100+g.fav_by*25)}`).join('\n');run()};
  if(saved.trim())run()}

/* =====================================================================
   BEST BALL
   ===================================================================== */
function seasonPlayers(){const d=cur();if(!d)return [];if(S._bbP&&S._bbS===d)return S._bbP;
  const by={};Object.values(d.P).forEach(p=>{const k=normName(p.name);if(!by[k]||(p.sp?.season?.g||0)>(by[k].sp?.season?.g||0))by[k]=p});
  S._bbS=d;return S._bbP=Object.values(by).filter(p=>['QB','RB','WR','TE'].includes(p.pos)).map(p=>({...p,nn:normName(p.name)}))}
function sched(){const season=S.meta?.current?.season||2026;const G=games().filter(g=>g.season===season&&g.type==='REG');const T={};
  G.forEach(g=>{(T[g.away]=T[g.away]||{})[g.week]={opp:g.home,at:true};(T[g.home]=T[g.home]||{})[g.week]={opp:g.away,at:false}});
  const weeks=[...new Set(G.map(g=>g.week))].sort((a,b)=>a-b);return {T,weeks}}
function bbView(root){const saved=store.get('pk_bb','');const PW=(store.get('pk_bbw','15,16,17')).split(',').map(Number);
  root.innerHTML=`<div class="pk-in card"><label class="pk-l" for="pk-bb">Paste a best ball roster</label>
   <p class="pk-h">One player per line or separated by commas. Works for Underdog, DraftKings and FFPC exports too: anything that isn't a player name is skipped.</p>
   <textarea id="pk-bb" rows="7" spellcheck="false">${esc(saved)}</textarea>
   <div class="pk-act"><button class="btn pri" id="pk-go">Check roster</button><button class="btn ghost" id="pk-ex">Load an example</button><button class="btn ghost" id="pk-clr">Clear</button>
   <span class="pk-wk">Playoff weeks <input id="pk-bbw" value="${PW.join(',')}" inputmode="numeric" aria-label="Playoff weeks, comma separated"></span></div></div><div id="pk-res"></div>`;
  const ta=root.querySelector('#pk-bb'),res=root.querySelector('#pk-res'),wk=root.querySelector('#pk-bbw');
  const run=()=>{store.set('pk_bb',ta.value.slice(0,40000));const pw=wk.value.split(/[ ,]+/).map(Number).filter(x=>x>=1&&x<=18).slice(0,4);store.set('pk_bbw',pw.join(','));
    const cands=seasonPlayers();const parts=ta.value.split(/\n|,|\t|;/).map(s=>s.replace(/^\s*\d+[.)]\s*/,'').replace(/\((?:QB|RB|WR|TE)[^)]*\)|\b(QB|RB|WR|TE)\d*\b|-\s*(QB|RB|WR|TE)\b/gi,' ').trim()).filter(s=>/[a-z]{2,}/i.test(s));
    if(!parts.length){res.innerHTML='';return}
    const R=[],miss=[];parts.forEach(s=>{const k=normName(s);const h=cands.find(c=>c.nn===k)||findName(s,cands);if(h&&!h.ambiguous){if(!R.includes(h))R.push(h)}else if(k.split(' ').length>=2)miss.push(s)});
    if(!R.length){res.innerHTML=`<div class="card pk-empty">Didn’t recognize anybody. Use full names, one per line.</div>`;return}
    res.innerHTML=bbResults(R,miss,pw)};
  root.querySelector('#pk-go').onclick=run;root.querySelector('#pk-clr').onclick=()=>{ta.value='';run()};wk.onchange=run;
  root.querySelector('#pk-ex').onclick=()=>{const c=seasonPlayers().map(p=>({p,v:val(CI['fd-pts'],p.sp?.season)||0})).filter(x=>x.p.sp?.season?.g>=6).sort((a,b)=>b.v-a.v);
    const pick=(pos,n,skip=0)=>c.filter(x=>x.p.pos===pos).slice(skip,skip+n).map(x=>x.p.name);const qb=c.filter(x=>x.p.pos==='QB')[2]?.p;
    const st=qb?c.filter(x=>x.p.team===qb.team&&(x.p.pos==='WR'||x.p.pos==='TE')).slice(0,2).map(x=>x.p.name):[];
    ta.value=[...new Set([qb?.name,...st,...pick('QB',1,8),...pick('RB',6,2),...pick('WR',6,4),...pick('TE',2,3)].filter(Boolean))].join('\n');run()};
  if(saved.trim())run()}
function bbResults(R,miss,pw){const {T,weeks}=sched();const fd=p=>val(CI['fd-pts'],p.sp?.season);const team=p=>tn(p.team);
  const bye=t=>weeks.filter(w=>!(T[t]||{})[w]);const cnt={QB:0,RB:0,WR:0,TE:0};R.forEach(p=>cnt[p.pos]++);
  const byTeam={};R.forEach(p=>(byTeam[team(p)]=byTeam[team(p)]||[]).push(p));
  const stacks=Object.entries(byTeam).filter(([t,a])=>a.length>=2).sort((a,b)=>b[1].length-a[1].length);
  const opp=(t,w)=>(T[t]||{})[w];const out=outSet(),q=qSet();
  const gameStacks=pw.map(w=>{const seen={};R.forEach(p=>{const o=opp(team(p),w);if(!o)return;const key=[team(p),o.opp].sort().join('-');(seen[key]=seen[key]||new Set()).add(p)});
    return {w,list:Object.entries(seen).filter(([k,s])=>{const ts=new Set([...s].map(team));return ts.size===2}).map(([k,s])=>[...s])}});
  const byeW={};R.forEach(p=>bye(team(p)).forEach(w=>(byeW[w]=byeW[w]||[]).push(p)));const heavy=Object.entries(byeW).filter(([w,a])=>a.length>=3).sort((a,b)=>b[1].length-a[1].length);
  const notes=[];
  if(cnt.QB<2)notes.push(['warn',`${cnt.QB} QB${cnt.QB===1?'':'s'}. Most best ball rooms want at least 2, often 3.`]);
  if(cnt.TE<2)notes.push(['warn',`${cnt.TE} TE${cnt.TE===1?'':'s'}. Two or three covers byes and injuries.`]);
  stacks.forEach(([t,a])=>{const hasQB=a.some(p=>p.pos==='QB');notes.push([hasQB?'good':'info',`${C(t)}${hasQB?' stack':''}: ${a.map(p=>p.name).join(', ')}.`])});
  gameStacks.forEach(({w,list})=>list.forEach(a=>notes.push(['good',`Week ${w} game stack: ${a.map(p=>`${p.name} (${A(team(p))})`).join(', ')}.`])));
  heavy.forEach(([w,a])=>notes.push(['warn',`${a.length} players on bye in week ${w}: ${a.map(p=>p.name).join(', ')}.`]));
  R.filter(p=>out.has(normName(p.name))).forEach(p=>notes.push(['bad',`${p.name} is ruled out this week.`]));
  if(miss.length)notes.push(['bad',`Not matched: ${miss.join(', ')}.`]);
  const order={QB:0,RB:1,WR:2,TE:3};const sorted=[...R].sort((a,b)=>order[a.pos]-order[b.pos]||(fd(b)||0)-(fd(a)||0));
  const cell=(t,w)=>{const o=opp(t,w);if(!o)return '<td class="num pk-bye">Bye</td>';const partner=R.some(p=>team(p)===o.opp);return `<td class="num${partner?' pk-gs':''}" title="${partner?'You have a player on the other side':''}">${o.at?'@':'v'} ${esc(A(o.opp))}</td>`};
  return `<div class="pk-sum"><div><b>${R.length}</b><span>players</span></div>${Object.entries(cnt).map(([k,v])=>`<div><b>${v}</b><span>${k}</span></div>`).join('')}<div><b>${stacks.length}</b><span>team stack${stacks.length===1?'':'s'}</span></div></div>
   <ul class="pk-fl card">${notes.map(([k,t])=>`<li class="${k==='good'?'info good':k}">${esc(t)}</li>`).join('')||'<li class="info">Nothing to flag. Clean build.</li>'}</ul>
   <div class="tbox pk-t"><table><thead><tr><th class="l">Player</th><th>FD pts/g</th><th>Bye</th>${pw.map(w=>`<th>Wk ${w}</th>`).join('')}</tr></thead><tbody>${sorted.map(p=>{const v=fd(p);const st=out.has(normName(p.name))?' <span class="vtag out">Out</span>':q.has(normName(p.name))?' <span class="vtag q">Q</span>':'';
     return `<tr><td class="l main">${plink?plink(p.name,p.team):esc(p.name)}${st}<span class="sub">${esc(p.pos)} · ${esc(A(team(p)))}</span></td><td class="num">${v!=null?f1(v):'—'}</td><td class="num">${bye(team(p)).join(', ')||'—'}</td>${pw.map(w=>cell(team(p),w)).join('')}</tr>`}).join('')}</tbody></table></div>
   <p class="note">Highlighted matchups mean you also roster someone on the other side of that game. Points per game are FanDuel half-PPR for this season.</p>`}

/* =====================================================================
   PAGE
   ===================================================================== */
function render(M,tab,ctx){if(ctx)bind(ctx);tab=TABS.some(t=>t[0]===tab)?tab:'dfs';
  const w=W();
  M.innerHTML=`<div class="pk nofold"><div class="crumb">${esc(w.season||'')} · Week ${esc(w.week||'')}</div>
   <div class="pk-top"><h1>Check my picks</h1><div class="pk-sport" role="group" aria-label="Sport"><button aria-pressed="true">NFL</button><a href="#nba-picks">NBA</a><button disabled title="MLB is next">MLB</button></div></div>
   <p class="lede">Bring the lineups, props, bets and rosters you already have. Each one is checked against this week's projections, injury news, ownership and ${(S.gsims?.n||20000).toLocaleString()} sims of every game.</p>
   <nav class="wtabs pk-tabs">${TABS.map(([k,l])=>`<a href="#picks-${k}" class="${k===tab?'on':''}"${k===tab?' aria-current="page"':''}>${l}</a>`).join('')}</nav><div id="pk-view"></div></div>`;
  const V=M.querySelector('#pk-view');({dfs:dfsView,props:propsView,lines:linesView,bb:bbView})[tab](V)}
window.SJPicks={render,bind,_t:{parseLineups,checkLineup,parseProp,propProb,parseLine,lineProb,teamsIn}};
})();
