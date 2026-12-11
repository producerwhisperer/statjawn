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
  const cache={};let lastAt=0,timer=null;

  async function pull(lg,date){
    const key=lg+'|'+(lg==='nba'?date:'');
    try{
      const ac=new AbortController(),t=setTimeout(()=>ac.abort(),8000);
      const r=await fetch(FEEDS[lg](date||''),{signal:ac.signal,cache:'no-store'});clearTimeout(t);
      if(!r.ok){cache[key]=cache[key]||{};return}
      const j=await r.json(),m={};
      for(const ev of j.events||[]){
        const c=ev.competitions?.[0];if(!c)continue;
        const side=h=>c.competitors.find(x=>x.homeAway===h)||{};
        const A=side('away'),H=side('home'),ab=x=>{const a=x.team?.abbreviation||'';return FIX[lg][a]||a};
        const st=c.status?.type||ev.status?.type||{};
        m[ab(A)+'@'+ab(H)]={state:st.state,detail:st.shortDetail||st.detail||'',a:+A.score,h:+H.score};
      }
      cache[key]=m;lastAt=Date.now();
    }catch(e){cache[key]=cache[key]||{};/* offline or blocked: keep projections */}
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
      if(ft)ft.innerHTML=(fin?'':'<span class="lv-dot"></span>')+(g.detail.replace(/</g,'&lt;')||(fin?'Final':'Live'));
      a.classList.toggle('lv-on',!fin);a.classList.toggle('lv-fin',fin);
      const p=a.dataset.proj.split('|');a.title=`Projected ${p[0]}–${p[1]}`;
    });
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
    document.querySelectorAll('.tick a[data-lg]').forEach(a=>L.add(a.dataset.lg+'|'+(a.dataset.lg==='nba'?a.dataset.d:'')));
    return [...L];
  }

  let busy=false;
  async function tick(){
    if(busy)return;busy=true;try{await tick0()}finally{busy=false}
  }
  async function tick0(){
    clearTimeout(timer);
    if(document.hidden){timer=setTimeout(tick,60000);return}
    const W=wanted();
    await Promise.all(W.map(k=>{const [lg,d]=k.split('|');return pull(lg,d)}));
    const {live}=paint();
    timer=setTimeout(tick,live?30000:300000);
  }

  // repaint whenever the app re-renders a page
  let raf=0;
  obs=new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
    const W=wanted();if(W.some(k=>!(k in cache)))tick();else paint();
  })});OBS();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
  tick();
})();
