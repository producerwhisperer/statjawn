/* Stat Jawn: Mood. How players sound going into the next game, from reported quotes, posts and beat coverage. NFL reads mood.json, NBA reads nbamood.json. */
(function(){
const W={'-2':'Frustrated','-1':'Down','0':'Even','1':'Good','2':'Great'},K={post:'Social post',quote:'Quote',beat:'Beat report',report:'News'};
const css=`.md-sw{display:flex;gap:8px;margin:14px 0 18px;flex-wrap:wrap}.md-sw a{display:inline-flex;align-items:center;min-height:42px;padding:0 18px;border-radius:21px;font-weight:700;text-decoration:none;color:var(--ink);border:2px solid var(--line2)}.md-sw a[aria-current]{background:var(--acc);border-color:var(--acc);color:var(--on)}
.md-g{margin:0 0 30px}.md-g>h2{font-size:21px;margin:0;padding:0 0 9px;border-bottom:2px solid var(--ink);display:flex;justify-content:space-between;gap:12px;align-items:baseline}.md-g>h2 small{font-size:14.5px;font-weight:500;color:var(--mute)}
.md-p{display:grid;grid-template-columns:190px 170px minmax(0,1fr);gap:8px 26px;padding:16px 0;border-bottom:1px solid var(--line)}.md-n b{display:block;font-size:17px}.md-n span{color:var(--mute);font-size:14.5px}
.md-s{position:relative;height:26px;margin-top:2px}.md-s::before{content:"";position:absolute;left:0;right:0;top:9px;height:8px;border-radius:4px;background:var(--panel2)}.md-s i{position:absolute;top:0;width:26px;height:26px;box-sizing:border-box;border-radius:50%;border:5px solid var(--ink);background:var(--mc)}.md-l{font-weight:700;font-size:15px;color:var(--mc)}
.md-p p{margin:0 0 9px;line-height:1.5}.md-p p:last-child{margin:0}.md-p p small{display:block;color:var(--mute);font-size:14px}.md-st{display:inline-block;padding:5px 12px;border-radius:14px;background:var(--panel2);color:var(--ink2);font-weight:700;font-size:14.5px}
.md-t{display:inline-block;margin-top:5px;padding:2px 9px;border-radius:10px;font-size:13px!important;font-weight:700;color:var(--violet)!important;background:color-mix(in srgb,var(--violet) 14%,transparent)}.md-r{padding:13px 0;border-bottom:1px solid var(--line);font-size:15px;line-height:1.6;color:var(--ink2)}.md-r b{color:var(--ink)}
.md-x{color:var(--mute);font-size:14.5px;margin:12px 0 0;line-height:1.55}@media(max-width:760px){.md-p{grid-template-columns:minmax(0,1fr) 128px;gap:8px 16px}.md-p>:last-child{grid-column:1/-1}}`;
const cache={};
async function load(f){return cache[f]||(cache[f]=await (await fetch(f)).json())}
function person(p,esc,rev,inj){if(/^(out|doubtful)/i.test(inj||''))p={...p,m:null};const c=p.m==null?'':p.m<0?'var(--bad)':p.m>0?'var(--good)':'var(--mute)';
  return `<div class="md-p"${c?` style="--mc:${c}"`:''}><div class="md-n"><b>${esc(p.n)}</b><span>${esc(p.p)}, ${esc(p.t)}</span>${rev?'<br><span class="md-t">Revenge game</span>':''}</div><div>${p.m==null?`<span class="md-st">${esc(inj||p.st||'In doubt')}</span>`:`<div class="md-s" role="img" aria-label="Mood: ${W[p.m]}"><i style="left:calc((100% - 26px)*${(p.m+2)/4})"></i></div><span class="md-l">${W[p.m]}</span>`}</div><div>${(p.w||[]).map(w=>`<p>${esc(w.t)}<small>${esc(K[w.k]||'News')}, ${esc(w.d)}, <a href="${esc(w.u)}" target="_blank" rel="noopener">${esc(w.s)}</a></small></p>`).join('')}</div></div>`}
const byMood=(a,b)=>Math.abs(b.m??-1)-Math.abs(a.m??-1);
async function render(M,lg,C){const {S,esc,normName:nn,loadNBA}=C;if(!document.getElementById('md-css')){const s=document.createElement('style');s.id='md-css';s.textContent=css;document.head.appendChild(s)}
  const nba=lg==='nba';let D;try{D=await load(nba?'nbamood.json':'mood.json');if(nba)await loadNBA()}catch(e){M.innerHTML='<h1>Mood</h1><p>The reads didn’t load. Reload the page, or check back after the next update.</p>';return}
  if(location.hash!==(nba?'#nba-mood':'#mood'))return;
  let games,rest=[];const t12=t=>{let[h,m]=t.split(':').map(Number);return ((h+11)%12+1)+':'+String(m).padStart(2,'0')+(h>=12?' PM':' AM')};
  if(nba){const G=S.nba.slate.games;games=G.map(g=>({a:g.away,h:g.home,when:t12(g.tip.slice(11,16))+' ET'}));const on=new Set(G.flatMap(g=>[g.away,g.home]));rest=D.players.filter(p=>!on.has(p.t))}
  else games=D.games.filter(g=>Date.now()<Date.parse(g.date+'T'+g.time+':00-05:00')+4*36e5).map(g=>({a:g.a,h:g.h,when:g.day+' '+t12(g.time)+' ET'}));
  const injOf=p=>{if(!nba)return '';const x=S.nba.players.find(y=>y.team===p.t&&nn(y.name)===nn(p.n));return x&&x.inj?String(x.inj).replace(/injury management/i,'rest or injury'):''};
  const block=g=>{const on=x=>x.t===g.a||x.t===g.h,P=D.players.filter(on).sort(byMood),R=(D.revenge||[]).filter(on).filter(x=>x.g&&!x.x&&/QB|RB|WR|TE/.test(x.p)&&x.r>=.35),none=(D.none||[]).filter(on);
    if(!P.length&&!R.length)return '';const lone=R.filter(x=>!P.some(p=>p.t===x.t&&nn(p.n)===nn(x.n)));
    return `<section class="md-g nofold"><h2><span>${esc(g.a)} at ${esc(g.h)}</span><small>${esc(g.when)}</small></h2>${P.map(p=>person(p,esc,R.some(x=>x.t===p.t&&nn(x.n)===nn(p.n)),injOf(p))).join('')}${lone.length?`<div class="md-r"><span class="md-t" style="margin:0 8px 0 0">Revenge games</span>${lone.map(x=>`<b>${esc(x.n)}</b>, ${esc(x.p)}, ${esc(x.t)} (${x.g} game${x.g===1?'':'s'} for ${esc(x.o)}, last in ${esc(x.l)})`).join('; ')}</div>`:''}${none.length?`<p class="md-x">No read yet: ${none.map(x=>esc(x.n)+' ('+esc(x.t)+')').join(', ')}</p>`:''}</section>`};
  const body=games.map(block).join(''),quiet=games.filter(g=>!block(g));
  M.innerHTML=`<div class="crumb"><a href="#${nba?'nba':'week'}">${nba?'NBA':'NFL'}</a> › Mood</div><h1>Player mood</h1><p class="lede">How players sound going into the next game: their own quotes and posts as reported in the news, plus beat writers. Every read links to its source.</p>
   <div class="md-sw" role="group" aria-label="League"><a href="#mood"${nba?'':' aria-current="true"'}>NFL</a><a href="#nba-mood"${nba?' aria-current="true"':''}>NBA</a></div>
   <p class="note">${nba?'':'Week '+esc(D.week)+'. '}Updated ${esc(D.built)}. ${D.players.length} players.</p>${body||'<div class="card empty">No reads for the next games yet. They go up as the news comes in.</div>'}
   ${rest.length?`<section class="md-g nofold"><h2><span>Not playing today</span></h2>${rest.sort(byMood).map(p=>person(p,esc,false,injOf(p))).join('')}</section>`:''}
   ${quiet.length&&body?`<p class="md-x">Nothing yet for ${quiet.map(g=>esc(g.a)+' at '+esc(g.h)).join(', ')}.</p>`:''}
   <p class="note">Mood covers what players say about football and basketball: role, confidence, team. It’s our read of public words, not a fact about how anyone feels, and we leave private life out of it. Hurt or doubtful players show their status instead. It never changes a projection, and research on mood and performance is mixed, so use it to break a tie.</p>`}
window.SJMood={render};
})();
