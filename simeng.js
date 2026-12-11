/* Stat Jawn game simulator: plays an NFL game snap by snap. Same code runs offline (node, 20,000 games per matchup)
   and in the app (replays one of those games exactly from its seed, and re-sims from any point for live win odds). */
(function (root) {
  'use strict';
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function norm(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()) }
  function pick(r, arr) { let t = 0; for (const x of arr) t += x[1]; let u = r() * t; for (const x of arr) { u -= x[1]; if (u <= 0) return x[0] } return arr[arr.length - 1][0] }
  const short = n => { if (!n) return '?'; const p = n.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, '').split(' '); return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : n };
  const mmss = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, Math.round(s)) % 60).padStart(2, '0');

  function newState(r) {
    const recv = r() < .5 ? 'A' : 'H';
    return { q: 1, clk: 900, poss: recv, first: recv, ball: 25, down: 1, togo: 10, sc: { A: 0, H: 0 }, ot: false, over: false, kick: false };
  }
  function cloneState(s) { return { ...s, sc: { ...s.sc } } }
  function stat(box, n, k, v) { if (!box) return; const b = box[n] || (box[n] = { att: 0, cmp: 0, pyd: 0, ptd: 0, int: 0, car: 0, ryd: 0, rtd: 0, tgt: 0, rec: 0, recyd: 0, rectd: 0, td: 0 }); b[k] += v }

  /* one snap (or kick). Mutates s, appends to log when given, adds to box when given */
  function snap(s, G, r, log, box) {
    const off = s.poss === 'A' ? G.away : G.home, df = s.poss === 'A' ? G.home : G.away, k = off.k || 1;
    const me = s.poss, them = me === 'A' ? 'H' : 'A', lead = s.sc[me] - s.sc[them], late = s.q >= 4 && s.clk < 360, hurry = (s.q === 2 || s.q >= 4) && s.clk < 120 && lead <= 0;
    const P = { q: s.q, clk: s.clk, poss: me, ball: s.ball, down: s.down, togo: s.togo };
    let yds = 0, type, txt, td = false, turn = false, clk = 0, who = null, tgt = null, air = 0;
    const toss = () => { s.poss = them; s.down = 1; s.togo = 10 };
    // fourth down
    if (s.down === 4) {
      const dist = 100 - s.ball + 17, need = late && lead < 0, go = (s.togo <= 1 && s.ball >= 45) || (need && (lead < -3 || dist > 52)) || (s.togo <= 2 && s.ball >= 60 && s.ball < 72);
      if (!go && dist <= 55 && !(need && lead < -3)) {
        const p = dist <= 30 ? .97 : dist <= 40 ? .91 : dist <= 47 ? .8 : dist <= 52 ? .66 : .5;
        type = 'fg'; clk = 5;
        if (r() < p) { s.sc[me] += 3; txt = `${off.abbr} ${dist}-yard field goal is good.`; P.good = true; s.kick = true }
        else { txt = `${off.abbr} ${dist}-yard field goal is no good.`; toss(); s.ball = Math.max(20, 100 - (s.ball - 7)); P.good = false }
        P.dist = dist;
      } else if (!go) {
        const net = Math.round(42 + 6 * norm(r)); type = 'punt'; clk = 8; P.net = net;
        if (s.ball + net >= 100) { toss(); s.ball = 20; txt = `${off.abbr} punts into the end zone. Touchback.` }
        else { const at = s.ball + net; toss(); s.ball = 100 - at; txt = `${off.abbr} punts ${net} yards.` }
      }
      if (type) { end(s, clk, G); P.type = type; P.text = txt; P.sc = { ...s.sc }; if (log) log.push(P); return P }
    }
    let pr = off.pr;
    if (s.down === 3 && s.togo >= 5) pr = .82; else if (s.down >= 2 && s.togo <= 2) pr = .38;
    if (s.q >= 3 && lead <= -9) pr += .15; if (late && lead >= 9) pr -= .25; if (hurry) pr = .85; if (s.ball >= 96) pr = .45;
    pr = Math.max(.15, Math.min(.92, pr));
    if (r() < pr) {
      const qb = off.qb;
      if (r() < off.sack) { type = 'sack'; yds = -Math.round(5 + 3 * Math.abs(norm(r))); who = qb; txt = `${short(qb)} sacked for a loss of ${-yds}.`; clk = hurry ? 12 : 34 }
      else {
        tgt = pick(r, off.tgt.length ? off.tgt : [[qb, 1]]); stat(box, qb, 'att', 1); stat(box, tgt, 'tgt', 1); who = qb;
        if (r() < off.int) {
          air = Math.round(8 + 10 * r()); type = 'int'; turn = true; clk = 8;
          stat(box, qb, 'int', 1); txt = `${short(qb)} pass intended for ${short(tgt)} is intercepted.`;
          const at = Math.min(99, s.ball + air), ret = Math.round(Math.max(0, 8 * Math.abs(norm(r)))); P.air = air; P.ret = ret;
          toss(); s.ball = Math.max(1, Math.min(99, 100 - at + ret));
          if (100 - at + ret >= 100) { s.sc[them] += 7; txt += ` Returned for a touchdown!`; P.pick6 = true; s.kick = true; s.poss = them }
        } else if (r() < Math.min(.85, off.cmp * (s.togo >= 15 ? .92 : 1))) {
          const mu = Math.log(off.cy * k) - .3; yds = Math.max(-3, Math.round(Math.exp(mu + .77 * norm(r))));
          air = Math.max(-2, Math.min(yds, Math.round(yds * (.35 + .5 * r())))); type = 'pass';
          if (s.ball + yds >= 100) { yds = 100 - s.ball; td = true }
          stat(box, qb, 'cmp', 1); stat(box, qb, 'pyd', yds); stat(box, tgt, 'rec', 1); stat(box, tgt, 'recyd', yds);
          if (td) { stat(box, qb, 'ptd', 1); stat(box, tgt, 'rectd', 1); stat(box, tgt, 'td', 1) }
          txt = `${short(qb)} pass to ${short(tgt)} for ${td ? yds + ' yards, TOUCHDOWN' : yds === 0 ? 'no gain' : (yds === 1 ? '1 yard' : yds + ' yards')}.`; clk = hurry ? 16 : 32 + 8 * r();
          if (hurry && r() < .4) clk = 7;
        } else { type = 'inc'; air = Math.round(5 + 15 * r()); txt = `${short(qb)} pass incomplete, intended for ${short(tgt)}.`; clk = 6 }
        P.air = air;
      }
      if (type === 'sack') stat(box, off.qb, 'ryd', 0);
    } else {
      who = pick(r, off.rush.length ? off.rush : [[off.qb, 1]]); type = 'run';
      if (r() < off.fum) { type = 'fum'; yds = Math.round(2 + 2 * norm(r)); turn = true; stat(box, who, 'car', 1); stat(box, who, 'ryd', yds); txt = `${short(who)} fumbles, recovered by ${df.abbr}.`; clk = 8;
        const at = Math.min(99, Math.max(1, s.ball + yds)); toss(); s.ball = 100 - at }
      else {
        const qbRun = who === off.qb;
        yds = Math.round(k * ((qbRun ? 5 : off.rmu) - .3 + 3.4 * norm(r)));
        if (r() < .045) yds += Math.round(-14 * k * Math.log(1 - r()));
        yds = Math.max(-5, yds);
        if (s.ball + yds >= 100) { yds = 100 - s.ball; td = true }
        stat(box, who, 'car', 1); stat(box, who, 'ryd', yds); if (td) { stat(box, who, 'rtd', 1); stat(box, who, 'td', 1) }
        txt = `${short(who)} runs for ${td ? yds + ' yards, TOUCHDOWN' : yds > 0 ? (yds === 1 ? '1 yard' : yds + ' yards') : yds === 0 ? 'no gain' : 'a loss of ' + -yds}.`; clk = hurry ? 18 : 34 + 8 * r();
      }
    }
    P.type = type; P.who = who; P.tgt = tgt; P.yds = yds; P.td = td;
    if (!turn) {
      if (td) { s.sc[me] += r() < .95 ? 7 : 6; s.kick = true; toss(); s.poss = me }
      else if (s.ball + yds <= 0) { s.sc[them] += 2; P.safety = true; txt += ' Safety.'; toss(); s.ball = 35; s.poss = them; s.down = 1; s.togo = 10 }
      else {
        s.ball += yds;
        if (yds >= s.togo) { s.down = 1; s.togo = Math.min(10, 100 - s.ball); P.first = true }
        else { s.togo -= yds; s.down++; if (s.down > 4) { P.downs = true; txt += ' Turnover on downs.'; const at = s.ball; toss(); s.ball = 100 - at } }
      }
    }
    end(s, clk, G);
    P.text = txt; P.sc = { ...s.sc }; if (log) log.push(P); return P;
  }
  function end(s, clk, G) {
    if (s.kick) { // kickoff after a score: the scoring team's opponent receives
      s.kick = false; s.poss = s.poss === 'A' ? 'H' : 'A'; s.ball = 25; s.down = 1; s.togo = 10;
      if (s.ot) { s.over = true; return }
    }
    s.clk -= clk;
    if (s.clk <= 0) {
      if (s.q === 2) { s.q = 3; s.clk = 900; s.poss = s.first === 'A' ? 'H' : 'A'; s.ball = 25; s.down = 1; s.togo = 10 }
      else if (s.q < 4) { s.q++; s.clk = 900 }
      else if (s.q === 4 && s.sc.A === s.sc.H) { s.q = 5; s.ot = true; s.clk = 600; s.poss = s.first; s.ball = 25; s.down = 1; s.togo = 10 }
      else s.over = true;
    }
    if (s.ot && s.sc.A !== s.sc.H) s.over = true;
  }
  function play(G, seed, opt = {}) {
    const r = rng(seed), s = opt.state ? cloneState(opt.state) : newState(r), log = opt.log ? [] : null, box = opt.box ? {} : null;
    let n = 0; while (!s.over && n++ < 400) snap(s, G, r, log, box);
    return { sc: s.sc, log, box, state: s };
  }
  /* win odds for each side from a given state, by playing the rest of the game n times */
  function oddsFrom(G, state, n, seed) {
    let a = 0, h = 0, t = 0;
    for (let i = 0; i < n; i++) { const g = play(G, seed + i * 7919, { state }); if (g.sc.A > g.sc.H) a++; else if (g.sc.H > g.sc.A) h++; else t++ }
    return { A: a / n, H: h / n, T: t / n };
  }
  function calibrate(G, seed) {
    G.away.k = G.away.k || 1; G.home.k = G.home.k || 1;
    for (let it = 0; it < 7; it++) {
      let a = 0, h = 0; const N = 1500;
      for (let i = 0; i < N; i++) { const g = play(G, seed + 100000 + it * N + i); a += g.sc.A; h += g.sc.H }
      a /= N; h /= N;
      G.away.k *= Math.pow(G.away.imp / Math.max(1, a), .55); G.home.k *= Math.pow(G.home.imp / Math.max(1, h), .55);
      G.away.k = Math.min(1.8, Math.max(.6, G.away.k)); G.home.k = Math.min(1.8, Math.max(.6, G.home.k));
    }
  }
  const quant = (arr, q) => { const s = Float64Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))] };
  function summarize(G, n, seed) {
    const A = new Float64Array(n), H = new Float64Array(n), box = {}, keys = ['att', 'cmp', 'pyd', 'ptd', 'int', 'car', 'ryd', 'rtd', 'rec', 'recyd', 'td', 'tgt'];
    const names = new Set([G.away.qb, G.home.qb, ...G.away.rush.map(x => x[0]), ...G.home.rush.map(x => x[0]), ...G.away.tgt.map(x => x[0]), ...G.home.tgt.map(x => x[0])]);
    names.forEach(nm => { box[nm] = {}; keys.forEach(k => box[nm][k] = new Float32Array(n)); box[nm].rry = new Float32Array(n) });
    for (let i = 0; i < n; i++) {
      const g = play(G, seed + i, { box: true }); A[i] = g.sc.A; H[i] = g.sc.H;
      for (const nm in g.box) if (box[nm]) { for (const k of keys) box[nm][k][i] = g.box[nm][k]; box[nm].rry[i] = g.box[nm].ryd + g.box[nm].recyd }
    }
    const spreadH = G.spread; // home margin line (positive = home favored, nflverse convention)
    let aw = 0, hw = 0, tie = 0, cov = 0, push = 0, over = 0, under = 0;
    const favH = G.fav === G.home.code;
    for (let i = 0; i < n; i++) {
      const m = H[i] - A[i], t = A[i] + H[i];
      if (m > 0) hw++; else if (m < 0) aw++; else tie++;
      const fm = favH ? m : -m; if (fm > G.fav_by) cov++; else if (fm === G.fav_by) push++;
      if (t > G.total) over++; else if (t < G.total) under++;
    }
    const medM = quant(Array.from(H, (h, i) => h - A[i]), .5), medT = quant(Array.from(H, (h, i) => h + A[i]), .5);
    // the "median game": closest to the median margin and total, picked from the first 2,000 sims
    let best = 0, bd = 1e9;
    for (let i = 0; i < Math.min(n, 2000); i++) { const dd = Math.abs((H[i] - A[i]) - medM) * 1.5 + Math.abs(H[i] + A[i] - medT); if (dd < bd) { bd = dd; best = i } }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const props = [];
    const side = { [G.away.code]: G.away, [G.home.code]: G.home };
    for (const nm of names) {
      const b = box[nm], team = G.away.pos[nm] !== undefined || G.away.qb === nm ? G.away.code : G.home.code, pos = side[team].pos[nm] || 'QB';
      const pct = (k, v) => Math.round(1000 * b[k].reduce((c, x) => c + (x >= v), 0) / n) / 10;
      const P = { name: nm, team, pos };
      if (pos === 'QB') Object.assign(P, { pyd: quant(b.pyd, .5), cmp: quant(b.cmp, .5), att: quant(b.att, .5), ptd: Math.round(mean(b.ptd) * 100) / 100, ryd: quant(b.ryd, .5),
        p: { 'pyd250': pct('pyd', 250), 'pyd300': pct('pyd', 300), 'ptd2': pct('ptd', 2), 'ptd3': pct('ptd', 3), 'cmp20': pct('cmp', 20), 'int1': pct('int', 1), 'td': pct('td', 1) } });
      else Object.assign(P, { car: Math.round(mean(b.car) * 10) / 10, ryd: quant(b.ryd, .5), rec: quant(b.rec, .5), recyd: quant(b.recyd, .5), tgt: Math.round(mean(b.tgt) * 10) / 10,
        p: { 'ryd60': pct('ryd', 60), 'ryd100': pct('ryd', 100), 'rec4': pct('rec', 4), 'rec6': pct('rec', 6), 'recyd50': pct('recyd', 50), 'recyd75': pct('recyd', 75), 'recyd100': pct('recyd', 100), 'td': pct('td', 1), 'td2': pct('td', 2) } });
      // full distributions for pick checking: 101 quantiles for yardage, counts of "at least k" for small whole-number stats
      const qs = k => { const s = Float64Array.from(b[k]).sort(); return Array.from({ length: 101 }, (_, j) => s[Math.min(n - 1, Math.floor(j / 100 * (n - 1)))]) };
      const ge = (k, top) => { const c = new Array(top + 1).fill(0); for (const x of b[k]) for (let v = 0; v <= Math.min(top, x); v++) c[v]++; return c.map(v => Math.round(v / n * 10000) / 10000) };
      P.d = pos === 'QB' ? { pyd: qs('pyd'), ryd: qs('ryd'), cmp: ge('cmp', 40), att: ge('att', 55), ptd: ge('ptd', 6), int: ge('int', 4), td: ge('td', 3), car: ge('car', 15) }
        : { ryd: qs('ryd'), recyd: qs('recyd'), rry: qs('rry'), rec: ge('rec', 15), car: ge('car', 35), td: ge('td', 4), tgt: ge('tgt', 18) };
      props.push(P);
    }
    const hist = {}; for (let i = 0; i < n; i++) { const m = Math.max(-35, Math.min(35, H[i] - A[i])); hist[m] = (hist[m] || 0) + 1 }
    const th = {}, ah = {}, hh = {}; for (let i = 0; i < n; i++) { th[A[i] + H[i]] = (th[A[i] + H[i]] || 0) + 1; ah[A[i]] = (ah[A[i]] || 0) + 1; hh[H[i]] = (hh[H[i]] || 0) + 1 }
    return { n, seed, median: seed + best, away: { win: aw / n, avg: mean(A), med: quant(A, .5), hist: ah }, home: { win: hw / n, avg: mean(H), med: quant(H, .5), hist: hh }, tie: tie / n,
      fav_cover: cov / n, push: push / n, over: over / n, under: under / n, medMargin: medM, medTotal: medT, hist, thist: th, props };
  }
  const api = { rng, play, oddsFrom, calibrate, summarize, short, mmss };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SJSim = api;

  if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
    const fs = require('fs'); const [inp, outp] = process.argv.slice(2); const IN = JSON.parse(fs.readFileSync(inp, 'utf8'));
    const out = { week: IN.week, season: IN.season, n: IN.n, made: new Date().toISOString(), games: [] };
    IN.games.forEach((G, gi) => {
      const seed = (gi + 1) * 1000003 + IN.week * 101;
      calibrate(G, seed); const t0 = Date.now(); const sm = summarize(G, IN.n, seed);
      out.games.push({ id: G.id, time: G.time, day: G.day, main: G.main, total: G.total, spread: G.spread, fav: G.fav, fav_by: G.fav_by, inp: { away: G.away, home: G.home }, sum: sm });
      console.log(G.id, 'k', G.away.k.toFixed(2), G.home.k.toFixed(2), 'avg', sm.away.avg.toFixed(1), sm.home.avg.toFixed(1), 'imp', G.away.imp, G.home.imp, 'win', (100 * sm.away.win).toFixed(1), (100 * sm.home.win).toFixed(1), 'fav cover', (100 * sm.fav_cover).toFixed(1), 'over', (100 * sm.over).toFixed(1), (Date.now() - t0) + 'ms');
    });
    fs.writeFileSync(outp, JSON.stringify(out));
  }
})(typeof window !== 'undefined' ? window : globalThis);
