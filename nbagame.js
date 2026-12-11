/* Stat Jawn NBA game viewer: replays one simulated game play by play on a court, with a scoreboard,
   live win odds re-simulated after every play, a running box score and the play feed. */
(function (root) {
  'use strict';
  let timer = null, tok = 0;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qn = q => q <= 4 ? ['', '1st', '2nd', '3rd', '4th'][q] : q === 5 ? 'OT' : (q - 4) + 'OT';
  function stop() { tok++; if (timer) clearTimeout(timer); timer = null }
  function court() {
    const L = (x, o) => `<g transform="translate(${x} 0) scale(${o} 1)">
      <rect x="0" y="17" width="19" height="16" class="nc-paint"/><circle cx="19" cy="25" r="6" class="nc-ln"/>
      <path d="M0 3 H14 A23.75 23.75 0 0 1 14 47 H0" class="nc-ln"/><circle cx="5.25" cy="25" r=".9" class="nc-rim"/><path d="M4 22 V28" class="nc-ln"/></g>`;
    return `<svg class="nc" viewBox="0 0 94 50" role="img" aria-label="Shot chart"><rect x="0" y="0" width="94" height="50" class="nc-fl" rx="1"/>
      ${L(0, 1)}${L(94, -1)}<path d="M47 0 V50" class="nc-ln"/><circle cx="47" cy="25" r="6" class="nc-ln"/><g class="nc-shots"></g></svg>`;
  }
  function replay(el, o) {
    stop(); const my = ++tok;
    const E = o.engine, g = o.game, G = { away: g.inp.away, home: g.inp.home };
    const run = E.play(G, o.seed, { log: true }); const log = run.log;
    const name = { A: g.inp.away, H: g.inp.home };
    let i = 0, speed = o.speed || 2, playing = true, odds = [], box = {};
    const keys = ['pts', 'reb', 'ast', 'tpm', 'stl', 'blk', 'tov', 'fgm', 'fga'];
    el.innerHTML = `<div class="ng">
      <div class="ng-sb"><div class="ng-t"><b>${esc(name.A.short)}</b><span data-s="A">0</span></div><div class="ng-c"><b data-q>1st</b><span data-c>12:00</span></div><div class="ng-t r"><span data-s="H">0</span><b>${esc(name.H.short)}</b></div></div>
      <div class="ng-wp"><span data-wa>50%</span><div class="ng-bar"><i data-wb style="width:50%"></i></div><span data-wh>50%</span></div>
      <div class="ng-main">${court()}<div class="ng-feed" aria-live="polite"></div></div>
      <svg class="ng-spark" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="30" x2="400" y2="30" class="ng-mid"/><polyline data-sp fill="none" stroke-width="2"/></svg>
      <div class="ng-ctl"><button class="btn" data-pp>Pause</button><div class="rp-seg" role="group" aria-label="Speed">${[1, 2, 4, 10].map(v => `<button data-sv="${v}" aria-pressed="${v === speed}">${v}×</button>`).join('')}</div><button class="btn ghost" data-nq>Next quarter</button><button class="btn ghost" data-end>Final</button><button class="btn ghost" data-rs>Restart</button></div>
      <div class="ng-box"><div class="rp-seg" role="group" aria-label="Box score team"><button data-bt="A" aria-pressed="true">${esc(name.A.short)}</button><button data-bt="H" aria-pressed="false">${esc(name.H.short)}</button></div><div class="tbox" data-box></div></div></div>`;
    const $ = s => el.querySelector(s); let bt = 'A';
    const teamOf = {}; g.inp.away.pl.forEach(p => teamOf[p.n] = 'A'); g.inp.home.pl.forEach(p => teamOf[p.n] = 'H');
    const add = (n, k, v) => { if (!n) return; const b = box[n] || (box[n] = Object.fromEntries(keys.map(x => [x, 0]))); b[k] += v };
    function apply(e) {
      if (e.type === '2pt' || e.type === '3pt') { add(e.who, 'fga', 1); if (e.made) { add(e.who, 'fgm', 1); add(e.who, 'pts', e.pts); if (e.type === '3pt') add(e.who, 'tpm', 1); add(e.ast, 'ast', 1) } else { add(e.blk, 'blk', 1); add(e.reb, 'reb', 1) } }
      if (e.type === 'ft') add(e.who, 'pts', e.made);
      if (e.type === 'tov') { add(e.who, 'tov', 1); add(e.stl, 'stl', 1) }
    }
    function renderBox() {
      const P = g.inp[bt === 'A' ? 'away' : 'home'].pl;
      $('[data-box]').innerHTML = `<table><thead><tr><th class="l">Player</th><th>Pts</th><th>Reb</th><th>Ast</th><th>3PM</th><th>FG</th><th>Stl</th><th>Blk</th><th>TO</th></tr></thead><tbody>${P.map(p => { const b = box[p.n] || {}; return `<tr><td class="l main">${esc(p.n)}<span class="sub">${esc(p.pos)}</span></td><td class="num main">${b.pts || 0}</td><td class="num">${b.reb || 0}</td><td class="num">${b.ast || 0}</td><td class="num">${b.tpm || 0}</td><td class="num">${b.fgm || 0}-${b.fga || 0}</td><td class="num">${b.stl || 0}</td><td class="num">${b.blk || 0}</td><td class="num">${b.tov || 0}</td></tr>` }).join('')}</tbody></table>`
    }
    function shot(e) {
      if (!(e.type === '2pt' || e.type === '3pt')) return;
      const left = e.team === 'A', X = left ? e.y : 94 - e.y, Y = left ? 25 + e.x : 25 - e.x;
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', X.toFixed(2)); c.setAttribute('cy', Y.toFixed(2)); c.setAttribute('r', '1.05');
      c.setAttribute('class', `nc-s ${left ? 'a' : 'h'}${e.made ? ' m' : ''}`); $('.nc-shots').appendChild(c);
      const all = $('.nc-shots').children; for (const x of all) x.classList.remove('last'); c.classList.add('last');
    }
    function wp(e) {
      if (e.type === 'period' && e.q > 4 && e.sc.A !== e.sc.H) return odds[odds.length - 1];
      const st = { q: e.q, clk: e.clk, poss: e.team ? (e.team === 'A' ? 'H' : 'A') : 'A', tip: 'A', sc: { ...e.sc }, over: false };
      if (e.q >= 4 && e.clk <= 0 && e.sc.A !== e.sc.H) return e.sc.A > e.sc.H ? 1 : 0;
      return E.oddsFrom(G, st, 160, o.seed + i * 31).A;
    }
    function draw(e, quiet) {
      $('[data-s="A"]').textContent = e.sc.A; $('[data-s="H"]').textContent = e.sc.H; $('[data-q]').textContent = qn(e.q); $('[data-c]').textContent = E.mmss(e.clk);
      const a = odds[odds.length - 1] ?? .5; $('[data-wa]').textContent = Math.round(a * 100) + '%'; $('[data-wh]').textContent = Math.round((1 - a) * 100) + '%'; $('[data-wb]').style.width = (a * 100) + '%';
      const pts = odds.map((v, k) => `${(k / Math.max(1, log.length - 1) * 400).toFixed(1)},${(60 - v * 60).toFixed(1)}`).join(' '); $('[data-sp]').setAttribute('points', pts);
      if (!quiet) { const f = $('.ng-feed'); const d = document.createElement('div'); d.className = 'ng-p' + (e.type === 'period' ? ' per' : '') + (e.team ? ' ' + e.team.toLowerCase() : ''); d.innerHTML = `<span>${qn(e.q)} ${E.mmss(e.clk)}</span>${esc(e.text)}`; f.prepend(d); while (f.children.length > 9) f.lastChild.remove() }
    }
    function step(quiet) {
      if (i >= log.length) return false; const e = log[i]; apply(e); shot(e); odds.push(wp(e)); draw(e, quiet); i++;
      if (i >= log.length) { $('[data-q]').textContent = 'Final' + (e.q > 4 ? ' / ' + qn(e.q) : ''); $('[data-c]').textContent = ''; playing = false; $('[data-pp]').textContent = 'Replay'; renderBox() }
      return true
    }
    function loop() { if (my !== tok || !playing) return; if (!step()) return; if (i % 4 === 0) renderBox(); timer = setTimeout(loop, 1100 / speed) }
    const fast = cond => { while (i < log.length && cond(log[i])) step(true); renderBox(); const f = $('.ng-feed'); f.innerHTML = ''; log.slice(Math.max(0, i - 8), i).forEach(e => { const d = document.createElement('div'); d.className = 'ng-p' + (e.type === 'period' ? ' per' : '') + (e.team ? ' ' + e.team.toLowerCase() : ''); d.innerHTML = `<span>${qn(e.q)} ${E.mmss(e.clk)}</span>${esc(e.text)}`; f.prepend(d) }) };
    $('[data-pp]').onclick = () => { if (i >= log.length) { replay(el, { ...o, speed }); return } playing = !playing; $('[data-pp]').textContent = playing ? 'Pause' : 'Play'; if (playing) loop() };
    el.querySelectorAll('[data-sv]').forEach(b => b.onclick = () => { speed = +b.dataset.sv; o.onSpeed && o.onSpeed(speed); el.querySelectorAll('[data-sv]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
    $('[data-nq]').onclick = () => { const q = log[Math.min(i, log.length - 1)].q; fast(e => e.q === q && e.type !== 'period'); if (i < log.length) step() };
    $('[data-end]').onclick = () => { fast(() => true) };
    $('[data-rs]').onclick = () => replay(el, { ...o, speed });
    el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { bt = b.dataset.bt; el.querySelectorAll('[data-bt]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderBox() });
    renderBox(); loop();
  }
  root.SJNGame = { replay, stop };
})(window);
