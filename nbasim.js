/* Stat Jawn NBA game simulator: plays a game possession by possession. Same code runs offline (node, 20,000 games
   per matchup) and in the app (replays one of those games exactly from its seed, and re-sims from any point for live win odds). */
(function (root) {
  'use strict';
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function pick(r, arr, k) { let t = 0; for (const x of arr) t += x[k]; let u = r() * t; for (const x of arr) { u -= x[k]; if (u <= 0) return x } return arr[arr.length - 1] }
  const short = n => { if (!n) return '?'; const p = n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, '').split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n };
  const mmss = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.floor(s)) % 60).padStart(2, '0');
  const QLEN = 720, OTLEN = 300;

  function newState(r) { const p = r() < .5 ? 'A' : 'H'; return { q: 1, clk: QLEN, poss: p, tip: p, sc: { A: 0, H: 0 }, over: false } }
  function cloneState(s) { return { ...s, sc: { ...s.sc } } }
  const KEYS = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'oreb', 'dreb', 'reb', 'ast', 'stl', 'blk', 'tov'];
  function stat(box, n, k, v) { if (!box) return; const b = box[n] || (box[n] = Object.fromEntries(KEYS.map(x => [x, 0]))); b[k] += v }
  /* court spot for a shot (feet; hoop at 0,5.25 on a 50 x 47 half court) */
  function spot(r, three) {
    if (three) { const corner = r() < .28; if (corner) { const side = r() < .5 ? -1 : 1; return [side * (22.5 + r() * 1.2), 3 + r() * 9] } const a = (-68 + r() * 136) * Math.PI / 180, d = 24 + r() * 3.5; return [Math.sin(a) * d, 5.25 + Math.cos(a) * d] }
    const rim = r() < .55; const a = (-85 + r() * 170) * Math.PI / 180, d = rim ? 1 + r() * 5 : 7 + r() * 14; return [Math.sin(a) * d, Math.max(1, 5.25 + Math.cos(a) * d)]
  }

  /* one possession. Mutates s, appends events to log when given, adds to box when given */
  function possession(s, G, r, log, box) {
    const me = s.poss, off = me === 'A' ? G.away : G.home, df = me === 'A' ? G.home : G.away, k = off.k || 1;
    const ev = (o) => { if (log) log.push({ q: s.q, clk: Math.max(0, Math.round(s.clk)), team: me, sc: { ...s.sc }, ...o }) };
    let reb = 0;
    while (true) {
      // time used: 4 to 24 seconds, shorter after an offensive rebound; late in a quarter, use what's left
      let t = reb ? 4 + r() * 10 : Math.max(4, Math.min(24, (off.sec || 14.4) * (0.55 + 0.9 * r())));
      if (t >= s.clk) t = s.clk;
      s.clk -= t;
      // turnover
      if (r() < off.tovr * (reb ? .7 : 1)) {
        const who = pick(r, off.pl, 'tovw'); stat(box, who.n, 'tov', 1);
        if (r() < .52) { const thief = pick(r, df.pl, 'stlw'); stat(box, thief.n, 'stl', 1); ev({ type: 'tov', who: who.n, stl: thief.n, text: `${short(thief.n)} steals it from ${short(who.n)}.` }) }
        else ev({ type: 'tov', who: who.n, text: `${short(who.n)} turnover.` });
        break;
      }
      // shooting foul: two free throws
      if (r() < off.ftr / 2) {
        const who = pick(r, off.pl, 'ftw'); let m = 0; for (let i = 0; i < 2; i++) if (r() < who.ftp) m++;
        stat(box, who.n, 'fta', 2); stat(box, who.n, 'ftm', m); stat(box, who.n, 'pts', m); s.sc[me] += m;
        ev({ type: 'ft', who: who.n, made: m, pts: m, text: `${short(who.n)} makes ${m} of 2 free throws.` });
        if (m === 2 || r() > off.orbr * .6) { if (m < 2) { const d = pick(r, df.pl, 'drw'); stat(box, d.n, 'dreb', 1); stat(box, d.n, 'reb', 1) } break }
        const o = pick(r, off.pl, 'orw'); stat(box, o.n, 'oreb', 1); stat(box, o.n, 'reb', 1); reb = 1; if (s.clk <= 0) break; continue;
      }
      // field goal attempt
      const sh = pick(r, off.pl, 'usew'), three = r() < sh.tpr, p = Math.min(.8, (three ? sh.tpp : sh.fg2p) * k * (df.dk || 1));
      const made = r() < p, xy = spot(r, three);
      stat(box, sh.n, 'fga', 1); if (three) stat(box, sh.n, 'tpa', 1);
      if (made) {
        const pts = three ? 3 : 2; stat(box, sh.n, 'fgm', 1); stat(box, sh.n, 'pts', pts); if (three) stat(box, sh.n, 'tpm', 1); s.sc[me] += pts;
        let ast = null; if (r() < (three ? .82 : .55)) { const cands = off.pl.filter(x => x !== sh); if (cands.length) { ast = pick(r, cands, 'astw'); stat(box, ast.n, 'ast', 1) } }
        // and-one
        let and1 = false, a1 = 0; if (!three && r() < .07) { and1 = true; stat(box, sh.n, 'fta', 1); if (r() < sh.ftp) { a1 = 1; stat(box, sh.n, 'ftm', 1); stat(box, sh.n, 'pts', 1); s.sc[me] += 1 } }
        ev({ type: three ? '3pt' : '2pt', who: sh.n, made: true, ast: ast && ast.n, x: xy[0], y: xy[1], pts: pts + a1, and1, text: `${short(sh.n)} ${three ? 'hits a three' : xy[1] < 9 && Math.abs(xy[0]) < 6 ? 'scores at the rim' : 'hits a jumper'}${ast ? ` (${short(ast.n)} assist)` : ''}${and1 ? (a1 ? ', and one' : ', misses the and-one') : ''}.` });
        break;
      }
      let blk = null; if (!three && r() < .09) { blk = pick(r, df.pl, 'blkw'); stat(box, blk.n, 'blk', 1) }
      const orb = r() < off.orbr;
      const rb = orb ? pick(r, off.pl, 'orw') : pick(r, df.pl, 'drw'); stat(box, rb.n, orb ? 'oreb' : 'dreb', 1); stat(box, rb.n, 'reb', 1);
      ev({ type: three ? '3pt' : '2pt', who: sh.n, made: false, blk: blk && blk.n, x: xy[0], y: xy[1], reb: rb.n, orb, text: `${short(sh.n)} misses ${three ? 'a three' : 'a shot'}${blk ? ` (blocked by ${short(blk.n)})` : ''}. ${orb ? 'Offensive' : 'Defensive'} rebound ${short(rb.n)}.` });
      if (!orb || s.clk <= 0) break; reb = 1;
    }
    s.poss = me === 'A' ? 'H' : 'A';
    if (s.clk <= 0) {
      if (s.q < 4 || s.sc.A === s.sc.H) { s.q++; s.clk = s.q <= 4 ? QLEN : OTLEN; s.poss = s.q <= 4 ? ((s.q === 2 || s.q === 3) ? (s.tip === 'A' ? 'H' : 'A') : s.tip) : (r() < .5 ? 'A' : 'H'); if (log) log.push({ q: s.q, clk: s.clk, type: 'period', sc: { ...s.sc }, text: s.q <= 4 ? `Start of the ${['', '1st', '2nd', '3rd', '4th'][s.q]} quarter.` : `Overtime${s.q > 5 ? ' ' + (s.q - 4) : ''}.` }) }
      else s.over = true;
    }
  }
  function play(G, seed, opt = {}) {
    const r = rng(seed), s = opt.state ? cloneState(opt.state) : newState(r), log = opt.log ? [] : null, box = opt.box ? {} : null;
    let n = 0; while (!s.over && n++ < 800) possession(s, G, r, log, box);
    return { sc: s.sc, log, box, state: s };
  }
  function oddsFrom(G, state, n, seed) { let a = 0, h = 0; for (let i = 0; i < n; i++) { const g = play(G, seed + i * 7919, { state }); if (g.sc.A > g.sc.H) a++; else h++ } return { A: a / n, H: h / n } }
  function calibrate(G, seed) {
    G.away.k = G.away.k || 1; G.home.k = G.home.k || 1;
    for (let it = 0; it < 8; it++) {
      let a = 0, h = 0; const N = 1200;
      for (let i = 0; i < N; i++) { const g = play(G, seed + 100000 + it * N + i); a += g.sc.A; h += g.sc.H }
      a /= N; h /= N;
      G.away.k *= Math.pow(G.away.imp / Math.max(1, a), .8); G.home.k *= Math.pow(G.home.imp / Math.max(1, h), .8);
      G.away.k = Math.min(1.5, Math.max(.7, G.away.k)); G.home.k = Math.min(1.5, Math.max(.7, G.home.k));
    }
  }
  const quantArr = arr => { const s = Float64Array.from(arr).sort(); return Array.from({ length: 101 }, (_, j) => s[Math.min(s.length - 1, Math.floor(j / 100 * (s.length - 1)))]) };
  const quant = (arr, q) => { const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))] };
  function summarize(G, n, seed) {
    const A = new Float64Array(n), H = new Float64Array(n), OT = new Uint8Array(n), keys = ['pts', 'reb', 'ast', 'tpm', 'stl', 'blk', 'tov'], box = {};
    const names = [...G.away.pl, ...G.home.pl].map(p => p.n);
    names.forEach(nm => { box[nm] = {}; keys.forEach(k => box[nm][k] = new Float32Array(n)) });
    for (let i = 0; i < n; i++) {
      const g = play(G, seed + i, { box: true }); A[i] = g.sc.A; H[i] = g.sc.H; OT[i] = g.state.q > 4 ? 1 : 0;
      for (const nm in g.box) if (box[nm]) for (const k of keys) box[nm][k][i] = g.box[nm][k];
    }
    let aw = 0, hw = 0, cov = 0, push = 0, over = 0, under = 0; const favH = G.line >= 0, fb = Math.abs(G.line);
    for (let i = 0; i < n; i++) { const m = H[i] - A[i], t = A[i] + H[i]; if (m > 0) hw++; else aw++; const fm = favH ? m : -m; if (fm > fb) cov++; else if (fm === fb) push++; if (t > G.total) over++; else if (t < G.total) under++ }
    const medM = quant(Array.from(H, (h, i) => h - A[i]), .5), medT = quant(Array.from(H, (h, i) => h + A[i]), .5);
    let best = 0, bd = 1e9; for (let i = 0; i < Math.min(n, 2000); i++) { const dd = Math.abs((H[i] - A[i]) - medM) * 1.5 + Math.abs(H[i] + A[i] - medT); if (dd < bd) { bd = dd; best = i } }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const props = [];
    for (const side of [G.away, G.home]) for (const p of side.pl) {
      const b = box[p.n]; const pra = Float32Array.from(b.pts, (v, i) => v + b.reb[i] + b.ast[i]);
      const pct = (arr, v) => Math.round(1000 * arr.reduce((c, x) => c + (x >= v), 0) / n) / 10;
      let dd = 0, td = 0; for (let i = 0; i < n; i++) { const c = (b.pts[i] >= 10) + (b.reb[i] >= 10) + (b.ast[i] >= 10) + (b.stl[i] >= 10) + (b.blk[i] >= 10); if (c >= 2) dd++; if (c >= 3) td++ }
      const P = { name: p.n, team: side.code, pos: p.pos, min: p.min };
      keys.forEach(k => P[k] = Math.round(mean(b[k]) * 10) / 10); P.pra = Math.round(mean(pra) * 10) / 10;
      P.d = { pts: quantArr(b.pts), reb: quantArr(b.reb), ast: quantArr(b.ast), tpm: quantArr(b.tpm), pra: quantArr(pra), stl: quantArr(b.stl), blk: quantArr(b.blk), tov: quantArr(b.tov) };
      P.p = { pts20: pct(b.pts, 20), pts25: pct(b.pts, 25), pts30: pct(b.pts, 30), reb10: pct(b.reb, 10), ast8: pct(b.ast, 8), ast10: pct(b.ast, 10), tpm3: pct(b.tpm, 3), tpm5: pct(b.tpm, 5), dd: Math.round(1000 * dd / n) / 10, td: Math.round(1000 * td / n) / 10 };
      props.push(P);
    }
    const hist = {}, thist = {}, ah = {}, hh = {};
    for (let i = 0; i < n; i++) { const m = Math.max(-45, Math.min(45, H[i] - A[i])); hist[m] = (hist[m] || 0) + 1; const t = A[i] + H[i]; thist[t] = (thist[t] || 0) + 1; ah[A[i]] = (ah[A[i]] || 0) + 1; hh[H[i]] = (hh[H[i]] || 0) + 1 }
    return { n, seed, median: seed + best, away: { win: aw / n, avg: mean(A), med: quant(A, .5), hist: ah }, home: { win: hw / n, avg: mean(H), med: quant(H, .5), hist: hh },
      ot: mean(OT), fav_cover: cov / n, push: push / n, over: over / n, under: under / n, medMargin: medM, medTotal: medT, hist, thist, props };
  }
  const api = { rng, play, oddsFrom, calibrate, summarize, short, mmss, QLEN, OTLEN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SJNSim = api;

  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
    const fs = require('fs'); const [inp, outp] = process.argv.slice(2); const IN = JSON.parse(fs.readFileSync(inp, 'utf8'));
    const out = { sport: 'NBA', date: IN.date, n: IN.n, made: new Date().toISOString(), games: [] };
    IN.games.forEach((G, gi) => {
      const seed = (gi + 1) * 1000003 + Number(IN.date.replace(/-/g, '')) % 100000;
      calibrate(G, seed); const t0 = Date.now(); const sm = summarize(G, IN.n, seed);
      out.games.push({ id: G.id, tip: G.tip, tv: G.tv, line: G.line, total: G.total, mkt: !!G.mkt, inp: { away: G.away, home: G.home }, sum: sm });
      console.log(G.id, 'k', G.away.k.toFixed(3), G.home.k.toFixed(3), 'avg', sm.away.avg.toFixed(1), sm.home.avg.toFixed(1), 'imp', G.away.imp, G.home.imp, 'win', (100 * sm.away.win).toFixed(1), (100 * sm.home.win).toFixed(1), 'OT', (100 * sm.ot).toFixed(1), (Date.now() - t0) + 'ms');
    });
    fs.writeFileSync(outp, JSON.stringify(out));
  }
})(typeof window !== 'undefined' ? window : globalThis);
