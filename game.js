/* Jawnball: a small retro 7-on-7 football game for Stat Jawn members.
   Teams are cities only (no team names, logos or brand colors). Each city's speed and strength
   come from its real season numbers, passed in by the app. */
(function () {
  'use strict';
  const FW = 40, SC = 6, VW = 480, VH = 270, TOP = 15;           // field width (yd), px per yard, low-res canvas
  const PAL = [
    { n: 'Red', c: '#d83a34', h: '#9e211d', p: '#f4f1ea' }, { n: 'Royal', c: '#2f63e0', h: '#1b3f99', p: '#e9eef9' },
    { n: 'Orange', c: '#f2861e', h: '#b45a07', p: '#2a2a2a' }, { n: 'Purple', c: '#8048d8', h: '#52279a', p: '#f0eaf9' },
    { n: 'Teal', c: '#17a5a5', h: '#0b6b6b', p: '#f2f7f7' }, { n: 'Black', c: '#2a2d34', h: '#111317', p: '#c9ced6' },
    { n: 'White', c: '#f1f1ef', h: '#c8c9cc', p: '#2b3a67' }, { n: 'Gold', c: '#e5b622', h: '#9c7a0c', p: '#262626' },
    { n: 'Navy', c: '#263a7a', h: '#141f45', p: '#d8dbe3' }, { n: 'Kelly', c: '#2eb352', h: '#16722f', p: '#ffffff' },
    { n: 'Maroon', c: '#86223c', h: '#4f1022', p: '#efe3d0' }, { n: 'Silver', c: '#aab1bd', h: '#6e7684', p: '#1d2433' }];
  const OPLAYS = { in: 'Inside run', out: 'Outside run', qk: 'Quick pass', dp: 'Deep pass' };
  const DPLAYS = { in: 'Stop the inside run', out: 'Stop the outside run', qk: 'Short coverage', dp: 'Deep coverage' };
  const KEYMAP = { in: '1', out: '2', qk: '3', dp: '4' };
  const SPD = { QB: 6.6, RB: 7.8, WR: 8.0, OL: 5.0, DL: 5.6, LB: 7.0, CB: 7.7 };
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));
  const store = { get(k, d) { try { const v = localStorage.getItem('sbx_jb_' + k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
    set(k, v) { try { localStorage.setItem('sbx_jb_' + k, JSON.stringify(v)) } catch (e) {} } };

  let R = null;            // root bindings
  let G = null;            // game state
  let raf = 0, last = 0, keys = {}, presses = [], joy = { x: 0, y: 0 }, audio = null;

  /* ------------------------------------------------ sound */
  function snd(kind) {
    if (store.get('mute', false)) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
      o.connect(g); g.connect(audio.destination); o.type = 'square';
      const seq = { whistle: [[1800, .0, .09], [2200, .09, .18]], hit: [[110, 0, .07]], td: [[523, 0, .12], [659, .12, .24], [784, .24, .5]],
        snap: [[300, 0, .05]], bad: [[220, 0, .15], [165, .15, .35]], good: [[660, 0, .1], [880, .1, .22]] }[kind] || [[440, 0, .1]];
      g.gain.setValueAtTime(.0001, t);
      seq.forEach(([f, a, b]) => { o.frequency.setValueAtTime(f, t + a); g.gain.setValueAtTime(.06, t + a); g.gain.setValueAtTime(.0001, t + b - .01) });
      o.start(t); o.stop(t + seq[seq.length - 1][2]);
    } catch (e) {}
  }

  /* ------------------------------------------------ styles */
  const CSS = `
.jb{--jy:#ffd60a;color:var(--ink,#e8ecf5)}
.jb [hidden]{display:none!important}
.jb h2{margin:0 0 4px}
.jb .jb-intro{color:var(--ink2,#b6bfd2);max-width:62ch;margin:0 0 18px}
.jb-teams{display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:stretch}
.jb-vs{align-self:center;font-weight:800;font-size:22px;color:var(--mute,#8590a6)}
.jb-tc{background:var(--panel,#111829);border:1px solid var(--line,#25304a);border-radius:12px;padding:14px}
.jb-tc label{display:block;font-size:13px;color:var(--mute,#8590a6);margin-bottom:6px}
.jb-tc select{width:100%;min-height:42px;font-size:16px;border-radius:8px;border:1px solid var(--line,#25304a);background:var(--panel2,#0d1322);color:inherit;padding:0 10px}
.jb-rat{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;margin:12px 0;font-size:13.5px}
.jb-rat b{font-weight:700}.jb-rat span{color:var(--ink2,#b6bfd2)}
.jb-sw{display:flex;flex-wrap:wrap;gap:6px}
.jb-sw button{width:28px;height:28px;border-radius:50%;border:2px solid transparent;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(0,0,0,.35)}
.jb-sw button:disabled{opacity:.22;cursor:not-allowed}
.jb-sw button[aria-pressed=true]{border-color:var(--jy);transform:scale(1.08)}
.jb-sw button:focus-visible{outline:2px solid var(--jy);outline-offset:2px}
.jb-opts{display:flex;flex-wrap:wrap;gap:18px;margin:18px 0}
.jb-seg{display:inline-flex;border:1px solid var(--line,#25304a);border-radius:10px;overflow:hidden}
.jb-seg button{all:unset;cursor:pointer;padding:8px 14px;font-size:14px}
.jb-seg button[aria-pressed=true]{background:var(--jy);color:#0b0f1c;font-weight:700}
.jb-seg button:focus-visible{outline:2px solid var(--jy);outline-offset:-2px}
.jb-ol{font-size:13px;color:var(--mute,#8590a6);margin-bottom:6px}
.jb-go{font-size:17px!important;padding:12px 26px!important}
.jb-hud{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;background:#070a14;border:1px solid #1c2540;border-bottom:0;border-radius:12px 12px 0 0;padding:8px 14px;font-variant-numeric:tabular-nums}
.jb-sc{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px}.jb-sc.r{justify-content:flex-end}
.jb-sc i{width:12px;height:12px;border-radius:3px;display:inline-block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.4)}
.jb-sc .pos{width:8px;height:8px;border-radius:50%;background:var(--jy);visibility:hidden}.jb-sc .pos.on{visibility:visible}
.jb-mid{text-align:center;font-size:13px;line-height:1.35;color:#c9d1e3}.jb-mid b{color:#fff;font-size:15px}
.jb-stage{position:relative;background:#06090f;border:1px solid #1c2540;border-radius:0 0 12px 12px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.jb-stage canvas{display:block;margin:0 auto;width:min(100%,calc((100dvh - 150px) * 16 / 9));}
@media (orientation:landscape) and (max-height:520px){body.jb-live .bar,body.jb-live .bnav,body.jb-live .jb-bar,body.jb-live .jb-log,body.jb-live .jb-rot{display:none!important}body.jb-live .jb-stage canvas{width:min(100%,calc((100dvh - 44px) * 16 / 9))}body.jb-live #main{padding-top:0!important}}
.jb-stage canvas{min-width:min(100%,420px);aspect-ratio:16/9;image-rendering:pixelated;image-rendering:crisp-edges}
.jb-call{position:absolute;inset:0;background:rgba(4,7,14,.82);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:12px}
.jb-call h3{margin:0;font-size:clamp(15px,2.2vw,20px);text-align:center}
.jb-call .sit{color:#c9d1e3;font-size:13px;text-align:center}
.jb-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:min(720px,100%)}
.jb-card{all:unset;cursor:pointer;background:#0f1628;border:1px solid #2a3658;border-radius:10px;padding:8px;text-align:center;font-size:13px;font-weight:700;color:#e8ecf5}
.jb-card:hover,.jb-card:focus-visible{border-color:var(--jy);outline:none;background:#152040}
.jb-card svg{display:block;width:100%;height:auto;margin-bottom:4px}
.jb-card kbd{display:inline-block;margin-right:4px;font:600 11px/1.4 inherit;padding:0 5px;border-radius:4px;background:#26314f;color:#c9d1e3}
.jb.touch .jb-card kbd{display:none}
.jb-k4{display:flex;gap:8px}.jb-k4 .jb-card{padding:8px 16px}
.jb-banner{position:absolute;left:0;right:0;top:38%;text-align:center;pointer-events:none;font-weight:900;font-stretch:75%;letter-spacing:.02em;color:var(--jy);
 font-size:clamp(26px,6.5vw,64px);text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.6);animation:jbpop .35s ease-out}
.jb-banner small{display:block;font-size:.34em;color:#fff;font-weight:700;letter-spacing:.04em;margin-top:2px}
@keyframes jbpop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}
.jb-touch{position:absolute;inset:auto 0 0 0;height:46%;display:none;pointer-events:none}
.jb.touch.live .jb-touch{display:block}
.jb-call{z-index:3}.jb-banner{z-index:2}
.jb-joy{position:absolute;left:4%;bottom:10%;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.08);border:2px solid rgba(255,255,255,.18);pointer-events:auto}
.jb-joy i{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,214,10,.5)}
.jb-btn{position:absolute;bottom:12%;width:72px;height:72px;border-radius:50%;border:2px solid rgba(255,255,255,.35);background:rgba(255,214,10,.4);color:#fff;font-weight:800;font-size:13px;line-height:1.1;padding:0 4px;pointer-events:auto;touch-action:none;text-shadow:0 1px 2px #000}
.jb-btn[hidden]{display:none}
.jb-btn.a{right:4%}.jb-btn.b{right:calc(4% + 84px);bottom:26%;width:60px;height:60px;background:rgba(255,255,255,.18);font-size:12px}
.jb-bar{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;margin-top:10px}
.jb-help{font-size:12.5px;color:var(--mute,#8590a6)}.jb-help kbd{font:600 11px/1.4 inherit;padding:0 5px;border-radius:4px;background:var(--panel2,#1a2238);border:1px solid var(--line,#25304a)}
.jb-log{margin-top:10px;font-size:13.5px;color:var(--ink2,#b6bfd2);min-height:3.6em}
.jb-log div:first-child{color:var(--ink,#e8ecf5);font-weight:600}
.jb-final{text-align:center;padding:10px 0}
.jb-final .big{font-size:clamp(30px,5vw,52px);font-weight:900;font-stretch:80%;margin:6px 0}
.jb-final table{margin:16px auto;border-collapse:collapse;min-width:min(440px,100%)}
.jb-final td,.jb-final th{padding:7px 12px;border-bottom:1px solid var(--line,#25304a);text-align:right;font-variant-numeric:tabular-nums}
.jb-final th:first-child,.jb-final td:first-child{text-align:left}
.jb-rot{display:none;font-size:12.5px;color:var(--mute,#8590a6);margin-top:6px}
@media (max-width:700px){.jb-teams{grid-template-columns:1fr}.jb-vs{text-align:center}.jb-cards{grid-template-columns:repeat(2,minmax(0,1fr))}.jb-card svg{display:none}.jb-sc{font-size:17px}}
@media (orientation:portrait) and (pointer:coarse){.jb-rot{display:block}}
@media (max-height:520px){.jb-card svg{display:none}.jb-card{padding:10px 8px;font-size:14px}.jb-call{gap:6px}.jb-call h3{font-size:15px}}
@media (prefers-reduced-motion:reduce){.jb-banner{animation:none}}`;

  /* ------------------------------------------------ setup screen */
  function mount(root, opts) {
    stop();
    const teams = opts.teams;
    if (!document.getElementById('jb-css')) { const s = document.createElement('style'); s.id = 'jb-css'; s.textContent = CSS; document.head.appendChild(s) }
    const saved = store.get('setup', null) || {};
    const pick = { u: saved.u && teams.find(t => t.code === saved.u) ? saved.u : 'PHI', c: saved.c && teams.find(t => t.code === saved.c) ? saved.c : 'DAL',
      uc: saved.uc ?? 7, cc: saved.cc ?? 4, diff: saved.diff || 'pro', q: saved.q || 3 };
    if (pick.u === pick.c) pick.c = teams.find(t => t.code !== pick.u).code;
    root.innerHTML = `<div class="jb ${matchMedia('(pointer:coarse)').matches ? 'touch' : ''}" id="jb"><div class="jb-setup"></div><div class="jb-game" hidden></div></div>`;
    R = { root, teams, el: root.querySelector('#jb'), season: opts.season };
    const S = R.el.querySelector('.jb-setup');
    const card = (side) => {
      const code = pick[side], t = teams.find(x => x.code === code), ci = pick[side + 'c'];
      return `<div class="jb-tc"><label for="jb-${side}">${side === 'u' ? 'Your city' : 'Opponent'}</label>
        <select id="jb-${side}">${teams.map(x => `<option value="${x.code}" ${x.code === code ? 'selected' : ''}>${x.city}</option>`).join('')}</select>
        <div class="jb-rat"><b>Offense</b><span>${ord(t.offRank)} in points (${t.ppg.toFixed(1)} a game)</span><b>Run game</b><span>${ord(t.runRank)} in rushing efficiency</span>
        <b>Pass game</b><span>${ord(t.passRank)} in passing efficiency</span><b>Defense</b><span>${ord(t.defRank)} in points allowed (${t.papg.toFixed(1)})</span></div>
        <div class="jb-ol">Jersey color</div><div class="jb-sw" role="group" aria-label="${side === 'u' ? 'Your' : 'Opponent'} jersey color">${PAL.map((p, i) => `<button type="button" data-sw="${side}:${i}" style="background:${p.c}" aria-label="${p.n}" aria-pressed="${i === ci}" ${i === pick[(side === 'u' ? 'c' : 'u') + 'c'] ? 'disabled title="Taken by the other team"' : ''}></button>`).join('')}</div></div>`;
    };
    const seg = (key, vals) => `<div class="jb-seg" role="group">${vals.map(([v, l]) => `<button type="button" data-seg="${key}:${v}" aria-pressed="${String(pick[key]) === String(v)}">${l}</button>`).join('')}</div>`;
    const draw = () => {
      S.innerHTML = `<h2>Jawnball</h2><p class="jb-intro">Pick a city, pick your colors and play four quarters of 7-on-7. Speed, blocking and tackling come from each city's real ${R.season} numbers, so the good teams play like it.</p>
        <div class="jb-teams">${card('u')}<div class="jb-vs">vs</div>${card('c')}</div>
        <div class="jb-opts"><div><div class="jb-ol">Difficulty</div>${seg('diff', [['rookie', 'Rookie'], ['pro', 'Pro'], ['allpro', 'All-Pro']])}</div>
        <div><div class="jb-ol">Quarter length</div>${seg('q', [[2, '2 min'], [3, '3 min'], [5, '5 min']])}</div></div>
        <button class="btn pri jb-go" id="jb-go">Kick off</button>
        <p class="jb-help" style="margin-top:14px">Keyboard: <kbd>←↑→↓</kbd> or <kbd>WASD</kbd> to move, <kbd>Space</kbd> to throw, dive and break tackles (tap it fast), <kbd>Shift</kbd> to switch receiver or defender, <kbd>1</kbd>–<kbd>4</kbd> to call plays, <kbd>P</kbd> to pause. On a phone, use the stick and the A and B buttons.</p>`;
      S.querySelector('#jb-u').onchange = e => { pick.u = e.target.value; if (pick.u === pick.c) pick.c = teams.find(x => x.code !== pick.u).code; draw() };
      S.querySelector('#jb-c').onchange = e => { pick.c = e.target.value; if (pick.u === pick.c) pick.u = teams.find(x => x.code !== pick.c).code; draw() };
      S.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => { const [s, i] = b.dataset.sw.split(':'); pick[s + 'c'] = +i; draw(); S.querySelector(`[data-sw="${s}:${i}"]`)?.focus() });
      S.querySelectorAll('[data-seg]').forEach(b => b.onclick = () => { const [k, v] = b.dataset.seg.split(':'); pick[k] = k === 'q' ? +v : v; draw() });
      S.querySelector('#jb-go').onclick = () => { store.set('setup', pick); start(pick) };
    };
    draw();
  }

  /* ------------------------------------------------ game */
  function teamObj(code, ci, cpu, diff) {
    const t = R.teams.find(x => x.code === code), m = r => 1 + .07 * (16.5 - r) / 15.5;
    const dm = cpu ? ({ rookie: .9, pro: 1, allpro: 1.07 })[diff] : 1;
    return { ...t, col: PAL[ci], cpu, run: m(t.runRank) * dm, pass: m(t.passRank) * dm, ol: m(t.offRank), def: m(t.defRank) * dm,
      score: 0, st: { pass: 0, rush: 0, to: 0, plays: 0, first: 0 } };
  }
  function start(pick) {
    const T = { U: teamObj(pick.u, pick.uc, false, pick.diff), C: teamObj(pick.c, pick.cc, true, pick.diff) };
    G = { T, diff: pick.diff, qlen: pick.q * 60, q: 1, clock: pick.q * 60, poss: 'U', first: 'U', ball: 25, down: 1, togo: 10,
      mode: 'call', log: [], calls: { in: 0, out: 0, qk: 0, dp: 0 }, paused: false, over: false, ot: false };
    R.el.querySelector('.jb-setup').hidden = true;
    const gm = R.el.querySelector('.jb-game'); gm.hidden = false;
    gm.innerHTML = `<div class="jb-hud"><div class="jb-sc"><i style="background:${T.U.col.c}"></i><span>${T.U.abbr}</span><b data-s="U">0</b><span class="pos" data-p="U"></span></div>
      <div class="jb-mid"><b data-clock></b><div data-sit></div></div>
      <div class="jb-sc r"><span class="pos" data-p="C"></span><b data-s="C">0</b><span>${T.C.abbr}</span><i style="background:${T.C.col.c}"></i></div></div>
      <div class="jb-stage"><canvas width="${VW}" height="${VH}" aria-label="Jawnball field"></canvas><div class="jb-call" hidden></div><div class="jb-banner" hidden></div>
      <div class="jb-touch"><div class="jb-joy"><i></i></div><button class="jb-btn b" data-tb="B">Next</button><button class="jb-btn a" data-tb="A">Throw</button></div></div>
      <p class="jb-rot">Turn your phone sideways for a bigger field.</p>
      <div class="jb-bar"><span class="jb-help"><kbd>Space</kbd> throw / dive / break tackles · <kbd>Shift</kbd> switch · <kbd>P</kbd> pause</span>
      <span style="display:flex;gap:8px"><button class="btn ghost sm" data-act="mute">${store.get('mute', false) ? 'Sound off' : 'Sound on'}</button><button class="btn ghost sm" data-act="pause">Pause</button><button class="btn ghost sm" data-act="quit">Quit</button></span></div>
      <div class="jb-log" aria-live="polite"></div>`;
    R.cv = gm.querySelector('canvas'); R.cx = R.cv.getContext('2d'); R.cx.imageSmoothingEnabled = false;
    R.call = gm.querySelector('.jb-call'); R.ban = gm.querySelector('.jb-banner'); R.logEl = gm.querySelector('.jb-log'); R.gm = gm;
    gm.querySelector('[data-act=mute]').onclick = e => { const m = !store.get('mute', false); store.set('mute', m); e.target.textContent = m ? 'Sound off' : 'Sound on' };
    gm.querySelector('[data-act=pause]').onclick = () => togglePause();
    gm.querySelector('[data-act=quit]').onclick = () => { stop(); mount(R.root, { teams: R.teams, season: R.season }) };
    bindInput(gm);
    crowd();
    addLog(`Kickoff: ${T.U.city} receives. Touchback, ball on the 25.`);
    hud(); callScreen(); last = performance.now(); raf = requestAnimationFrame(loop);
    if (R.el.classList.contains('touch')) { const h = gm.querySelector('.jb-hud'), bar = document.querySelector('.bar'); scrollTo(0, h.getBoundingClientRect().top + scrollY - (bar ? bar.offsetHeight : 0) - 4) }
  }

  /* ------------------------------------------------ input */
  function onKey(e) {
    if (!G || !R || !document.body.contains(R.el)) return;
    const k = e.key.toLowerCase(), down = e.type === 'keydown';
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && G.mode !== 'final') e.preventDefault();
    if (down && !e.repeat) {
      if (k === ' ' || k === 'j') presses.push('A');
      if (k === 'shift' || k === 'k') presses.push('B');
      if (k === 'p' || k === 'escape') togglePause();
      if (G.mode === 'call' && !R.call.hidden) { const b = R.call.querySelector(`[data-key="${k}"]`); if (b) { e.preventDefault(); b.click() } }
    }
    keys[k] = down;
  }
  function bindInput(gm) {
    addEventListener('keydown', onKey); addEventListener('keyup', onKey);
    addEventListener('blur', blurPause); document.addEventListener('visibilitychange', blurPause);
    const joyEl = gm.querySelector('.jb-joy'), knob = joyEl.querySelector('i'); let jid = null;
    const setJ = (t) => { const r = joyEl.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2);
      const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m } joy = { x: Math.abs(x) < .18 ? 0 : x, y: Math.abs(y) < .18 ? 0 : y }; knob.style.transform = `translate(${x * 33}px,${y * 33}px)` };
    joyEl.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; jid = t.identifier; setJ(t) }, { passive: false });
    joyEl.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === jid) setJ(t) }, { passive: false });
    const endJ = e => { for (const t of e.changedTouches) if (t.identifier === jid) { jid = null; joy = { x: 0, y: 0 }; knob.style.transform = '' } };
    joyEl.addEventListener('touchend', endJ); joyEl.addEventListener('touchcancel', endJ);
    gm.querySelectorAll('[data-tb]').forEach(b => b.addEventListener('touchstart', e => { e.preventDefault(); presses.push(b.dataset.tb); b.style.filter = 'brightness(1.6)'; setTimeout(() => b.style.filter = '', 90) }, { passive: false }));
  }
  let tlab = '';
  function touchLabels() {
    const L = G.play; let a = '', b = '';
    if (L && !L.done) {
      const c = L.ball.st === 'held' ? L.ball.h : null;
      if (G.poss === 'U') {
        if (L.passPlay && !L.thrown && c === L.QB && !L.crossed) { a = 'Throw'; b = 'Next target' }
        else if (c && c === L.ctrl) a = 'Break tackle';
      } else { a = 'Dive'; b = 'Switch player' }
    }
    const k = a + '|' + b; if (k === tlab) return; tlab = k;
    const A = R.gm.querySelector('[data-tb=A]'), B = R.gm.querySelector('[data-tb=B]');
    A.textContent = a; A.hidden = !a; B.textContent = b; B.hidden = !b;
  }
  function blurPause() { if (G && !G.paused && (document.hidden || !document.hasFocus()) && G.mode === 'play') togglePause(true) }
  function togglePause(force) {
    if (!G || G.mode === 'final') return; G.paused = force === true ? true : !G.paused;
    const b = R.gm.querySelector('[data-act=pause]'); if (b) b.textContent = G.paused ? 'Resume' : 'Pause';
    if (G.paused) banner('PAUSED', 'Press P or Resume', 1e9); else R.ban.hidden = true;
  }
  function inputVec() {
    let x = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), y = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (!x && !y) { x = joy.x; y = joy.y }
    const m = Math.hypot(x, y); return m > 1 ? { x: x / m, y: y / m } : { x, y };
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('blur', blurPause); document.removeEventListener('visibilitychange', blurPause);
    removeEventListener('blur', rpBlur); document.removeEventListener('visibilitychange', rpBlur);
    keys = {}; presses = []; joy = { x: 0, y: 0 }; G = null; document.body.classList.remove('jb-live');
  }

  /* ------------------------------------------------ hud, log, banners */
  const off = () => G.T[G.poss], dfn = () => G.T[G.poss === 'U' ? 'C' : 'U'];
  const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  function spotText() { const b = G.ball; if (b === 50) return 'midfield'; return (b < 50 ? off().abbr : dfn().abbr) + ' ' + (b < 50 ? b : 100 - b) }
  function sitText() { const g = G.ball + G.togo >= 100 ? 'Goal' : G.togo; return `${ord(G.down)} & ${g} · ${spotText()}` }
  function hud() {
    const g = R.gm; g.querySelector('[data-s=U]').textContent = G.T.U.score; g.querySelector('[data-s=C]').textContent = G.T.C.score;
    g.querySelector('[data-clock]').textContent = (G.q > 4 ? 'OT' : 'Q' + G.q) + '  ' + mmss(G.clock);
    g.querySelector('[data-sit]').textContent = G.mode === 'final' ? 'Final' : sitText();
    g.querySelector('[data-p=U]').classList.toggle('on', G.poss === 'U'); g.querySelector('[data-p=C]').classList.toggle('on', G.poss === 'C');
  }
  function addLog(t) { G.log.unshift(t); G.log = G.log.slice(0, 3); if (R.logEl) R.logEl.innerHTML = G.log.map(x => `<div>${x}</div>`).join('') }
  let banT = 0;
  function banner(big, small, ms) {
    R.ban.innerHTML = big + (small ? `<small>${small}</small>` : ''); R.ban.hidden = false; R.ban.style.animation = 'none'; void R.ban.offsetWidth; R.ban.style.animation = '';
    clearTimeout(banT); if (ms < 1e8) banT = setTimeout(() => { if (!G || !G.paused) R.ban.hidden = true }, ms);
  }

  /* ------------------------------------------------ play calling */
  function diagram(k, def) {
    const ln = (d, c = '#ffd60a') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    const o = '<circle cx="44" cy="40" r="4" fill="#fff"/><circle cx="36" cy="40" r="4" fill="#fff"/><circle cx="44" cy="30" r="4" fill="#fff"/><circle cx="44" cy="50" r="4" fill="#fff"/><circle cx="46" cy="8" r="4" fill="#fff"/><circle cx="46" cy="72" r="4" fill="#fff"/><circle cx="28" cy="40" r="4" fill="#fff"/>';
    const P = { in: ln('M28 40 L40 40 L96 38'), out: ln('M28 40 L34 62 L58 74 L100 72'), qk: ln('M46 8 L66 8 L84 24') + ln('M46 72 L66 72 L84 56') + ln('M28 40 L30 58 L52 64', '#9fb2d9'),
      dp: ln('M46 8 L112 8') + ln('M46 72 L112 70') };
    const D = { in: ln('M70 30 L52 40') + ln('M70 50 L52 40'), out: ln('M70 26 L56 66') + ln('M70 54 L62 74'), qk: ln('M70 30 L76 30') + ln('M70 50 L76 50') + ln('M62 8 L74 14') + ln('M62 72 L74 66'),
      dp: ln('M62 8 L108 8') + ln('M62 72 L108 72') + ln('M70 30 L90 34') };
    const dfx = '<g fill="none" stroke="#ff8d8d" stroke-width="2"><path d="M60 26l6 6m0-6l-6 6M60 46l6 6m0-6l-6 6M58 4l6 6m0-6l-6 6M58 68l6 6m0-6l-6 6"/></g>';
    return `<svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" rx="6" fill="#145d39"/><path d="M50 2v76" stroke="#fff" stroke-opacity=".35"/>${o}${def ? dfx + D[k] : P[k]}</svg>`;
  }
  function callScreen() {
    G.mode = 'call'; hud(); if (!G.paused) R.ban.hidden = true;
    const userOff = G.poss === 'U', fourth = G.down === 4 && userOff, fgOk = 100 - G.ball <= 40;
    const list = userOff ? OPLAYS : DPLAYS;
    R.call.innerHTML = `<h3>${userOff ? off().city + ' ball: call your play' : 'Defense: guess their play'}</h3><div class="sit">${sitText()}${userOff ? '' : ` · ${off().city} has the ball. Guess right and your defense blows it up.`}</div>
      <div class="jb-cards">${Object.entries(list).map(([k, l]) => `<button class="jb-card" data-call="${k}" data-key="${KEYMAP[k]}">${diagram(k, !userOff)}<kbd>${KEYMAP[k]}</kbd>${l}</button>`).join('')}</div>
      ${fourth ? `<div class="jb-k4"><button class="jb-card" data-call="punt" data-key="5"><kbd>5</kbd>Punt</button>${fgOk ? `<button class="jb-card" data-call="fg" data-key="6"><kbd>6</kbd>Field goal (${100 - G.ball + 17} yd)</button>` : ''}</div>` : ''}`;
    R.call.hidden = false;
    R.call.querySelectorAll('[data-call]').forEach(b => b.onclick = () => { R.call.hidden = true; choose(b.dataset.call) });
    setTimeout(() => R.call.querySelector('[data-call]')?.focus({ preventScroll: true }), 30);
  }
  function cpuOffCall() {
    const t = off(), late = G.q >= 4 && G.clock < 120, behind = t.score < dfn().score;
    if (G.down === 4) {
      const dist = 100 - G.ball + 17;
      if (late && behind && (dfn().score - t.score > 3 || dist > 50)) { /* go for it */ }
      else if (G.ball < 45 && G.togo > 1) return 'punt';
      else if (dist <= 50 && (G.togo > 2 || dist <= 35)) return 'fg';
      else if (G.togo > 3 && G.ball < 60) return 'punt';
    }
    let p = t.passRate; if (G.down >= 3 && G.togo >= 6) p = .85; else if (G.togo <= 2) p = .35; if (G.ball >= 95) p = .4; if (late && behind) p = .8;
    if (Math.random() < p) return Math.random() < (G.togo >= 10 || (late && behind) ? .5 : .3) ? 'dp' : 'qk';
    return Math.random() < .55 ? 'in' : 'out';
  }
  function cpuDefCall(oc) {
    if (G.diff === 'allpro' && Math.random() < .3) { const top = Object.entries(G.calls).sort((a, b) => b[1] - a[1])[0]; if (top[1] > 2) return top[0] }
    if (G.diff === 'rookie' && Math.random() < .5) return ['in', 'out', 'qk', 'dp'].filter(k => k !== oc)[Math.floor(Math.random() * 3)];
    const pass = G.down >= 3 && G.togo >= 6 ? .75 : .5;
    return Math.random() < pass ? (Math.random() < .5 ? 'qk' : 'dp') : (Math.random() < .5 ? 'in' : 'out');
  }
  function choose(k) {
    let oc, dc;
    if (G.poss === 'U') { oc = k; if (G.calls[k] != null) G.calls[k]++; dc = cpuDefCall(oc) }
    else { dc = k; oc = cpuOffCall() }
    if (oc === 'punt') return punt();
    if (oc === 'fg') return fieldGoal();
    snapPlay(oc, dc);
  }

  /* ------------------------------------------------ special teams */
  function nextPoss(ball) { G.poss = G.poss === 'U' ? 'C' : 'U'; G.ball = ball; G.down = 1; G.togo = Math.min(10, 100 - ball) }
  function punt() {
    const t = off(), net = Math.round(rnd(34, 47)); let land = G.ball + net, txt;
    if (land >= 100) { txt = `${t.city} punts into the end zone. Touchback.`; nextPoss(20) }
    else { txt = `${t.city} punts ${net} yards.`; nextPoss(100 - land) }
    runClock(12); snd('whistle'); addLog(txt); banner('PUNT', txt, 1500); afterPlay(1500);
  }
  function fieldGoal() {
    const t = off(), d = 100 - G.ball + 17, p = d <= 30 ? .96 : d <= 40 ? .87 : d <= 47 ? .72 : d <= 53 ? .52 : .3;
    runClock(5);
    if (Math.random() < p) { t.score += 3; addLog(`${t.city}: ${d}-yard field goal is good.`); banner('IT\'S GOOD!', `${d}-yard field goal`, 1700); snd('good'); nextPoss(25) }
    else { addLog(`${t.city}: ${d}-yard field goal is no good.`); banner('NO GOOD', `${d}-yard try`, 1600); snd('bad'); nextPoss(Math.max(20, 100 - G.ball)) }
    afterPlay(1700);
  }

  /* ------------------------------------------------ snap & players */
  function snapPlay(oc, dc) {
    const userOff = G.poss === 'U', d = userOff ? 1 : -1, los = d > 0 ? 10 + G.ball : 110 - G.ball;
    const O = off(), D = dfn(), read = oc === dc;
    const passPlay = oc === 'qk' || oc === 'dp', passGuess = dc === 'qk' || dc === 'dp';
    const mk = (team, role, dx, y, side) => ({ team, role, x: team === 'O' ? los - d * dx : los + d * dx, y, vx: 0, vy: 0, a: Math.random() * 6, stun: 0, cool: 0, shed: 0, eng: null, hold: 0, dive: 0, wp: [], wi: 0, side, face: team === 'O' ? d : -d });
    const P = [];
    const QB = mk('O', 'QB', passPlay ? 6 : 4.5, 20), RB = mk('O', 'RB', passPlay ? 6 : 6.5, passPlay ? 22.5 : 20.4);
    const OL = [mk('O', 'OL', 1, 17.4), mk('O', 'OL', 1, 20), mk('O', 'OL', 1, 22.6)];
    const WR = [mk('O', 'WR', 1, 4.5, 1), mk('O', 'WR', 1, 35.5, -1)];
    const DL = [mk('D', 'DL', 1.1, 17), mk('D', 'DL', 1.1, 20), mk('D', 'DL', 1.1, 23)];
    const LB = [mk('D', 'LB', 5, 14.5, 1), mk('D', 'LB', 5, 25.5, -1)];
    const CB = [mk('D', 'CB', read && passPlay ? 3 : 6, 4.5, 1), mk('D', 'CB', read && passPlay ? 3 : 6, 35.5, -1)];
    P.push(QB, RB, ...OL, ...WR, ...DL, ...LB, ...CB);
    const side = Math.random() < .5 ? 1 : -1;
    // routes (world waypoints)
    const W = (fx, y) => ({ x: los + d * fx, y });
    if (oc === 'qk') { WR.forEach(w => w.wp = [W(6, w.y), W(11, w.y + w.side * 7), W(30, w.y + w.side * 14)]); RB.wp = [W(-3, 20 + side * 8), W(4, 20 + side * 15), W(20, 20 + side * 16)] }
    if (oc === 'dp') { WR.forEach(w => w.wp = [W(16, w.y), W(60, w.y + w.side * 3)]); RB.block = true }
    if (oc === 'in') { const lane = 20 + rnd(-1.6, 1.6); RB.wp = [W(-2.5, lane), W(3, lane)] }
    if (oc === 'out') { RB.wp = [W(-3.5, 20 + side * 9), W(-1, 20 + side * 15), W(6, 20 + side * 16)] }
    if (passPlay) QB.wp = [W(-7, 20)];
    // blocking assignments
    OL.forEach((o, i) => o.tgt = DL[i]);
    if (!passPlay) WR.forEach((w, i) => { w.tgt = CB[i]; w.blocker = true });
    if (RB.block) RB.tgt = LB[side > 0 ? 1 : 0];
    CB.forEach((c, i) => c.man = WR[i]);
    LB.forEach(l => l.zone = { x: los + d * (oc === 'dp' || dc === 'dp' ? 10 : 7), y: l.y });
    const am = (t) => t.cpu ? 1 : 1;
    P.forEach(p => {
      const team = p.team === 'O' ? O : D;
      let m = p.team === 'O' ? (p.role === 'RB' ? team.run : p.role === 'WR' || p.role === 'QB' ? team.pass : team.ol) : team.def;
      if (p.team === 'D' && read) m *= 1.13;
      p.spd = SPD[p.role] * m * am(team); p.str = p.team === 'O' ? (p.role === 'RB' ? team.run : team.ol) : team.def;
    });
    G.play = { oc, dc, read, passPlay, passGuess, d, los, P, QB, RB, OL, WR, DL, LB, CB, t: 0, ball: { st: 'held', h: QB, x: QB.x, y: QB.y }, handed: passPlay, thrown: false,
      target: 0, throwT: oc === 'qk' ? rnd(.8, 1.4) : rnd(1.5, 2.4), done: false, mash: [], startX: los, ctrl: null, crossed: false };
    if (!userOff) { const pick = G.userDef ?? 2; G.play.ctrl = LB[pick % 2] || LB[0]; }
    else if (passPlay) G.play.ctrl = QB;
    G.mode = 'presnap'; G.preT = .55; R.call.hidden = true; presses = [];
    if (read) setTimeout(() => { if (G && G.play && !G.play.done) { banner(userOff ? 'THEY READ IT!' : 'PLAY BROKEN!', '', 900); snd(userOff ? 'bad' : 'good') } }, 650);
  }

  /* ------------------------------------------------ simulation */
  function steer(p, tx, ty, spd, dt) {
    let dx = tx - p.x, dy = ty - p.y; const m = Math.hypot(dx, dy) || 1;
    const s = m < .4 ? 0 : spd; move(p, dx / m * s, dy / m * s, dt);
  }
  function move(p, vx, vy, dt) {
    const k = Math.min(1, dt * 9); p.vx += (vx - p.vx) * k; p.vy += (vy - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt; const sp = Math.hypot(p.vx, p.vy); p.a += sp * dt * 2.2; if (Math.abs(p.vx) > .3) p.face = Math.sign(p.vx);
  }
  const carrier = () => G.play.ball.st === 'held' ? G.play.ball.h : null;
  function pursuePt(p, c) { const lead = Math.min(.55, dist(p, c) / (p.spd + .1)); return { x: c.x + c.vx * lead, y: c.y + c.vy * lead } }

  function update(dt) {
    const L = G.play; if (!L || L.done) return;
    L.t += dt; G.clock -= dt;
    const { d, P, QB, RB } = L, ball = L.ball, c = carrier(), userOff = G.poss === 'U';
    const A = presses.includes('A'), B = presses.includes('B'); presses = [];
    // handoff
    if (!L.handed && L.t > .35 && dist(RB, QB) < 1.6 || !L.handed && L.t > .8) { L.handed = true; ball.h = RB; if (userOff) L.ctrl = RB; snd('snap') }
    // user switching / throwing
    if (userOff && L.passPlay && !L.thrown && c === QB) {
      if (B) { const rc = receivers(); L.target = (L.target + 1) % rc.length }
      if (A && !L.crossed) throwTo(receivers()[L.target]);
    }
    if (userOff && A && c && L.ctrl === c && (c !== QB || L.crossed || !L.passPlay)) L.mash.push(L.t);
    if (!userOff) {
      if (B) { const tg = c || { x: ball.x, y: ball.y }; const ds = P.filter(p => p.team === 'D').sort((a, b) => dist(a, tg) - dist(b, tg)); L.ctrl = ds[0]; G.userDef = null }
      if (A && L.ctrl) { const u = L.ctrl; if (u.eng) { u.hold -= .15 } else if (u.dive <= 0 && u.stun <= 0) { u.dive = .32; const v = inputVec(); const m = Math.hypot(v.x, v.y); u.dv = m ? { x: v.x / m, y: v.y / m } : { x: Math.sign(u.vx || -d), y: 0 } } }
    }
    // cpu QB
    if (!userOff && L.passPlay && !L.thrown && c === QB) cpuQB(L);
    if (c === QB && !L.thrown && (QB.x - L.los) * d > .2) L.crossed = true;

    for (const p of P) {
      p.cool = Math.max(0, p.cool - dt); p.shed = Math.max(0, p.shed - dt);
      if (p.stun > 0) { p.stun -= dt; move(p, 0, 0, dt); continue }
      if (p.eng) { engaged(p, dt); continue }
      if (p === L.ctrl && !(userOff && p === QB && !L.passPlay)) { userMove(p, dt); continue }
      if (p.team === 'O') offAI(p, dt, L); else defAI(p, dt, L);
    }
    // engagements
    for (const p of P) if (p.tgt && !p.eng && p.tgt && !p.tgt.eng && p.tgt.shed <= 0 && p.tgt.stun <= 0 && dist(p, p.tgt) < 1.15 && (p.blocker || p.role === 'OL' || p.block) && (!c || c.team === 'O')) {
      const t = p.tgt; p.eng = t; t.eng = p;
      const base = p.role === 'OL' ? rnd(1.7, 3.1) * G.T[G.poss].ol / dfn().def : rnd(.8, 1.7);
      p.hold = t.hold = base * (L.read ? .45 : 1);
    }
    // ball in flight
    if (ball.st === 'air') {
      ball.t += dt; const k = Math.min(1, ball.t / ball.T);
      ball.x = ball.sx + (ball.tx - ball.sx) * k; ball.y = ball.sy + (ball.ty - ball.sy) * k; ball.z = 4 * ball.hgt * k * (1 - k);
      if (k >= 1) resolvePass(L);
    } else if (c) { ball.x = c.x; ball.y = c.y }
    if (L.done) return;
    // carrier outcomes
    const h = carrier(); if (!h) return;
    if (h.team === 'O') {
      if ((d > 0 && h.x >= 110) || (d < 0 && h.x <= 10)) return endPlay('td', h);
      if (h.y < 0 || h.y > FW) return endPlay('oob', h);
      for (const p of P) {
        if (p.team !== 'D' || p.eng || p.stun > 0 || p.cool > 0) continue;
        const reach = p.dive > 0 ? 1.35 : .85;
        if (dist(p, h) < reach) {
          let pb = .1 + .35 * (h.str - p.str) + (h.role === 'QB' && !L.thrown && L.passPlay ? -.05 : 0);
          if (userOff && L.ctrl === h) pb += Math.min(.28, L.mash.filter(t => L.t - t < 1).length * .05); else if (!userOff) pb += ({ rookie: -.02, pro: .03, allpro: .07 })[G.diff];
          if (p === L.ctrl && !userOff) pb -= .05;
          if (p.dive > 0) pb -= .06;
          if (Math.random() < clamp(pb, .03, .45)) { p.stun = .75; p.cool = 1; h.vx *= .5; h.vy *= .5; snd('hit') }
          else { snd('hit'); return endPlay('tackle', h) }
        }
      }
    }
  }
  function receivers() { const L = G.play; return L.oc === 'qk' ? [L.WR[0], L.WR[1], L.RB] : [L.WR[0], L.WR[1]] }
  function userMove(p, dt) {
    const v = inputVec(), L = G.play;
    if (p.dive > 0) { p.dive -= dt; move(p, p.dv.x * p.spd * 1.65, p.dv.y * p.spd * 1.65, dt); if (p.dive <= 0) { p.stun = .42 } return }
    const s = p.spd * (p.team === 'D' ? 1.04 : 1) * (p === carrier() ? .97 : 1);
    move(p, v.x * s, v.y * s, dt);
    if (p.team === 'O' && p === carrier()) { p.x = clamp(p.x, -2, 122) }
  }
  function offAI(p, dt, L) {
    const c = carrier(), d = L.d;
    if (p === c) {
      if (p.wp.length && p.wi < p.wp.length && !(p.role === 'WR' || p.role === 'RB' && L.passPlay)) return follow(p, dt, true);
      return runAI(p, dt, L);
    }
    if (L.ball.st === 'air' && p === L.ball.r) return steer(p, L.ball.tx, L.ball.ty, p.spd, dt);
    if (p.role === 'QB') { if (L.passPlay && !L.thrown && p.wp.length) return follow(p, dt); return steer(p, p.x - d * .5, p.y, 1.5, dt) }
    if (c && c !== L.QB && (L.thrown || L.handed) && c.team === 'O' && (p.role === 'WR' || p.role === 'RB' || p.role === 'QB') && !(L.passPlay && L.ball.st === 'air')) {
      // escort: block nearest defender near the carrier
      const ds = L.P.filter(q => q.team === 'D' && !q.eng && q.shed <= 0).sort((a, b) => dist(a, c) - dist(b, c));
      if (ds[0] && dist(ds[0], c) < 7) { p.tgt = ds[0]; p.blocker = true; const mid = { x: (ds[0].x + c.x) / 2, y: (ds[0].y + c.y) / 2 }; return steer(p, mid.x, mid.y, p.spd * .9, dt) }
    }
    if (p.tgt && (p.role === 'OL' || p.blocker || p.block)) {
      const t = p.tgt; if (t.shed > 0 || t.eng) { return steer(p, p.x + d * .3, p.y, 1, dt) }
      return steer(p, t.x - d * .7, t.y, p.spd, dt);
    }
    if (p.wp.length) return follow(p, dt);
    steer(p, p.x + d, p.y, 2, dt);
  }
  function follow(p, dt, carry) {
    const w = p.wp[Math.min(p.wi, p.wp.length - 1)];
    if (dist(p, w) < .9 && p.wi < p.wp.length) p.wi++;
    if (p.wi >= p.wp.length) { const a = p.wp[p.wp.length - 1], b = p.wp[p.wp.length - 2] || { x: p.x, y: p.y }; const dx = a.x - b.x, dy = a.y - b.y, m = Math.hypot(dx, dy) || 1;
      return move(p, dx / m * p.spd, dy / m * p.spd, dt) }
    steer(p, w.x, w.y, p.spd * (carry ? .96 : 1), dt);
  }
  function runAI(p, dt, L) {
    const d = L.d; let vx = d * 1, vy = 0;
    for (const q of L.P) {
      if (q.team !== 'D' || q.stun > 0) continue;
      const dx = q.x - p.x, dy = q.y - p.y, m = Math.hypot(dx, dy);
      if (m < 5.5 && dx * d > -1.5) { const w = (5.5 - m) / 5.5 * (q.eng ? .3 : 1.25); vy -= Math.sign(dy || (Math.random() - .5)) * w; vx -= d * w * .25 }
    }
    if (p.y < 3) vy += .8; if (p.y > FW - 3) vy -= .8;
    const m = Math.hypot(vx, vy) || 1; move(p, vx / m * p.spd * .97, vy / m * p.spd * .97, dt);
  }
  function defAI(p, dt, L) {
    const c = carrier(), d = L.d, ball = L.ball;
    const runCarrier = c && (c !== L.QB || L.crossed || !L.passPlay) && L.handed;
    if (ball.st === 'air') {
      const near = dist(p, { x: ball.tx, y: ball.ty }) < 12 || p.role === 'CB' && p.man === ball.r;
      if (near && p.role !== 'DL') return steer(p, ball.tx, ball.ty, p.spd, dt);
      return steer(p, ball.tx, ball.ty, p.spd * .7, dt);
    }
    if (!c) return steer(p, p.x, p.y, 0, dt);
    if (p.role === 'DL' || runCarrier || (c !== L.QB && c.team === 'O')) {
      if (p.role === 'LB' && !L.read && L.passGuess && !L.passPlay && L.t < .7) return steer(p, p.zone.x, p.zone.y, p.spd, dt);
      const t = pursuePt(p, c); return steer(p, t.x, t.y, p.spd, dt);
    }
    if (p.role === 'CB') {
      const w = p.man, cush = L.read ? .5 : (!L.passGuess ? 2.8 : 1.4);
      return steer(p, w.x + d * cush, w.y + (L.read ? 0 : -w.side * .6), p.spd * (L.read ? 1.04 : 1), dt);
    }
    if (p.role === 'LB') {
      if (L.read && !L.passPlay) { const t = pursuePt(p, L.RB); return steer(p, t.x, t.y, p.spd, dt) }
      if (!L.passGuess && L.passPlay && !L.read) { const t = pursuePt(p, c); return steer(p, t.x, t.y, p.spd * .85, dt) }
      // zone: drift toward the nearest receiver in the zone
      const rs = receivers().filter(r => dist(r, p.zone) < 9).sort((a, b) => dist(a, p) - dist(b, p));
      if (rs[0]) return steer(p, (rs[0].x + p.zone.x) / 2 + d, (rs[0].y + p.zone.y) / 2, p.spd, dt);
      return steer(p, p.zone.x, p.zone.y, p.spd, dt);
    }
  }
  function engaged(p, dt) {
    const o = p.eng; if (!o || o.eng !== p) { p.eng = null; return }
    if (p.team === 'D') { p.hold -= dt; o.hold = p.hold }
    const L = G.play, c = carrier();
    if (p.hold <= 0) { const dfd = p.team === 'D' ? p : o; dfd.shed = 1.6; p.eng = null; o.eng = null; return }
    if (p.team === 'D') { const t = c || L.QB; const dx = t.x - p.x, dy = t.y - p.y, m = Math.hypot(dx, dy) || 1; move(p, dx / m * p.spd * .14, dy / m * p.spd * .14, dt) }
    else { const dfd = o, t = c || L.QB; const dx = t.x - dfd.x, dy = t.y - dfd.y, m = Math.hypot(dx, dy) || 1; p.x += ((dfd.x + dx / m * .85) - p.x) * Math.min(1, dt * 10); p.y += ((dfd.y + dy / m * .85) - p.y) * Math.min(1, dt * 10); p.a += dt * 6 }
  }
  function cpuQB(L) {
    const QB = L.QB, rs = receivers();
    const sep = r => Math.min(...L.P.filter(q => q.team === 'D').map(q => dist(q, r)));
    const pressure = L.P.some(q => q.team === 'D' && !q.eng && dist(q, QB) < 1.7);
    const score = r => sep(r) + ((r.x - L.los) * L.d) * .04 - (r.role === 'RB' ? .4 : 0);
    const best = rs.slice().sort((a, b) => score(b) - score(a))[0];
    if (L.t > L.throwT && (sep(best) > 1.7 || L.t > L.throwT + .9) || pressure && L.t > .6 && sep(best) > 1.1) throwTo(best);
  }
  function throwTo(r) {
    const L = G.play, q = L.QB; if (!r) return;
    const T = dist(q, r) / 20 + .18; let tx = r.x + r.vx * T, ty = r.y + r.vy * T;
    if (G.poss === 'U') { /* small accuracy wobble */ const e = 1.25 - off().pass; tx += rnd(-e, e); ty += rnd(-e, e) } else { const e = 1.3 - off().pass; tx += rnd(-e, e); ty += rnd(-e, e) }
    ty = clamp(ty, -1, FW + 1);
    L.ball = { st: 'air', sx: q.x, sy: q.y, tx, ty, x: q.x, y: q.y, z: 0, t: 0, T, hgt: Math.min(4.5, dist(q, r) / 7), r };
    L.thrown = true; L.ctrl = G.poss === 'U' ? null : L.ctrl; snd('snap');
  }
  function resolvePass(L) {
    const b = L.ball, r = b.r, land = { x: b.tx, y: b.ty };
    const dR = dist(r, land), ds = L.P.filter(p => p.team === 'D').map(p => ({ p, d: dist(p, land) })).sort((a, b) => a.d - b.d), dD = ds[0].d;
    const inb = land.y >= 0 && land.y <= FW && land.x > -0 && land.x < 120;
    if (inb && dD < 1.05 && dD < dR && Math.random() < (L.read ? .55 : .4)) return endPlay('int', ds[0].p, land);
    let pc = .9 * off().pass - (dD < 1.8 ? .32 : 0) - (dR > 1.2 ? .25 : 0);
    if (inb && dR < 1.7 && Math.random() < pc) {
      r.x = land.x; r.y = land.y; L.ball = { st: 'held', h: r, x: r.x, y: r.y }; L.caught = true;
      if (G.poss === 'U') L.ctrl = r;
      if ((L.d > 0 && r.x >= 110) || (L.d < 0 && r.x <= 10)) endPlay('td', r);
      return;
    }
    if (inb && dD < 1.6 && Math.random() < .12) return endPlay('int', ds[0].p, land);
    endPlay('inc');
  }

  /* ------------------------------------------------ results */
  function endPlay(kind, who, land) {
    const L = G.play; L.done = true; const t = off(), o = dfn(), d = L.d;
    const yds = who ? Math.round((d > 0 ? who.x - L.los : L.los - who.x)) : 0;
    const name = OPLAYS[L.oc].toLowerCase(), isPass = L.passPlay && (L.caught || L.thrown || kind === 'inc' || kind === 'int');
    let big = '', small = '', log = '', stopClock = false, ms = 1400;
    t.st.plays++;
    const pre = `${t.abbr} ${ord(G.down)} & ${G.ball + G.togo >= 100 ? 'goal' : G.togo}:`;
    if (kind === 'td') {
      const gain = 100 - G.ball; (isPass ? t.st.pass += gain : t.st.rush += gain); t.score += 7;
      big = 'TOUCHDOWN!'; small = `${t.city} · ${gain} yards`; log = `${pre} ${name}, ${gain}-yard touchdown. ${t.city} ${t.score}, ${o.city} ${o.score}.`; snd('td'); ms = 2200;
      addLog(log); banner(big, small, ms); runClock(6); nextPoss(25); return afterPlay(ms);
    }
    if (kind === 'int') {
      t.st.to++; snd('bad'); stopClock = true;
      const nb = d > 0 ? 110 - land.x : land.x - 10; const ball = nb >= 100 ? 20 : clamp(Math.round(nb), 1, 99);
      big = 'INTERCEPTED!'; small = `${o.city} takes over`; log = `${pre} ${name}, intercepted. ${o.city} ball.`;
      addLog(log); banner(big, small, 1800); runClock(5); nextPoss(nb <= 0 ? 20 : ball); return afterPlay(1800);
    }
    if (kind === 'inc') { big = 'INCOMPLETE'; log = `${pre} ${name}, incomplete.`; stopClock = true; advance(0, log, big, '', true); return }
    // tackle / oob
    const sx = who.x;
    if ((d > 0 && sx < 10) || (d < 0 && sx > 110)) {
      o.score += 2; snd('good'); addLog(`${pre} tackled in the end zone. Safety, ${o.city} +2.`); banner('SAFETY!', `${o.city} +2`, 1800); runClock(6); nextPoss(25); return afterPlay(1800);
    }
    const sack = who.role === 'QB' && L.passPlay && !L.thrown && !L.crossed && yds <= 0;
    if (isPass || sack) t.st.pass += yds; else t.st.rush += yds;
    if (sack) { big = 'SACK!'; log = `${pre} sacked for a loss of ${Math.abs(yds)}.` }
    else { big = yds > 0 ? `GAIN OF ${yds}` : yds < 0 ? `LOSS OF ${-yds}` : 'NO GAIN'; log = `${pre} ${name}${L.caught ? ' complete' : ''}, ${yds > 0 ? 'gain of ' + yds : yds < 0 ? 'loss of ' + -yds : 'no gain'}${kind === 'oob' ? ', out of bounds' : ''}.` }
    if (L.read && yds <= 1) log += ' The defense read it.';
    advance(yds, log, big, '', kind === 'oob');
  }
  function advance(yds, log, big, small, stop) {
    const t = off(), target = G.ball + G.togo; G.ball = clamp(G.ball + yds, 1, 99);
    if (G.ball >= target) { G.down = 1; G.togo = Math.min(10, 100 - G.ball); t.st.first++; small = big; big = 'FIRST DOWN'; snd('good') }
    else { G.togo = target - G.ball; G.down++; snd('whistle') }
    if (G.down > 4) { addLog(log + ` Turnover on downs.`); banner('TURNOVER ON DOWNS', '', 1600); runClock(stop ? 4 : 20); nextPoss(100 - G.ball); return afterPlay(1600) }
    addLog(log); banner(big, small, 1200); runClock(stop ? 4 : 20); afterPlay(1250);
  }
  function runClock(s) { G.clock -= s }
  function afterPlay(ms) {
    G.mode = 'post'; G.postT = ms / 1000; hud();
  }
  function nextStep() {
    G.play = null;
    if (G.clock <= 0) {
      const tie = G.T.U.score === G.T.C.score;
      if (G.q >= 4 && !(tie && !G.ot)) return final();
      if (G.ot && G.T.U.score !== G.T.C.score) return final();
      G.q++; G.clock = G.qlen;
      if (G.q === 3) { const r = G.first === 'U' ? 'C' : 'U'; G.poss = r; G.ball = 25; G.down = 1; G.togo = 10; addLog(`Halftime. ${G.T[r].city} gets the ball to start the second half.`); banner('HALFTIME', `${G.T.U.city} ${G.T.U.score}, ${G.T.C.city} ${G.T.C.score}`, 2200); G.mode = 'post'; G.postT = 2.2; G.afterBreak = true; hud(); return }
      if (G.q === 5) { G.ot = true; G.poss = Math.random() < .5 ? 'U' : 'C'; G.ball = 25; G.down = 1; G.togo = 10; addLog(`Overtime: next score wins. ${off().city} gets the ball.`); banner('OVERTIME', 'Next score wins', 2200); G.mode = 'post'; G.postT = 2.2; G.afterBreak = true; hud(); return }
      addLog(`End of quarter ${G.q - 1}.`); banner(`END OF Q${G.q - 1}`, '', 1300); G.mode = 'post'; G.postT = 1.3; G.afterBreak = true; hud(); return;
    }
    if (G.ot && G.T.U.score !== G.T.C.score) return final();
    callScreen();
  }
  function final() {
    G.mode = 'final'; hud(); cancelAnimationFrame(raf); raf = 0; render(); R.el.classList.remove('live'); document.body.classList.remove('jb-live');
    const U = G.T.U, C = G.T.C, won = U.score > C.score, tie = U.score === C.score;
    snd(won ? 'td' : 'bad');
    const row = (l, a, b) => `<tr><td>${l}</td><td>${a}</td><td>${b}</td></tr>`;
    R.call.hidden = false;
    R.call.innerHTML = `<div class="jb-final"><div class="jb-help">Final${G.ot ? ' (OT)' : ''}</div><div class="big">${U.city} ${U.score} · ${C.city} ${C.score}</div>
      <div>${tie ? 'A tie. Run it back?' : won ? 'You win. Ring the bell.' : 'Tough loss. Run it back?'}</div>
      <table><thead><tr><th></th><th>${U.abbr}</th><th>${C.abbr}</th></tr></thead><tbody>
      ${row('Total yards', U.st.pass + U.st.rush, C.st.pass + C.st.rush)}${row('Passing', U.st.pass, C.st.pass)}${row('Rushing', U.st.rush, C.st.rush)}${row('First downs', U.st.first, C.st.first)}${row('Turnovers', U.st.to, C.st.to)}${row('Plays', U.st.plays, C.st.plays)}</tbody></table>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn pri" data-f="again">Rematch</button><button class="btn ghost" data-f="new">New matchup</button></div></div>`;
    R.call.querySelector('[data-f=again]').onclick = () => start(store.get('setup', null));
    R.call.querySelector('[data-f=new]').onclick = () => { stop(); mount(R.root, { teams: R.teams, season: R.season }) };
    R.call.querySelector('[data-f=again]').focus();
  }

  /* ------------------------------------------------ loop */
  function loop(now) {
    if (!G) return; raf = requestAnimationFrame(loop);
    let dt = Math.min(.05, (now - last) / 1000) , steps = store.get('ts', 1); last = now;
    if (!G.paused) {
      if (G.mode === 'presnap') { G.preT -= dt * steps; if (G.preT <= 0) { G.mode = 'play'; snd('snap') } }
      else if (G.mode === 'play') { for (let i = 0; i < steps && G.mode === 'play' && !G.play.done; i++) update(dt); }
      else if (G.mode === 'post') { G.postT -= dt * steps; if (G.postT <= 0) { if (G.afterBreak) { G.afterBreak = false; callScreen() } else nextStep() } }
      else presses = [];
      if (G.mode === 'play' || G.mode === 'presnap') hud();
      if (R.el.classList.contains('touch')) touchLabels();
      const live = !G.paused && (G.mode === 'play' || G.mode === 'presnap' || G.mode === 'post'); if (R.el.classList.contains('live') !== live) { R.el.classList.toggle('live', live); document.body.classList.toggle('jb-live', live); if (live && R.el.classList.contains('touch') && innerHeight < 520) R.gm.querySelector('.jb-hud').scrollIntoView({ block: 'start' }) }
    }
    render();
  }

  /* ------------------------------------------------ rendering */
  let crowdImg = null, cam = { x: 60, y: 20 };
  function crowd() {
    const c = document.createElement('canvas'); c.width = 120 * SC + 2; c.height = TOP; const x = c.getContext('2d');
    x.fillStyle = '#101523'; x.fillRect(0, 0, c.width, c.height);
    const cols = ['#e8e1d0', '#c74b3d', '#3d6bc7', '#d8b23a', '#7c8597', '#2f9f63', '#b06ad6'];
    for (let i = 0; i < c.width; i += 3) for (let j = 2; j < c.height - 2; j += 3) if (Math.random() < .7) { x.fillStyle = cols[Math.floor(Math.random() * cols.length)]; x.fillRect(i, j, 2, 2) }
    crowdImg = c;
  }
  function render() {
    const x = R.cx; if (!x || !G) return;
    const L = G.play, userOff = G.poss === 'U', d = userOff ? 1 : -1;
    const los = d > 0 ? 10 + G.ball : 110 - G.ball, fd = d > 0 ? 10 + Math.min(100, G.ball + G.togo) : 110 - Math.min(100, G.ball + G.togo);
    let fx = los, fy = 20;
    if (L) { const b = L.ball; fx = b.x + (L.ball.st === 'air' ? 0 : d * 6); fy = b.y }
    const vwY = (VH - 2 * TOP) / SC; // yards visible vertically
    cam.x += (clamp(fx, VW / SC / 2, 120 - VW / SC / 2) - cam.x) * .12; cam.y = clamp(fy, vwY / 2 - 0, FW - vwY / 2 + 0);
    const ox = Math.round(cam.x * SC - VW / 2), oy = Math.round(cam.y * SC - VH / 2);
    const sx = X => Math.round(X * SC - ox), sy = Y => Math.round(Y * SC - oy);
    // stands
    x.fillStyle = '#0b0f1a'; x.fillRect(0, 0, VW, VH);
    x.drawImage(crowdImg, -ox, sy(0) - TOP - 2); x.drawImage(crowdImg, -ox, sy(FW) + 2);
    // turf
    for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? '#2f8f46' : '#2a8640'; x.fillRect(sx(i * 5), sy(0), 5 * SC + 1, FW * SC) }
    // end zones
    const ez = (X, team) => { x.fillStyle = team.col.h; x.fillRect(sx(X), sy(0), 10 * SC, FW * SC);
      x.save(); x.translate(sx(X + 5), sy(FW / 2)); x.rotate(X < 50 ? -Math.PI / 2 : Math.PI / 2); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = 'bold 22px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(team.city.toUpperCase().slice(0, 13), 0, 0); x.restore() };
    ez(0, G.T.U); ez(110, G.T.C);
    // sidelines & lines
    x.fillStyle = '#f4f4f0'; x.fillRect(sx(0), sy(0) - 1, 120 * SC, 2); x.fillRect(sx(0), sy(FW) - 1, 120 * SC, 2);
    for (let yd = 10; yd <= 110; yd += 5) { x.fillStyle = yd % 10 ? 'rgba(255,255,255,.55)' : '#f4f4f0'; x.fillRect(sx(yd), sy(0), 1, FW * SC) }
    x.fillStyle = 'rgba(255,255,255,.5)';
    for (let yd = 11; yd < 110; yd++) { if (yd % 5) { x.fillRect(sx(yd), sy(13.3), 1, 2); x.fillRect(sx(yd), sy(26.7) - 2, 1, 2); x.fillRect(sx(yd), sy(1), 1, 2); x.fillRect(sx(yd), sy(FW - 1) - 2, 1, 2) } }
    x.font = 'bold 9px monospace'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.8)';
    for (let yd = 20; yd <= 100; yd += 10) { const n = yd <= 60 ? yd - 10 : 110 - yd; x.fillText(String(n), sx(yd), sy(6)); x.fillText(String(n), sx(yd), sy(FW - 5)) }
    // scrimmage + first down
    if (G.mode !== 'final') {
      x.fillStyle = '#4aa3ff'; x.fillRect(sx(los) - 1, sy(0), 2, FW * SC);
      if (G.ball + G.togo < 100) { x.fillStyle = '#ffd60a'; x.fillRect(sx(fd) - 1, sy(0), 3, FW * SC) }
    }
    if (!L) return;
    // receiver target marker
    if (userOff && L.passPlay && !L.thrown && carrier() === L.QB) { const r = receivers()[L.target]; if (r) { x.strokeStyle = '#ffd60a'; x.lineWidth = 1; x.beginPath(); x.moveTo(sx(r.x) - 5, sy(r.y) - 19); x.lineTo(sx(r.x), sy(r.y) - 15); x.lineTo(sx(r.x) + 5, sy(r.y) - 19); x.stroke() } }
    // players (depth sorted)
    const oT = off(), dT = dfn();
    const ps = L.P.slice().sort((a, b) => a.y - b.y);
    for (const p of ps) drawP(x, p, p.team === 'O' ? oT.col : dT.col, sx(p.x), sy(p.y), p === L.ctrl, p === carrier());
    // ball in flight
    const b = L.ball;
    if (b.st === 'air') {
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(sx(b.x) - 2, sy(b.y), 4, 2);
      x.fillStyle = '#8a4b1e'; x.fillRect(sx(b.x) - 2, sy(b.y) - 6 - Math.round(b.z * SC), 4, 3); x.fillStyle = '#fff'; x.fillRect(sx(b.x), sy(b.y) - 5 - Math.round(b.z * SC), 1, 1);
    }
  }
  function drawP(x, p, col, X, Y, ctrl, hasBall) {
    if (X < -12 || X > VW + 12) return;
    if (ctrl) { x.strokeStyle = '#ffd60a'; x.lineWidth = 1; x.beginPath(); x.ellipse(X + .5, Y, 6, 2.5, 0, 0, Math.PI * 2); x.stroke() }
    x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(X - 4, Y - 1, 8, 2);
    const down = p.stun > 0 && !p.eng, f = p.face >= 0 ? 1 : -1;
    if (down) { // on the ground
      x.fillStyle = col.c; x.fillRect(X - 6, Y - 4, 9, 4); x.fillStyle = col.h; x.fillRect(X + (f > 0 ? 3 : -9), Y - 5, 4, 4); return }
    const step = Math.sin(p.a * 3) > 0 ? 1 : 0, moving = Math.hypot(p.vx, p.vy) > .6;
    // legs
    x.fillStyle = col.p; x.fillRect(X - 3, Y - 5, 2, 4 - (moving && step ? 1 : 0)); x.fillRect(X + 1, Y - 5, 2, 4 - (moving && !step ? 1 : 0));
    x.fillStyle = '#111'; x.fillRect(X - 3, Y - 1 - (moving && step ? 1 : 0), 2, 1); x.fillRect(X + 1, Y - 1 - (moving && !step ? 1 : 0), 2, 1);
    // outline for contrast on the turf
    x.fillStyle = 'rgba(10,14,22,.55)'; x.fillRect(X - 5, Y - 12, 10, 8); x.fillRect(X - 4, Y - 16, 8, 6);
    // body
    x.fillStyle = col.c; x.fillRect(X - 4, Y - 11, 8, 6); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(X - 4, Y - 6, 8, 1);
    // arms
    x.fillStyle = col.c; x.fillRect(X - 5, Y - 10, 1, 3); x.fillRect(X + 4, Y - 10, 1, 3);
    // helmet + facemask
    x.fillStyle = col.h; x.fillRect(X - 3, Y - 15, 6, 4); x.fillRect(X - 2, Y - 16, 4, 1);
    x.fillStyle = '#d9d9d9'; x.fillRect(f > 0 ? X + 3 : X - 4, Y - 13, 1, 2);
    if (p.eng) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(X + f * 4, Y - 12, 1, 1) }
    if (hasBall) { x.fillStyle = '#8a4b1e'; x.fillRect(X + (f > 0 ? 2 : -5), Y - 9, 3, 2) }
  }


  /* ================================================================ sim replay (Game Sims page) */
  const RCSS = `
.rp{color:var(--ink,#e8ecf5)}
.rp [hidden]{display:none!important}
.rp-top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;background:#070a14;border:1px solid #1c2540;border-bottom:0;border-radius:12px 12px 0 0;padding:8px 14px;font-variant-numeric:tabular-nums}
.rp-sc{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px}.rp-sc.r{justify-content:flex-end}.rp-sc small{font-size:12px;font-weight:600;color:#9aa6c0}
.rp-sc i{width:12px;height:12px;border-radius:3px;display:inline-block;box-shadow:inset 0 0 0 1px rgba(0,0,0,.4)}
.rp-sc .pos{width:8px;height:8px;border-radius:50%;background:#ffd60a;visibility:hidden}.rp-sc .pos.on{visibility:visible}
.rp-mid{text-align:center;font-size:13px;color:#c9d1e3;line-height:1.35}.rp-mid b{color:#fff;font-size:16px}
.rp-wp{background:#070a14;border-left:1px solid #1c2540;border-right:1px solid #1c2540;padding:4px 14px 8px;font-size:12px;color:#9aa6c0}
.rp-wp .bar{display:flex;height:8px;border-radius:5px;overflow:hidden;margin:4px 0 2px;background:#1c2540}.rp-wp .bar i{display:block;height:100%;transition:width .5s ease}
.rp-wp .lbl{display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.rp-stage{position:relative;background:#06090f;border:1px solid #1c2540;overflow:hidden}
.rp-stage canvas{display:block;width:100%;aspect-ratio:16/9;image-rendering:pixelated;image-rendering:crisp-edges}
.rp-banner{position:absolute;left:0;right:0;top:36%;text-align:center;pointer-events:none;font-weight:900;font-stretch:75%;color:#ffd60a;font-size:clamp(24px,6vw,58px);text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.6);animation:jbpop .35s ease-out}
.rp-banner small{display:block;font-size:.34em;color:#fff;font-weight:700;margin-top:2px}
.rp-feed{background:#0b1020;border:1px solid #1c2540;border-top:0;border-radius:0 0 12px 12px;padding:10px 14px;min-height:62px;font-size:14px}
.rp-feed .now{font-weight:700;color:#fff}.rp-feed .prev{color:#8f9ab3;font-size:12.5px;margin-top:3px}
.rp-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:10px 0}
.rp-ctl .grp{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.rp-seg{display:inline-flex;border:1px solid var(--line,#25304a);border-radius:10px;overflow:hidden}
.rp-seg button{all:unset;cursor:pointer;padding:6px 11px;font-size:13px}.rp-seg button[aria-pressed=true]{background:#ffd60a;color:#0b0f1c;font-weight:700}
.rp-seg button:focus-visible{outline:2px solid #ffd60a;outline-offset:-2px}
.rp-box{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px}
.rp-box h4{margin:0 0 6px;font-size:14px;display:flex;align-items:center;gap:8px}.rp-box h4 i{width:10px;height:10px;border-radius:3px;display:inline-block}
.rp-box table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}
.rp-box td,.rp-box th{padding:4px 6px;border-bottom:1px solid var(--line,#25304a);text-align:right;white-space:nowrap}.rp-box th{color:var(--mute,#8590a6);font-weight:600}
.rp-box td:first-child,.rp-box th:first-child{text-align:left}
@media (max-width:760px){.rp-box{grid-template-columns:1fr}.rp-sc{font-size:18px}}
@media (prefers-reduced-motion:reduce){.rp-banner{animation:none}.rp-wp .bar i{transition:none}}`;
  let RP = null;
  function replay(root, o) {
    stop();
    if (!document.getElementById('jb-css')) { const s = document.createElement('style'); s.id = 'jb-css'; s.textContent = CSS; document.head.appendChild(s) }
    if (!document.getElementById('rp-css')) { const s = document.createElement('style'); s.id = 'rp-css'; s.textContent = RCSS; document.head.appendChild(s) }
    const E = o.engine, g = o.game, GI = { id: g.id, away: { ...g.inp.away }, home: { ...g.inp.home } };
    const res = E.play(GI, o.seed, { log: true });
    const hash = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), cd = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) };
    let ca = hash(GI.away.code) % PAL.length, ch = hash(GI.home.code) % PAL.length;
    if (cd(PAL[ca].c, PAL[ch].c) < 200) { let best = ch, bd = -1; PAL.forEach((p, i) => { const v = cd(PAL[ca].c, p.c) + (i === ch ? 60 : 0) - Math.abs(i - ch) * 4; if (i !== ca && v > bd) { bd = v; best = i } }); ch = best }
    const TU = { ...GI.away, col: PAL[ca], score: 0 }, TC = { ...GI.home, col: PAL[ch], score: 0 };
    G = { T: { U: TU, C: TC }, poss: 'U', ball: 25, togo: 10, down: 1, mode: 'replay', replay: true, play: null, q: 1, clock: 900, paused: false };
    RP = { E, GI, res, i: -1, t: 0, speed: o.speed || 1, done: false, wp: { A: g.sum.away.win, H: g.sum.home.win }, o, box: {} };
    root.innerHTML = `<div class="rp">
      <div class="rp-top"><div class="rp-sc"><i style="background:${TU.col.c}"></i><span>${TU.abbr}</span><b data-s="A">0</b><span class="pos" data-p="A"></span></div>
        <div class="rp-mid"><b data-clock>Q1 15:00</b><div data-sit></div></div>
        <div class="rp-sc r"><span class="pos" data-p="H"></span><b data-s="H">0</b><span>${TC.abbr}</span><i style="background:${TC.col.c}"></i></div></div>
      <div class="rp-wp"><div class="lbl"><span>${TU.city} <b data-wa></b></span><span>Win odds from here (${o.liveN || 400} quick sims each play)</span><span><b data-wh></b> ${TC.city}</span></div>
        <div class="bar"><i data-ba style="background:${TU.col.c}"></i><i data-bh style="background:${TC.col.c}"></i></div></div>
      <div class="rp-stage"><canvas width="${VW}" height="${VH}" aria-label="Simulated game: ${TU.city} at ${TC.city}"></canvas><div class="rp-banner" hidden></div></div>
      <div class="rp-feed" aria-live="polite"><div class="now" data-now>Kickoff.</div><div class="prev" data-prev></div></div>
      <div class="rp-ctl"><div class="grp"><button class="btn sm pri" data-a="pause">Pause</button><button class="btn sm ghost" data-a="next">Next play</button><button class="btn sm ghost" data-a="end">Skip to final</button></div>
        <div class="grp"><span class="sub">Speed</span><div class="rp-seg" role="group" aria-label="Speed">${[1, 2, 4, 8].map(v => `<button data-sp="${v}" aria-pressed="${v === RP.speed}">${v}×</button>`).join('')}</div>
        <button class="btn sm ghost" data-a="mute">${store.get('mute', false) ? 'Sound off' : 'Sound on'}</button></div></div>
      <div class="rp-box" data-box></div></div>`;
    R = { root, el: root.firstElementChild, gm: root.firstElementChild, cv: root.querySelector('canvas'), ban: root.querySelector('.rp-banner') };
    R.cx = R.cv.getContext('2d'); R.cx.imageSmoothingEnabled = false;
    const q = s => root.querySelector(s);
    q('[data-a=pause]').onclick = e => { G.paused = !G.paused; e.target.textContent = G.paused ? 'Play' : 'Pause' };
    q('[data-a=next]').onclick = () => { if (RP.anim) RP.anim.t = RP.anim.T + 9 };
    q('[data-a=end]').onclick = () => toEnd();
    q('[data-a=mute]').onclick = e => { const m = !store.get('mute', false); store.set('mute', m); e.target.textContent = m ? 'Sound off' : 'Sound on' };
    root.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { RP.speed = +b.dataset.sp; root.querySelectorAll('[data-sp]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
    addEventListener('blur', rpBlur); document.addEventListener('visibilitychange', rpBlur);
    crowd(); rpHud(null); rpBox(); nextPlay(); last = performance.now(); raf = requestAnimationFrame(rpLoop);
  }
  function rpBlur() { if (G && G.replay && document.hidden) { G.paused = true; const b = R.root.querySelector('[data-a=pause]'); if (b) b.textContent = 'Play' } }
  function rpLoop(now) {
    if (!G || !G.replay) return; raf = requestAnimationFrame(rpLoop);
    const dt = Math.min(.05, (now - last) / 1000) * RP.speed; last = now;
    if (!G.paused && !RP.done && RP.anim) { RP.anim.t += dt; stepAnim(RP.anim); if (RP.anim.t >= RP.anim.T + RP.anim.hold) { finishPlay(); nextPlay() } }
    render();
  }
  const sideOf = p => p === 'A' ? 'U' : 'C';
  function rpHud(P) {
    const root = R.root, s = P ? P.sc : { A: 0, H: 0 };
    root.querySelector('[data-s=A]').textContent = s.A; root.querySelector('[data-s=H]').textContent = s.H;
    if (P) {
      root.querySelector('[data-clock]').textContent = (P.q > 4 ? 'OT ' : 'Q' + P.q + ' ') + RP.E.mmss(P.clk);
      const off = P.poss === 'A' ? RP.GI.away : RP.GI.home, oth = P.poss === 'A' ? RP.GI.home : RP.GI.away, b = P.ball;
      const spot = b === 50 ? 'midfield' : (b < 50 ? off.abbr + ' ' + b : oth.abbr + ' ' + (100 - b));
      root.querySelector('[data-sit]').textContent = P.type === 'punt' || P.type === 'fg' ? `4th & ${P.togo} · ${spot}` : `${['1st', '2nd', '3rd', '4th'][P.down - 1]} & ${b + P.togo >= 100 ? 'Goal' : P.togo} · ${spot}`;
      root.querySelector('[data-p=A]').classList.toggle('on', P.poss === 'A'); root.querySelector('[data-p=H]').classList.toggle('on', P.poss === 'H');
    }
    const a = Math.round(100 * RP.wp.A), h = Math.round(100 * RP.wp.H);
    root.querySelector('[data-wa]').textContent = a + '%'; root.querySelector('[data-wh]').textContent = h + '%';
    root.querySelector('[data-ba]').style.width = (100 * RP.wp.A / Math.max(.001, RP.wp.A + RP.wp.H)) + '%'; root.querySelector('[data-bh]').style.width = (100 * RP.wp.H / Math.max(.001, RP.wp.A + RP.wp.H)) + '%';
  }
  function rpAdd(n, k, v) { const b = RP.box[n] || (RP.box[n] = { att: 0, cmp: 0, pyd: 0, ptd: 0, int: 0, car: 0, ryd: 0, rtd: 0, tgt: 0, rec: 0, recyd: 0, rectd: 0 }); b[k] += v }
  function rpBox() {
    const tbl = (T, col) => {
      const nm = Object.keys(RP.box).filter(n => (T.pos[n] !== undefined) || n === T.qb), B = RP.box, sh = RP.E.short;
      const qb = nm.filter(n => B[n].att > 0).sort((a, b) => B[b].att - B[a].att);
      const ru = nm.filter(n => B[n].car > 0).sort((a, b) => B[b].ryd - B[a].ryd).slice(0, 4);
      const re = nm.filter(n => B[n].tgt > 0).sort((a, b) => B[b].recyd - B[a].recyd).slice(0, 5);
      return `<div><h4><i style="background:${col}"></i>${T.city}</h4><table><thead><tr><th>Passing</th><th>C/Att</th><th>Yds</th><th>TD</th><th>Int</th></tr></thead><tbody>${qb.map(n => `<tr><td>${sh(n)}</td><td>${B[n].cmp}/${B[n].att}</td><td>${B[n].pyd}</td><td>${B[n].ptd}</td><td>${B[n].int}</td></tr>`).join('') || '<tr><td colspan="5">–</td></tr>'}</tbody>
        <thead><tr><th>Rushing</th><th>Car</th><th>Yds</th><th>TD</th><th></th></tr></thead><tbody>${ru.map(n => `<tr><td>${sh(n)}</td><td>${B[n].car}</td><td>${B[n].ryd}</td><td>${B[n].rtd}</td><td></td></tr>`).join('') || '<tr><td colspan="5">–</td></tr>'}</tbody>
        <thead><tr><th>Receiving</th><th>Rec/Tgt</th><th>Yds</th><th>TD</th><th></th></tr></thead><tbody>${re.map(n => `<tr><td>${sh(n)}</td><td>${B[n].rec}/${B[n].tgt}</td><td>${B[n].recyd}</td><td>${B[n].rectd}</td><td></td></tr>`).join('') || '<tr><td colspan="5">–</td></tr>'}</tbody></table></div>`;
    };
    R.root.querySelector('[data-box]').innerHTML = tbl(RP.GI.away, G.T.U.col.c) + tbl(RP.GI.home, G.T.C.col.c);
  }
  function tally(P) {
    const t = P.type;
    if (t === 'pass') { rpAdd(P.who, 'att', 1); rpAdd(P.who, 'cmp', 1); rpAdd(P.who, 'pyd', P.yds); rpAdd(P.tgt, 'tgt', 1); rpAdd(P.tgt, 'rec', 1); rpAdd(P.tgt, 'recyd', P.yds); if (P.td) { rpAdd(P.who, 'ptd', 1); rpAdd(P.tgt, 'rectd', 1) } }
    else if (t === 'inc') { rpAdd(P.who, 'att', 1); rpAdd(P.tgt, 'tgt', 1) }
    else if (t === 'int') { rpAdd(P.who, 'att', 1); rpAdd(P.who, 'int', 1); rpAdd(P.tgt, 'tgt', 1) }
    else if (t === 'run' || t === 'fum') { rpAdd(P.who, 'car', 1); rpAdd(P.who, 'ryd', P.yds); if (P.td) rpAdd(P.who, 'rtd', 1) }
  }
  function rpBanner(big, small, ms) {
    const b = R.ban; b.innerHTML = big + (small ? `<small>${small}</small>` : ''); b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(banT); banT = setTimeout(() => { if (R && R.ban) R.ban.hidden = true }, ms / Math.max(1, RP.speed));
  }
  function stateBefore(i) {
    const L = RP.res.log, P = L[i], prev = i ? L[i - 1].sc : { A: 0, H: 0 };
    return { q: P.q, clk: P.clk, poss: P.poss, ball: P.ball, down: P.down, togo: P.togo, sc: { ...prev }, ot: P.q >= 5, over: false, kick: false, first: RP.res.state.first };
  }
  function nextPlay() {
    RP.i++;
    const L = RP.res.log;
    if (RP.i >= L.length) return finalScreen();
    const P = L[RP.i];
    if (RP.i % 1 === 0) { const st = stateBefore(RP.i); const od = RP.E.oddsFrom(RP.GI, st, RP.o.liveN || 400, 424242 + RP.i); const tot = od.A + od.H || 1; RP.wp = { A: od.A + od.T / 2, H: od.H + od.T / 2 } }
    G.poss = sideOf(P.poss); G.ball = P.ball; G.down = P.down; G.togo = P.togo;
    rpHud({ ...P, sc: RP.i ? L[RP.i - 1].sc : { A: 0, H: 0 } });
    RP.anim = buildAnim(P); G.play = RP.anim.L;
    if (P.type !== 'punt' && P.type !== 'fg') snd('snap');
  }
  function finishPlay() {
    const P = RP.res.log[RP.i]; tally(P); rpBox(); rpHud(P);
    const off = P.poss === 'A' ? RP.GI.away : RP.GI.home;
    const now = R.root.querySelector('[data-now]'), prev = R.root.querySelector('[data-prev]');
    prev.textContent = now.textContent; now.textContent = P.text;
  }
  function toEnd() {
    if (RP.done) return;
    const L = RP.res.log; while (RP.i < L.length - 1) { if (RP.i >= 0) { tally(L[RP.i]) } RP.i++ }
    tally(L[L.length - 1]); RP.i = L.length; rpBox(); R.root.querySelector('[data-prev]').textContent = L[L.length - 1].text; finalScreen();
  }
  function finalScreen() {
    RP.done = true; G.play = null; const L = RP.res.log, sc = L[L.length - 1].sc, A = RP.GI.away, H = RP.GI.home;
    RP.wp = { A: sc.A > sc.H ? 1 : sc.A === sc.H ? .5 : 0, H: sc.H > sc.A ? 1 : sc.A === sc.H ? .5 : 0 };
    rpHud(L[L.length - 1]); R.root.querySelector('[data-clock]').textContent = 'Final' + (L[L.length - 1].q > 4 ? ' (OT)' : '');
    R.root.querySelector('[data-sit]').textContent = sc.A === sc.H ? 'Tie' : `${sc.A > sc.H ? A.city : H.city} wins`;
    R.root.querySelector('[data-now]').textContent = `Final: ${A.city} ${sc.A}, ${H.city} ${sc.H}.`;
    rpBanner('FINAL', `${A.abbr} ${sc.A} · ${H.abbr} ${sc.H}`, 1e9); snd('whistle');
    const b = R.root.querySelector('[data-a=pause]'); if (b) b.disabled = true;
    if (RP.o.onEnd) RP.o.onEnd(sc);
  }

  /* --- scripted animation of one logged play --- */
  function buildAnim(P) {
    const d = P.poss === 'A' ? 1 : -1, los = d > 0 ? 10 + P.ball : 110 - P.ball, X = f => los + d * f;
    const mk = (team, role, f, y) => ({ team, role, x: X(f), y, vx: 0, vy: 0, a: Math.random() * 6, stun: 0, eng: null, face: team === 'O' ? d : -d, path: null });
    const QB = mk('O', 'QB', -4.5, 20), RB = mk('O', 'RB', -6.5, 20.4), OL = [mk('O', 'OL', -1, 17.4), mk('O', 'OL', -1, 20), mk('O', 'OL', -1, 22.6)], WR = [mk('O', 'WR', -1, 4.5), mk('O', 'WR', -1, 35.5)];
    const DL = [mk('D', 'DL', 1.1, 17), mk('D', 'DL', 1.1, 20), mk('D', 'DL', 1.1, 23)], LB = [mk('D', 'LB', 5, 14.5), mk('D', 'LB', 5, 25.5)], CB = [mk('D', 'CB', 6, 4.5), mk('D', 'CB', 6, 35.5)];
    const Pl = [QB, RB, ...OL, ...WR, ...DL, ...LB, ...CB];
    const L = { P: Pl, ball: { st: 'held', h: QB, x: QB.x, y: QB.y }, passPlay: false, ctrl: null, done: false };
    const A = { P, L, t: 0, T: 2.4, hold: .9, d, los, ev: [] };
    const at = (p, pts) => { p.path = [[0, p.x, p.y], ...pts] };
    const rr = (a, b) => a + Math.random() * (b - a);
    const off = P.poss === 'A' ? RP.GI.away : RP.GI.home;
    const tgtIsRB = P.tgt && off.pos[P.tgt] === 'RB', tgtIsTE = P.tgt && off.pos[P.tgt] === 'TE';
    const rush = (car, t0, ex, ey, T) => {
      // defenders converge to the tackle spot
      [...DL, ...LB, ...CB].forEach((p, i) => { const near = i === 3 || i === 4 || i === 0; const lag = near ? .7 : rr(1.4, 4); const ang = rr(-1.2, 1.2);
        at(p, [[t0 + .2, p.x - d * .4, p.y + (ey - p.y) * .2], [T, ex + d * lag * Math.cos(ang), ey + lag * Math.sin(ang)]]) });
      OL.forEach(p => at(p, [[.5, p.x + d * 1.2, p.y], [T, p.x + d * Math.min(6, Math.max(1, (ex - los) * d * .4)), p.y + (ey - p.y) * .3]]));
      WR.forEach(p => at(p, [[1, p.x + d * 5, p.y], [T, (p.x + ex) / 2 + d * 3, p.y + (ey - p.y) * .4]]));
      A.tackler = LB[0]; A.carrier = car;
    };
    const tackleAt = (car, tt) => A.ev.push([tt, () => { car.stun = 9; (A.tackler || DL[1]).stun = 9; snd('hit') }]);
    switch (P.type) {
      case 'run': case 'fum': {
        const qbRun = P.who === off.qb, car = qbRun ? QB : RB, yd = P.td ? P.yds + 3 : P.yds, ex = X(yd), ey = clamp(20 + rr(-9, 9), 3, 37);
        const T = .5 + Math.max(.9, Math.abs(yd) / 7.5 + .3); A.T = T;
        if (!qbRun) { at(RB, [[.35, X(-3), 20.2], [T, ex, ey]]); at(QB, [[.4, X(-5), 19.5], [T, X(-6), 19]]); A.ev.push([.35, () => { L.ball.h = RB }]) }
        else at(QB, [[.6, X(-2), 20 + (ey - 20) * .3], [T, ex, ey]]), at(RB, [[T, X(-3), 26]]);
        rush(car, .35, ex, ey, T); if (!P.td) tackleAt(car, T); if (P.type === 'fum') A.ev.push([T, () => { L.ball = { st: 'air', x: ex, y: ey, z: 0, t: 0 }; rpBanner('FUMBLE!', `${RP.E.short(P.who)} loses it`, 1500); snd('bad') }]);
        break }
      case 'sack': {
        A.T = 1.6; at(QB, [[.6, X(-6), 20], [1.6, X(P.yds), 20.6]]); at(RB, [[.8, X(-5), 24]]);
        WR.forEach(p => at(p, [[1.6, p.x + d * 12, p.y]])); OL.forEach(p => at(p, [[.6, p.x - d * 1.2, p.y]]));
        at(DL[1], [[.5, X(-.5), 20.5], [1.4, X(-5.8), 20.4]]); at(DL[0], [[1.6, X(-4), 18]]); at(DL[2], [[1.6, X(-4), 22]]);
        LB.forEach(p => at(p, [[1.6, X(-1), p.y]])); CB.forEach(p => at(p, [[1.6, p.x + d * 8, p.y]]));
        A.tackler = DL[1]; tackleAt(QB, 1.5); A.ev.push([1.5, () => rpBanner('SACK!', '', 1100)]);
        break }
      case 'pass': case 'inc': case 'int': {
        const rcv = tgtIsRB ? RB : (P.tgt ? (hashS(P.tgt) % 2 ? WR[0] : WR[1]) : WR[0]);
        if (tgtIsTE && rcv !== RB) rcv.y = rcv === WR[0] ? 12 : 28;
        const air = clamp(P.air || 8, -2, 60), cy = rcv === RB ? 20 + (Math.random() < .5 ? -9 : 9) : clamp(rcv.y + (rcv.y < 20 ? rr(2, 9) : -rr(2, 9)), 3, 37);
        const cx = X(Math.min(air, 100 - P.ball + 8)), fly = Math.max(.35, Math.hypot(cx - X(-6), cy - 20) / 24), tThrow = .9 + Math.min(.6, Math.abs(air) / 40), tCatch = tThrow + fly;
        at(QB, [[.55, X(-6), 20], [tCatch + 1.5, X(-5), 20]]);
        at(rcv, [[tCatch, cx, cy]]);
        const others = [...WR, RB].filter(p => p !== rcv); others.forEach((p, i) => at(p, [[tCatch, p.x + d * rr(6, 14), p.y + (p === RB ? rr(-6, 6) : 0)]]));
        OL.forEach(p => at(p, [[.6, p.x - d * 1.4, p.y]]));
        DL.forEach((p, i) => at(p, [[.8, p.x - d * 1.2, p.y], [tCatch, X(-3.5), 20 + (i - 1) * 2]]));
        const cv = rcv === WR[0] ? CB[0] : rcv === WR[1] ? CB[1] : LB[0];
        A.ev.push([tThrow, () => { L.ball = { st: 'air', sx: QB.x, sy: QB.y, tx: cx, ty: cy, x: QB.x, y: QB.y, z: 0, t: 0, T: fly, hgt: Math.min(4.5, Math.abs(air) / 7 + 1) }; snd('snap') }]);
        if (P.type === 'pass') {
          const yd = P.td ? P.yds + 3 : P.yds, ex = X(yd), ey = clamp(cy + rr(-6, 6), 3, 37), T = tCatch + Math.max(.35, Math.abs(yd - air) / 7.5 + .2); A.T = T;
          rcv.path.push([T, ex, ey]);
          A.ev.push([tCatch, () => { L.ball = { st: 'held', h: rcv } }]);
          at(cv, [[tCatch, cx + d * 1.5, cy + 1], [T, ex + d * .7, ey]]); A.tackler = cv;
          [...LB, ...CB].filter(p => p !== cv).forEach(p => at(p, [[tCatch, p.x + d * rr(1, 5), p.y], [T, ex + d * rr(1.5, 4), ey + rr(-3, 3)]]));
          if (!P.td) tackleAt(rcv, T);
        } else if (P.type === 'inc') {
          A.T = tCatch + .4; at(cv, [[tCatch, cx + d * .4, cy + .6]]);
          [...LB, ...CB].filter(p => p !== cv).forEach(p => at(p, [[A.T, p.x + d * rr(2, 6), p.y]]));
          A.ev.push([tCatch, () => { L.ball = { st: 'air', x: cx + d, y: cy + 1.5, z: 0, t: 0 }; snd('whistle') }]);
        } else {
          const ret = P.ret || 0, ex = cx - d * (ret + (P.pick6 ? 30 : 0)), T = tCatch + Math.max(.5, (ret + (P.pick6 ? 30 : 0)) / 7.5 + .3); A.T = T;
          at(cv, [[tCatch, cx, cy], [T, ex, clamp(cy + rr(-6, 6), 3, 37)]]); rcv.path.push([T, ex + d * 1, cy]);
          [...LB, ...CB].filter(p => p !== cv).forEach(p => at(p, [[T, p.x + d * rr(3, 8), p.y]]));
          A.ev.push([tCatch, () => { L.ball = { st: 'held', h: cv }; rpBanner('INTERCEPTED!', '', 1500); snd('bad') }]);
          A.tackler = rcv; if (!P.pick6) A.ev.push([T, () => { cv.stun = 9; rcv.stun = 9; snd('hit') }]);
        }
        break }
      case 'punt': case 'fg': {
        const kick = P.type === 'punt' ? -12 : -7; at(QB, [[.01, X(kick), 20]]); QB.x = X(kick); A.T = 2.2;
        const tx = P.type === 'punt' ? X(Math.min(P.net || 40, 100 - P.ball + 8)) : (d > 0 ? 120.5 : -.5), ty = P.type === 'fg' ? (P.good ? 20 : 20 + (Math.random() < .5 ? -5 : 5)) : 20 + rr(-8, 8);
        A.ev.push([.5, () => { L.ball = { st: 'air', sx: QB.x, sy: 20, tx, ty, x: QB.x, y: 20, z: 0, t: 0, T: 1.6, hgt: P.type === 'punt' ? 9 : 6 }; snd('snap') }]);
        [...WR, ...OL, RB].forEach(p => at(p, [[2.2, p.x + d * (P.type === 'punt' ? rr(15, 30) : 1), p.y]]));
        [...DL, ...LB, ...CB].forEach(p => at(p, [[2.2, p.x + (P.type === 'punt' ? d * rr(5, 20) : -d * .8), p.y]]));
        A.ev.push([2.1, () => P.type === 'fg' ? (rpBanner(P.good ? "IT'S GOOD!" : 'NO GOOD', `${P.dist}-yard field goal`, 1500), snd(P.good ? 'good' : 'bad')) : snd('whistle')]);
        break }
    }
    if (P.td || P.pick6) A.ev.push([A.T, () => { rpBanner('TOUCHDOWN!', `${(P.pick6 ? (P.poss === 'A' ? RP.GI.home : RP.GI.away) : off).city}`, 1900); snd('td') }]), A.hold = 1.6;
    else if (P.safety) A.ev.push([A.T, () => { rpBanner('SAFETY!', '', 1500) }]), A.hold = 1.4;
    else if (P.first && P.type !== 'punt') A.ev.push([A.T, () => snd('good')]);
    else if (P.downs) A.ev.push([A.T, () => rpBanner('TURNOVER ON DOWNS', '', 1300)]);
    Pl.forEach(p => { if (!p.path) at(p, [[A.T, p.x, p.y]]) });
    A.ev.sort((a, b) => a[0] - b[0]);
    return A;
  }
  const hashS = s => [...s].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7);
  function stepAnim(A) {
    const t = A.t;
    for (const p of A.L.P) {
      if (p.stun > 0) { p.vx = p.vy = 0; continue }
      const pa = p.path; let k = 0; while (k < pa.length - 1 && pa[k + 1][0] < t) k++;
      let nx, ny;
      if (k >= pa.length - 1) { nx = pa[pa.length - 1][1]; ny = pa[pa.length - 1][2] }
      else { const [t0, x0, y0] = pa[k], [t1, x1, y1] = pa[k + 1], f = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 1; nx = x0 + (x1 - x0) * f; ny = y0 + (y1 - y0) * f }
      const dt = 1 / 60; p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt; const sp = Math.hypot(nx - p.x, ny - p.y); p.a += sp * 2.2; if (Math.abs(nx - p.x) > .01) p.face = Math.sign(nx - p.x);
      p.x = nx; p.y = ny;
    }
    while (A.ev.length && A.ev[0][0] <= t) A.ev.shift()[1]();
    const b = A.L.ball;
    if (b.st === 'air' && b.T) { if (b.t0 == null) b.t0 = t; const k = Math.min(1, (t - b.t0) / b.T); b.x = b.sx + (b.tx - b.sx) * k; b.y = b.sy + (b.ty - b.sy) * k; b.z = 4 * b.hgt * k * (1 - k) }
    else if (b.st === 'held') { b.x = b.h.x; b.y = b.h.y }
  }

  window.SJGame = { mount, stop, replay };
})();
