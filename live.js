/* Stat Jawn — live scores for statjawn.com.
   Pulls ESPN's public scoreboards in the browser and paints live and final scores onto every
   game card on the page (homepage slates, the weekly hub strip, NBA tonight). Only loaded on the
   public site; the claude.ai version keeps its scheduled updates. Fails quietly: if a feed can't
   be reached, the cards just keep showing projections. */
(function(){
  const FEEDS={
    nfl:()=>'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
    nba:d=>'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates='+d.replace(/-/g,'')
  };
  const FIX={nfl:{LAR:'LA',WSH:'WAS'},nba:{}};
  const esc=x=>String(x??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
  const cache={};let lastAt=0,timer=null,bad=false;
  const SEL='.tick a[data-lg],.nb-g[data-lg],.ev[data-lg],.pd[data-lg]',keyOf=(lg,d)=>lg+'|'+(lg==='nba'?d||'':'');
  // the home page's big game reads its score from here
  window.SJLive={get:(lg,d,a,h)=>cache[keyOf(lg,d)]?.[a+'@'+h]};

  async function pull(lg,date){
    const key=lg+'|'+(lg==='nba'?date:'');
    try{
      const ac=new AbortController(),t=setTimeout(()=>ac.abort(),8000);
      const r=await fetch(FEEDS[lg](date||''),{signal:ac.signal,cache:'no-store'});clearTimeout(t);
      if(!r.ok){cache[key]=cache[key]||{};bad=true;return}
      const j=await r.json(),m={};
      for(const ev of j.events||[]){
        const c=ev.competitions?.[0];if(!c)continue;
        const side=h=>c.competitors.find(x=>x.homeAway===h)||{};
        const A=side('away'),H=side('home'),ab=x=>{const a=x.team?.abbreviation||'';return FIX[lg][a]||a};
        const st=c.status?.type||ev.status?.type||{};
        m[ab(A)+'@'+ab(H)]={id:ev.id,state:st.state,detail:st.shortDetail||st.detail||'',a:+A.score,h:+H.score};
      }
      cache[key]=m;lastAt=Date.now();
    }catch(e){bad=true;cache[key]=cache[key]||{};/* offline or blocked: keep projections */}
  }

  let obs=null;const OBS=()=>obs&&obs.observe(document.body,{childList:true,subtree:true});
  function paint(){obs&&obs.disconnect();try{return paint0()}finally{OBS()}}
  function paint0(){
    let any=false,live=false;
    document.querySelectorAll('.tick a[data-lg]').forEach(a=>{
      const lg=a.dataset.lg,key=lg+'|'+(lg==='nba'?a.dataset.d:''),g=cache[key]?.[a.dataset.a+'@'+a.dataset.h];
      if(!g||g.state==='pre')return;
      any=true;if(g.state==='in')live=true;
      const sc=a.querySelectorAll('.sc');if(sc.length<2)return;
      if(!a.dataset.proj)a.dataset.proj=sc[0].textContent+'|'+sc[1].textContent;
      sc[0].textContent=g.a;sc[1].textContent=g.h;
      const fin=g.state==='post';
      sc[0].className='sc'+(fin?(g.a>g.h?' lv-w':' lv-l'):'');sc[1].className='sc'+(fin?(g.h>g.a?' lv-w':' lv-l'):'');
      const ft=a.querySelector('.ft');
      if(ft)ft.innerHTML=(fin?'':'<span class="lv-dot"></span>')+esc(g.detail||(fin?'Final':'Live'));
      a.classList.toggle('lv-on',!fin);a.classList.toggle('lv-fin',fin);
      const p=a.dataset.proj.split('|');a.title=`Projected ${p[0]}–${p[1]}`;
    });
    // NBA Tonight cards: score and clock up top, what we said before tip underneath
    document.querySelectorAll('.nb-g[data-lg]').forEach(c=>{
      const D=c.dataset,g=cache[keyOf(D.lg,D.d)]?.[D.a+'@'+D.h];
      if(!g||g.state==='pre')return;
      any=true;const fin=g.state==='post';if(!fin)live=true;
      const em=c.querySelectorAll('.nb-tm em');if(em.length<2)return;
      if(!D.proj)D.proj=em[0].textContent+'|'+em[1].textContent;
      const p=D.proj.split('|').map(Number),n=[...c.querySelectorAll('.nb-tm b')].map(x=>x.textContent),pk=p[1]>p[0]?1:0,won=(g.h>g.a?1:0)===pk;
      em[0].textContent=g.a;em[1].textContent=g.h;
      em[0].className=fin&&g.a<g.h?'lv-l':'';em[1].className=fin&&g.h<g.a?'lv-l':'';
      const st=c.querySelector('.nb-st');if(st)st.innerHTML=(fin?'':'<span class="lv-dot"></span>')+esc(g.detail||(fin?'Final':'Live'));
      c.querySelector('.pj')?.remove();
      let u=c.querySelector('.nb-lv');if(!u){u=document.createElement('p');u.className='nb-lv';c.querySelector('.nb-gm').before(u)}
      u.innerHTML=`Before tip-off we had the ${esc(n[pk])} by ${Math.abs(D.line??p[1]-p[0]).toFixed(1)}.${fin?won?' <b class="up">Right pick</b>':' <b class="dn">Wrong pick</b>':''} <a href="#lg-nba-g${esc(g.id)}">Box score</a>`;
      c.classList.toggle('lv-on',!fin);
    });
    // home strip: live games first, then the next games up, then finals, then later days
    document.querySelectorAll('.hx-tick').forEach(t=>{
      const A=[...t.querySelectorAll('a[data-lg]')];if(A.length<2||t.contains(document.activeElement))return;
      const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
      const r=a=>a.matches('.lv-on')?0:a.matches('.lv-fin')?2:a.dataset.d<=day?1:3;
      const B=A.map((a,i)=>[r(a),i,a]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]).map(x=>x[2]);
      if(B.some((a,i)=>a!==A[i])){const top=t.scrollLeft<8;t.style.scrollSnapType='none';B.forEach(a=>t.appendChild(a));if(top)t.scrollLeft=0;setTimeout(()=>{if(top)t.scrollLeft=0;t.style.scrollSnapType=''},60)}
    });
    document.querySelectorAll('.ev[data-lg],.pd[data-lg]').forEach(e=>{const D=e.dataset,g=cache[keyOf(D.lg,D.d)]?.[D.a+'@'+D.h];if(g?.state==='in')live=true});
    document.querySelectorAll('.hslate .hs-m').forEach(m=>{
      let s=m.querySelector('.lv-stamp');
      const has=m.closest('.hslate').querySelector('.tick a.lv-on,.tick a.lv-fin');
      if(!has){s?.remove();return}
      if(!s){s=document.createElement('span');s.className='lv-stamp';m.appendChild(s)}
      s.textContent=' · live scores '+new Date(lastAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
    });
    return {any,live};
  }

  function wanted(){
    const L=new Set();
    document.querySelectorAll(SEL).forEach(a=>L.add(a.dataset.lg+'|'+(a.dataset.lg==='nba'?a.dataset.d:'')));
    return [...L];
  }

  let busy=false;
  async function tick(){
    if(busy)return;busy=true;try{await tick0()}finally{busy=false}
  }
  async function tick0(){
    clearTimeout(timer);
    if(document.hidden){timer=setTimeout(tick,60000);return}
    const W=wanted();bad=false;
    await Promise.all(W.map(k=>{const [lg,d]=k.split('|');return pull(lg,d)}));
    const {live}=paint();dispatchEvent(new Event('sjlive'));
    timer=setTimeout(tick,live||bad?30000:120000);
  }

  // repaint whenever the app re-renders a page
  let raf=0;
  obs=new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const W=wanted();if(W.some(k=>!(k in cache)))tick();else paint();
  })});OBS();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
  addEventListener('pageshow',e=>{if(e.persisted)tick()});addEventListener('online',()=>tick());
  tick();
})();
