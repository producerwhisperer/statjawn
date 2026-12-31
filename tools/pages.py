#!/usr/bin/env python3
"""Builds the pages search engines can read (teams, players, predictions, playoff race) from the public data files in this repo.
Run from anywhere: python3 tools/pages.py [--repo .]   Standard library only. web_sync.py runs it after every data update.
Reads only what is already public here. Never edit the generated /nfl and /nba folders by hand."""
import argparse, collections, datetime, hashlib, html, json, os, re, unicodedata
ap = argparse.ArgumentParser(); ap.add_argument("--repo", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); A = ap.parse_args(); R = A.repo
def J(f):
    p = os.path.join(R, f); return json.load(open(p, encoding="utf-8")) if os.path.exists(p) else None
E = lambda s: html.escape(str(s), quote=True)
def slug(s):
    s = unicodedata.normalize("NFD", s); s = "".join(c for c in s if not unicodedata.combining(c)).lower().replace("'", "").replace("’", "").replace(".", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")
def nn(x):
    return re.sub(r"\s+", " ", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", slug(x).replace("-", " "))).strip()
def o(n): return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
def f1(v): return f"{v:.1f}"
def f0(v): return f"{v:,.0f}"
def sg(v): return "even" if v == 0 else ("+" if v > 0 else "−") + f"{abs(v):g}"
def pct(v): return "99%+" if v > .99 and v < 1 else "<1%" if 0 < v < .01 else f"{100*v:.0f}%"
def nice(d): x = datetime.date.fromisoformat(d[:10]); return f"{x:%b} {x.day}, {x.year}"
def nday(d): x = datetime.date.fromisoformat(d[:10]); return f"{x:%a}, {x:%b} {x.day}"
def t12(t): h, m = map(int, t.split(":")[:2]); return f"{(h+11)%12+1}:{m:02d} {'PM' if h >= 12 else 'AM'} ET"
def plural(n, w): return f"{n:,} {w}" + ("" if n == 1 else "s")
def ranker(vals, high=True):
    """{key: rank}; ties share the better rank"""
    S = sorted(vals.values(), reverse=high); return {k: S.index(v)+1 for k, v in vals.items()}
SITE = "https://statjawn.com"; PAGES = {}
LOGO = re.search(r'<a class="logo rlogo".*?</a>', open(os.path.join(R, "index.html"), encoding="utf-8").read(), re.S).group(0).replace('class="logo rlogo" href="#home"', 'class="logo" href="/"')
CSSV = hashlib.md5(open(os.path.join(R, "pages.css"), "rb").read()).hexdigest()[:8]
NAV = [("/pick-of-the-day/", "Pick of the day"), ("/nfl/predictions/", "NFL predictions"), ("/nfl/playoff-race/", "Playoff race"), ("/nfl/teams/", "NFL teams"), ("/nfl/players/", "NFL players"), ("/nba/predictions/", "NBA predictions"), ("/nba/teams/", "NBA teams"), ("/nba/players/", "NBA players")]
def page(path, title, desc, h1, sub, hero, body, crumbs, app="/", appt="Open in the full app", ld=None, asof=""):
    """one page. crumbs: [(name, path)] without Home"""
    assert path.startswith("/") and path.endswith("/"); url = SITE + path; cs = [("Stat Jawn", "/")] + crumbs
    g = [{"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i+1, "name": n, "item": SITE + p} for i, (n, p) in enumerate(cs)]},
         {"@type": "WebPage", "@id": url, "url": url, "name": title, "description": desc, "isPartOf": {"@id": SITE + "/#site"}, "inLanguage": "en-US"}] + (ld or [])
    nav = "".join(f'<a href="{p}"{" aria-current=page" if path.startswith(p) else ""}>{n}</a>' for p, n in NAV if p in LIVE)
    PAGES[path] = f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(title)}</title><meta name="description" content="{E(desc)}"><link rel="canonical" href="{url}"><meta name="robots" content="index,follow,max-image-preview:large"><meta name="theme-color" content="#202324" media="(prefers-color-scheme: dark)"><meta name="theme-color" content="#f5f8f8" media="(prefers-color-scheme: light)"><meta property="og:type" content="website"><meta property="og:site_name" content="Stat Jawn"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{SITE}/og.png?v=2"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.ico?v=2" sizes="48x48"><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=2"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><script>(()=>{{let t="";try{{t=localStorage.getItem("sbx_theme")||""}}catch(e){{}}document.documentElement.dataset.theme=t==="light"||t==="dark"?t:matchMedia("(prefers-color-scheme:light)").matches?"light":"dark"}})()</script><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource-variable/commissioner@5/index.min.css"><link rel="stylesheet" href="/pages.css?v={CSSV}"><script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@graph": g}, separators=(",", ":"), ensure_ascii=False).replace("</", "<\\/")}</script></head><body><a class="skip" href="#main">Skip to the page</a><header class="top"><div>{LOGO}<nav aria-label="Main">{nav}</nav><button type="button" id="th" aria-label="Switch light or dark mode"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor"/></svg></button></div></header><main id="main"><p class="crumb">{" › ".join(f'<a href="{p}">{E(n)}</a>' for n, p in cs[:-1])} › {E(cs[-1][0])}</p><section class="hero"><div><h1>{E(h1)}</h1><p>{sub}</p></div>{hero}</section>{body}<p class="go"><a class="btn" href="{app}">{appt}</a></p>{f'<p class="note">{asof}</p>' if asof else ""}</main><footer><div><p><b>Stat Jawn</b> Free stats on everything. The numbers don’t care who you root for.</p><p class="fl">{"".join(f'<a href="{p}">{n}</a>' for p, n in NAV + MORE if p in LIVE)}<a href="/">Stat Jawn home</a></p><p>NFL data from nflverse. NBA box scores from ESPN via sportsdataverse. Not affiliated with any league, team, FanDuel or DraftKings. Stat Jawn is a research tool, not a sportsbook, and nothing here is a guarantee. 21+ (18+ where permitted). If you or someone you know has a gambling problem, call 1-800-GAMBLER. <a href="/#terms">Terms</a> <a href="/#privacy">Privacy</a></p></div></footer><script>document.getElementById("th").onclick=()=>{{const r=document.documentElement,t=r.dataset.theme==="dark"?"light":"dark";r.dataset.theme=t;try{{localStorage.setItem("sbx_theme",t)}}catch(e){{}}}}</script></body></html>'''
def big(*items): return '<dl class="big">' + "".join(f"<div><dd>{v}</dd><dt>{k}</dt></div>" for v, k in items if v is not None) + "</dl>"
def sec(h, inner, note=""): return f'<section class="sec"><h2>{h}</h2>{f"<p class=lead>{note}</p>" if note else ""}{inner}</section>'
def table(cols, rows, cls=""):
    """cols: [(name, 'l'|'')]; cells may be html"""
    return f'<div class="tb {cls}"><table><thead><tr>' + "".join(f'<th scope="col"{" class=l" if a else ""}>{c}</th>' for c, a in cols) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f'<td{" class=l" if cols[i][1] else ""}>{v}</td>' for i, v in enumerate(r)) + "</tr>" for r in rows) + "</tbody></table></div>"
def bars(L, unit, avg=None):
    """L: [(label, value, hover)]"""
    m = max([v for _, v, _ in L] + [1]); a = f'<i class="av" style="bottom:calc((100% - 22px)*{avg/m:.4f})"></i>' if avg else ""
    return f'<div class="bars" role="img" aria-label="{E("; ".join(f"{h}: {v:.1f} {unit}" for _, v, h in L))}"><div class="pl">{a}' + "".join(f'<div title="{E(h)}: {v:.1f} {unit}"><b>{v:.0f}</b><i style="height:{max(0, 100*v/m):.1f}%"></i></div>' for _, v, h in L) + '</div><div class="xl">' + "".join(f"<span>{E(l)}</span>" for l, _, _ in L) + "</div></div>"
_CN = ["", "Low", "Medium", "High"]
def chip(l, sm=False): return f'<span class="jc jc{l}"><span class="jc-b" aria-hidden="true"><i></i><i></i><i></i></span>' + (f'<span class="sr">{_CN[l]} confidence</span>' if sm else f"{_CN[l]} confidence") + "</span>"
def lv_win(w): return 3 if w >= .7 else 2 if w >= .6 else 1
def lv_td(p): return 3 if p >= .5 else 2 if p >= .4 else 1
def meter(v, good=True): return f'<span class="mt"><i style="width:{100*max(0, min(1, v)):.0f}%"></i></span>'
MORE = [("/nfl/anytime-touchdowns/", "Anytime touchdown chances"), ("/nfl/fantasy-points-allowed/", "NFL fantasy points allowed"), ("/nba/defense-vs-position/", "NBA defense vs position"), ("/nfl/", "NFL"), ("/nba/", "NBA")]
LIVE = {p for p, _ in NAV + MORE}
_w = J("week.json"); _n = J("nba.json") or {}; _b = _w.get("bets") or {}; _on = lambda p: os.path.exists(os.path.join(R, p.strip("/"), "index.html"))
for _p, _ok in (("/pick-of-the-day/", bool(_n.get("potd"))), ("/nfl/predictions/", any(not g.get("played") for g in _w["games"])), ("/nfl/anytime-touchdowns/", bool(_b.get("td"))), ("/nfl/playoff-race/", _w["week"] <= 18 and bool(_w.get("stakes"))), ("/nba/predictions/", bool((_n.get("slate") or {}).get("games")))):
    if not _ok and not _on(_p): LIVE.discard(_p)      # nothing to show and no page yet: don't link to it

# =============================================================== NFL
meta = J("meta.json"); wk = J("week.json"); S = meta["current"]["season"]; THR = meta["seasons"][str(S)]["through"]; D = J(f"s{S}.json"); GM = J("games.json"); sims = J("gamesims.json") or {}; JN = (J("jerseys.json") or {}).get("nfl", {})
NT = {"ARI": "Arizona Cardinals", "ATL": "Atlanta Falcons", "BAL": "Baltimore Ravens", "BUF": "Buffalo Bills", "CAR": "Carolina Panthers", "CHI": "Chicago Bears", "CIN": "Cincinnati Bengals", "CLE": "Cleveland Browns", "DAL": "Dallas Cowboys", "DEN": "Denver Broncos", "DET": "Detroit Lions", "GB": "Green Bay Packers", "HOU": "Houston Texans", "IND": "Indianapolis Colts", "JAX": "Jacksonville Jaguars", "KC": "Kansas City Chiefs", "LA": "Los Angeles Rams", "LAC": "Los Angeles Chargers", "LV": "Las Vegas Raiders", "MIA": "Miami Dolphins", "MIN": "Minnesota Vikings", "NE": "New England Patriots", "NO": "New Orleans Saints", "NYG": "New York Giants", "NYJ": "New York Jets", "PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "SEA": "Seattle Seahawks", "SF": "San Francisco 49ers", "TB": "Tampa Bay Buccaneers", "TEN": "Tennessee Titans", "WAS": "Washington Commanders"}
TN = {"JAC": "JAX", "LAR": "LA"}; T = lambda t: TN.get(t, t); sh = lambda t: NT[t].rsplit(" ", 1)[1]
turl = lambda t: f"/nfl/teams/{slug(NT[t])}/"; tl = lambda t, full=False: f'<a href="{turl(t)}">{E(NT[t] if full else sh(t))}</a>'
W = wk["week"]; ROUND = {19: "Wild Card round", 20: "Divisional round", 21: "Conference championships", 22: "Super Bowl"}; WN = ROUND.get(W, f"Week {W}")
I = {c: 5+i for i, c in enumerate(D["p_cols"])}; tc = D["t_cols"]; K = len(tc); OI = {c: 6+i for i, c in enumerate(tc)}; DI = {c: 6+K+i for i, c in enumerate(tc)}; FI = {c: 6+2*K+i for i, c in enumerate(D["fpa_cols"])}
TR = collections.defaultdict(list)
for r in D["t_rows"]: TR[T(r[0])].append(r)
for v in TR.values(): v.sort(key=lambda r: r[1])
gi = {c: i for i, c in enumerate(GM["cols"])}; GR = [r for r in GM["rows"] if r[gi["season"]] == S]; GL = {(T(r[gi["away"]]), T(r[gi["home"]]), r[gi["week"]]): r for r in GR}
def recd(w, l, t): return f"{w}‑{l}" + (f"‑{t}" if t else "")
TS = {}
for t, rs in TR.items():
    n = len(rs); w = sum(r[4] > r[5] for r in rs); l = sum(r[4] < r[5] for r in rs); c = lambda ix, a, b: sum(r[ix[a]] for r in rs)/max(1, sum(r[ix[b]] for r in rs))
    a = [0, 0, 0]; ou = [0, 0, 0]
    for r in rs:
        x = GL.get((t, T(r[2]), r[1]) if not r[3] else (T(r[2]), t, r[1]))
        if not x or x[gi["spread"]] is None or x[gi["total"]] is None: continue
        m = r[4]-r[5]-(x[gi["spread"]] if r[3] else -x[gi["spread"]]); a[0 if m > 0 else 1 if m < 0 else 2] += 1; q = r[4]+r[5]-x[gi["total"]]; ou[0 if q > 0 else 1 if q < 0 else 2] += 1
    TS[t] = dict(n=n, w=w, l=l, t=n-w-l, pf=sum(r[4] for r in rs)/n, pa=sum(r[5] for r in rs)/n, oe=c(OI, "epa", "plays"), de=c(DI, "epa", "plays"), py=sum(r[OI["pyd"]] for r in rs)/n, ry=sum(r[OI["ryd"]] for r in rs)/n, pya=sum(r[DI["pyd"]] for r in rs)/n, rya=sum(r[DI["ryd"]] for r in rs)/n, ats=a, ou=ou,
                 **{f"{s}_{p}": sum(r[FI[f"{s}_{p}"]] for r in rs)/n for p in ("QB", "RB", "WR", "TE") for s in ("fd", "dk")})
RK = {k: ranker({t: v[k] for t, v in TS.items()}, k not in ("pa", "de", "pya", "rya")) for k in ("pf", "pa", "oe", "de", "py", "ry", "pya", "rya")}
FA = {k: ranker({t: v[k] for t, v in TS.items()}, True) for k in (f"{s}_{p}" for p in ("QB", "RB", "WR", "TE") for s in ("fd", "dk"))}      # 1st = gives up the most
LG = {k: sum(v[k] for v in TS.values())/len(TS) for k in FA}
PR = collections.defaultdict(list)
for r in D["p_rows"]: PR[r[0]].append(r)
PL = {}
for pid, rs in PR.items():
    nm, pos, tm = D["players"][pid][:3]
    if pos not in ("QB", "RB", "WR", "TE") or T(tm) not in NT: continue
    rs.sort(key=lambda r: r[1]); n = len(rs); s = {c: sum((r[i] or 0) for r in rs) for c, i in I.items()}; sn = [r[I["snap"]] for r in rs if r[I["snap"]] is not None]
    PL[pid] = dict(id=pid, name=nm, pos=pos, team=T(tm), rows=rs, n=n, s=s, fd=s["fd"]/n, dk=s["dk"]/n, snap=sum(sn)/len(sn) if sn else None)
POSN = {"QB": "quarterback", "RB": "running back", "WR": "wide receiver", "TE": "tight end"}; mn = max(3, THR//3)
PRK = {p: {s: ranker({i: v[s] for i, v in PL.items() if v["pos"] == p and v["n"] >= mn}) for s in ("fd", "dk")} for p in POSN}
have = lambda sp, s: os.path.exists(os.path.join(R, sp, "players", s, "index.html"))
def pick(L, sp, ok):
    """players who get a page; a page that exists is kept up to date and never dropped"""
    use = {}; out = []
    for v in sorted(L, key=lambda v: -v["fd"]):
        s = slug(v["name"])
        if s in use: s = f"{s}-{slug(str(v['pos']))}-{slug(v['team'])}"
        if not (ok(v) or have(sp, s)): continue
        use[s] = 1; v["url"] = f"/{sp}/players/{s}/"; out.append(v)
    return out
NP = pick(PL.values(), "nfl", lambda v: v["n"] >= 4 and v["fd"] >= 3 or v["fd"] >= 8 and v["n"] >= 2)
pl = lambda v: f'<a href="{v["url"]}">{E(v["name"])}</a>' if v.get("url") else E(v["name"])
out_n = {nn(x) for x in wk.get("out_names") or []}; ir_n = {nn(x) for x in wk.get("ir_names") or []}; q_n = {nn(x) for x in wk.get("q_names") or []}
NX = {}
for g in wk["games"]:
    if not g.get("played"): NX[g["away"]] = (g, g["home"], 0); NX[g["home"]] = (g, g["away"], 1)
SM = {g["id"]: g for g in sims.get("games", [])} if sims.get("week") == W else {}
STK = ((wk.get("stakes") or {}).get("teams") or {}) if W <= 18 else {}
TDP = {x["id"]: x for x in (wk.get("bets") or {}).get("td", [])}; BG = {g["id"]: g for g in (wk.get("bets") or {}).get("games", [])}
asof_n = f"NFL stats through Week {THR} of the {S} season. This page updates by itself after each week’s games."
def when(g): return f'{nday(g["date"])}, {t12(g["time"])}'
def favt(g): return "Even" if not g["spread"] else f'{sh(g["home"] if g["spread"] > 0 else g["away"])} by {abs(g["spread"]):g}'
def pred(g):
    s = SM.get(g["id"]); return s and s["sum"]
def gcard(g):
    s = pred(g); a, h = g["away"], g["home"]; b = BG.get(g["id"]) or {}
    rows = "".join(f'<tr><th scope="row">{tl(t, True)}</th><td>{f1(s[k]["avg"]) if s else "–"}</td><td>{pct(s[k]["win"]) if s else "–"}</td></tr>' for t, k in ((a, "away"), (h, "home")))
    return f'<article class="gm" id="{slug(sh(a))}-{slug(sh(h))}"><h3>{E(sh(a))} at {E(sh(h))}</h3><p>{when(g)}</p><table><thead><tr><th scope="col" class="l">Team</th><th scope="col">Average score</th><th scope="col">Win chance</th></tr></thead><tbody>{rows}</tbody></table><p class="ln">Betting line: <b>{favt(g)}</b>, total <b>{g["total"]:g}</b>{f". Our line: <b>{sh(h if b["m_spread"] > 0 else a)} by {abs(b["m_spread"]):.1f}</b>" if b.get("m_spread") else ""}</p>{f"<p class=ln>Quarterbacks: {E(g["away_qb"])} and {E(g["home_qb"])}</p>" if g.get("away_qb") and g.get("home_qb") else ""}</article>'
def nfl_team(t):
    v = TS[t]; rs = TR[t]; nx = NX.get(t); k = STK.get(t); body = ""
    P = sorted([p for p in PL.values() if p["team"] == t and p["n"] >= 2], key=lambda p: -p["fd"])[:12]
    if nx:
        g, op, hm = nx; s = pred(g); me = "home" if hm else "away"
        body += sec(f"Next game: {'vs' if hm else 'at'} {E(NT[op])}", gcard(g).replace("<h3>", "<h3 hidden>") + f'<p class="lead">{E(sh(op))} rank {o(RK["de"][op])} on defense and {o(RK["oe"][op])} on offense, by expected points added per play.</p>')
    if k:
        txt = ("They are in the playoffs." if k["in"] == 1 else "They are out of the playoff race." if k["in"] == 0 else f'They make the playoffs in {pct(k["in"])} of our run-throughs of the season: {pct(k["in_w"])} with a win in {WN}, {pct(k["in_l"])} with a loss.')
        body += sec("Playoff chances", f'<p class="lead">{txt} <a href="/nfl/playoff-race/">See the whole playoff race</a>.</p>')
    body += sec("How they rank", table([("Stat", 1), ("Per game", 0), ("NFL rank", 0)], [[n, x, o(RK[c][t])] for n, x, c in (("Points scored", f1(v["pf"]), "pf"), ("Points allowed", f1(v["pa"]), "pa"), ("Passing yards", f1(v["py"]), "py"), ("Rushing yards", f1(v["ry"]), "ry"), ("Passing yards allowed", f1(v["pya"]), "pya"), ("Rushing yards allowed", f1(v["rya"]), "rya"))]), "1st is best. For yards and points allowed, 1st means the fewest.")
    body += sec("Top players", table([("Player", 1), ("Position", 1), ("Games", 0), ("FanDuel points a game", 0), ("DraftKings points a game", 0)], [[pl(p), p["pos"], p["n"], f1(p["fd"]), f1(p["dk"])] for p in P]))
    body += sec(f"Fantasy points the {E(sh(t))} defense allows", table([("Position", 1), ("FanDuel", 0), ("DraftKings", 0), ("League average (FanDuel)", 0), ("Rank", 0)], [[POSN[p].capitalize() + "s", f1(v[f"fd_{p}"]), f1(v[f"dk_{p}"]), f1(LG[f"fd_{p}"]), o(FA[f"fd_{p}"][t])] for p in POSN]), "Per game. 1st gives up the most, so it’s the best matchup for fantasy players.")
    def rr(r):
        x = GL.get((t, T(r[2]), r[1]) if not r[3] else (T(r[2]), t, r[1])); sp = None if not x or x[gi["spread"]] is None else (-x[gi["spread"]] if r[3] else x[gi["spread"]]); m = r[4]-r[5]
        return [r[1], ("vs " if r[3] else "at ") + tl(T(r[2])), f'<b class="{"w" if m > 0 else "x" if m < 0 else ""}">{"Won" if m > 0 else "Lost" if m < 0 else "Tied"}</b> {r[4]}‑{r[5]}', sg(sp) if sp is not None else "–", "–" if sp is None else "Covered" if m+sp > 0 else "Push" if m+sp == 0 else "Didn’t cover"]
    body += sec(f"{S} results", table([("Week", 0), ("Opponent", 1), ("Result", 1), ("Spread", 0), ("Against the spread", 1)], [rr(r) for r in rs]))
    rc = recd(v["w"], v["l"], v["t"]); at = recd(*v["ats"]); nxt = f' Next: {"vs" if nx[2] else "at"} {NT[nx[1]]}, {nday(nx[0]["date"])}.' if nx else ""
    page(turl(t), f"{NT[t]} stats {S}: record, ranks, odds and next game", f"{NT[t]} are {rc.replace('‑', '-')} ({at.replace('‑', '-')} against the spread). {f1(v['pf'])} points a game, {o(RK['pf'][t])} in the NFL. Top players, results and defense vs position.{nxt}", NT[t], f"{rc} this season, {at} against the spread, {recd(*v['ou'])} on overs.", big((f1(v["pf"]), f"points a game, {o(RK['pf'][t])}"), (f1(v["pa"]), f"allowed, {o(RK['pa'][t])}")), body, [("NFL", "/nfl/"), ("Teams", "/nfl/teams/"), (NT[t], turl(t))], f"/#team-{t}", ld=[{"@type": "SportsTeam", "name": NT[t], "sport": "American football", "url": SITE+turl(t), "memberOf": {"@type": "SportsOrganization", "name": "National Football League"}}], asof=asof_n)
def nfl_player(p):
    s, n, t, pos = p["s"], p["n"], p["team"], p["pos"]; rk = PRK[pos]["fd"].get(p["id"]); num = (JN.get(p["id"]) or [None])[0]; k = nn(p["name"]); nx = NX.get(t); g1 = lambda c: f1(s[c]/n)
    st = f"Ruled out for {WN}." if k in out_n else "Not on the active roster right now." if k in ir_n else f"Questionable for {WN}." if k in q_n else ""
    if pos == "QB": cells = [("Completions", f'{f0(s["cmp"])} of {f0(s["att"])}', f'{100*s["cmp"]/max(1, s["att"]):.1f}%'), ("Passing yards", f0(s["pyd"]), g1("pyd")), ("Passing touchdowns", f0(s["ptd"]), g1("ptd")), ("Interceptions", f0(s["int"]), g1("int")), ("Rushing yards", f0(s["ryd"]), g1("ryd")), ("Rushing touchdowns", f0(s["rtd"]), g1("rtd"))]; lc = [("Cmp", "cmp"), ("Att", "att"), ("Pass yds", "pyd"), ("Pass TD", "ptd"), ("Int", "int"), ("Rush yds", "ryd"), ("Rush TD", "rtd")]
    else:
        ru = [("Carries", f0(s["car"]), g1("car")), ("Rushing yards", f0(s["ryd"]), g1("ryd")), ("Rushing touchdowns", f0(s["rtd"]), g1("rtd"))]; re_ = [("Targets", f0(s["tgt"]), g1("tgt")), ("Catches", f0(s["rec"]), g1("rec")), ("Receiving yards", f0(s["recyd"]), g1("recyd")), ("Receiving touchdowns", f0(s["rectd"]), g1("rectd"))]
        cells = ru+re_ if pos == "RB" else re_ + (ru if s["car"] >= n else []); lc = ([("Car", "car"), ("Rush yds", "ryd"), ("Rush TD", "rtd")] if pos == "RB" else []) + [("Tgt", "tgt"), ("Rec", "rec"), ("Rec yds", "recyd"), ("Rec TD", "rectd")]
        if s["ttgt"]: cells.append(("Share of team targets", f'{100*s["tgt"]/s["ttgt"]:.1f}%', ""))
        if s["rz20t"]+s["rz20c"]: cells.append(("Red zone chances", f0(s["rz20t"]+s["rz20c"]), g1("rz20t") if not s["rz20c"] else f1((s["rz20t"]+s["rz20c"])/n)))
    if p["snap"]: cells.append(("Snaps played", f'{p["snap"]:.0f}%', ""))
    l5 = p["rows"][-5:]; a5 = sum(r[I["fd"]] or 0 for r in l5)/len(l5); sl = f'{p["name"]} fantasy points by week'
    body = sec("FanDuel points, game by game", bars([(str(r[1]), max(0, r[I["fd"]] or 0), f"Week {r[1]} {'vs' if r[4] else 'at'} {sh(T(r[3])) if T(r[3]) in NT else r[3]}") for r in p["rows"]], "FanDuel points", p["fd"]) , f"By week. The dashed line is his season average, {f1(p['fd'])}." + (f" Last {len(l5)} games: {f1(a5)}." if n > 5 else ""))
    body += sec(f"{S} season stats", table([("Stat", 1), ("Total", 0), ("Per game", 0)], cells))
    if nx and not (k in ir_n):
        g, op, hm = nx; fr = FA[f"fd_{pos}"][op]; imp = g["home_imp"] if hm else g["away_imp"]; td = TDP.get(p["id"])
        body += sec(f"Next game: {'vs' if hm else 'at'} {tl(op, True)}", f'<p class="lead">{when(g)}. {st+" " if st else ""}The {E(sh(op))} give up {f1(TS[op][f"fd_{pos}"])} FanDuel points a game to {POSN[pos]}s, {o(fr)} most in the NFL (average is {f1(LG[f"fd_{pos}"])}). The betting line has the {E(sh(t))} scoring about {f1(imp)}.{f" We give him a {pct(td["p_td"])} chance to score a touchdown." if td and k not in out_n else ""} <a href="/nfl/predictions/#{slug(sh(g["away"]))}-{slug(sh(g["home"]))}">See the game prediction</a>.</p>')
    elif st: body += sec("Status", f'<p class="lead">{st}</p>')
    body += sec("Game log", table([("Week", 0), ("Opponent", 1)] + [(a, 0) for a, _ in lc] + [("Snaps", 0), ("FanDuel", 0), ("DraftKings", 0)], [[r[1], ("vs " if r[4] else "at ") + (tl(T(r[3])) if T(r[3]) in NT else E(r[3]))] + [f0(r[I[c]] or 0) for _, c in lc] + ["–" if r[I["snap"]] is None else f'{r[I["snap"]]:.0f}%', f1(r[I["fd"]] or 0), f1(r[I["dk"]] or 0)] for r in reversed(p["rows"])]))
    mates = [q for q in NP if q["team"] == t and q is not p][:8]
    if mates: body += sec(f"More {E(sh(t))}", '<p class="ch">' + "".join(f'<a href="{q["url"]}">{E(q["name"])}</a>' for q in mates) + f'<a href="{turl(t)}">All {E(sh(t))} stats</a></p>')
    line = f'{f0(s["pyd"])} passing yards, {f0(s["ptd"])} passing touchdowns' if pos == "QB" else f'{f0(s["ryd"])} rushing yards, {f0(s["rtd"]+s["rectd"])} touchdowns' if pos == "RB" else f'{f0(s["rec"])} catches, {f0(s["recyd"])} yards, {f0(s["rectd"]+s["rtd"])} touchdowns'
    page(p["url"], f'{p["name"]} stats {S}: game log and fantasy points', f'{p["name"]}, {NT[t]} {POSN[pos]}: {line} in {plural(n, "game")}. {f1(p["fd"])} FanDuel and {f1(p["dk"])} DraftKings points a game. Full game log and next matchup.', p["name"], f'{f"#{num}, " if num else ""}{POSN[pos]}, {tl(t, True)}. {line[0].upper()+line[1:]} in {plural(n, "game")}.', big((f1(p["fd"]), "FanDuel points a game"), (o(rk) if rk else None, f"among {POSN[pos]}s"), (f1(p["dk"]), "DraftKings points a game")), body, [("NFL", "/nfl/"), ("Players", "/nfl/players/"), (p["name"], p["url"])], f'/#p-{p["id"]}', ld=[{"@type": "Person", "name": p["name"], "jobTitle": f"NFL {POSN[pos]}", "url": SITE+p["url"], "memberOf": {"@type": "SportsTeam", "name": NT[t], "url": SITE+turl(t)}}], asof=asof_n)
for t in NT:
    if t in TS: nfl_team(t)
for p in NP: nfl_player(p)
ord_t = sorted(TS, key=lambda t: (-(TS[t]["w"]+TS[t]["t"]/2)/TS[t]["n"], -(TS[t]["pf"]-TS[t]["pa"])))
page("/nfl/teams/", f"NFL teams {S}: records, points and offense and defense ranks", f"All 32 NFL teams in one table: record, points scored and allowed, record against the spread and efficiency ranks through Week {THR}.", "NFL teams", f"Every team, through Week {THR}.", "", sec("All 32 teams", table([("Team", 1), ("Record", 0), ("Points", 0), ("Allowed", 0), ("Offense rank", 0), ("Defense rank", 0), ("Against the spread", 0)], [[tl(t, True), recd(TS[t]["w"], TS[t]["l"], TS[t]["t"]), f1(TS[t]["pf"]), f1(TS[t]["pa"]), o(RK["oe"][t]), o(RK["de"][t]), recd(*TS[t]["ats"])] for t in ord_t]), "Offense and defense ranks use expected points added per play, which counts how much each play helped, not just yards."), [("NFL", "/nfl/"), ("Teams", "/nfl/teams/")], "/#teams", asof=asof_n)
def plist(pos): return sec(POSN[pos].capitalize() + "s", table([("Rank", 0), ("Player", 1), ("Team", 1), ("Games", 0), ("FanDuel", 0), ("DraftKings", 0)], [[i+1, pl(p), tl(p["team"]), p["n"], f1(p["fd"]), f1(p["dk"])] for i, p in enumerate([p for p in NP if p["pos"] == pos and p["n"] >= mn])]))
page("/nfl/players/", f"NFL player stats {S}: fantasy points per game by position", f"FanDuel and DraftKings points a game for every regular quarterback, running back, wide receiver and tight end in {S}. Open a player for his game log.", "NFL players", f"Fantasy points a game, {S} season, at least {mn} games.", "", "".join(plist(x) for x in POSN), [("NFL", "/nfl/"), ("Players", "/nfl/players/")], "/#all-stats", asof=asof_n)
page("/nfl/fantasy-points-allowed/", f"NFL fantasy points allowed by position {S}", f"Which NFL defenses give up the most FanDuel and DraftKings points to quarterbacks, running backs, wide receivers and tight ends, through Week {THR}.", "Fantasy points allowed", "The best and worst matchups for every position.", "", "".join(sec(f"Against {POSN[p]}s", table([("Rank", 0), ("Defense", 1), ("FanDuel", 0), ("DraftKings", 0), ("Compared with average", 0)], [[FA[f"fd_{p}"][t], tl(t, True), f1(TS[t][f"fd_{p}"]), f1(TS[t][f"dk_{p}"]), sg(round(TS[t][f"fd_{p}"]-LG[f"fd_{p}"], 1))] for t in sorted(TS, key=lambda t: -TS[t][f"fd_{p}"])]), "Points a game to the whole position. 1st gives up the most, so it’s the best matchup.") for p in POSN), [("NFL", "/nfl/"), ("Fantasy points allowed", "/nfl/fantasy-points-allowed/")], "/#dvp", asof=asof_n)
up = sorted([g for g in wk["games"] if not g.get("played")], key=lambda g: (g["date"], g["time"])); bets = [p for p in (wk.get("bets") or {}).get("picks", []) if p["tier"] == "bet"]
ix = J("calls/index.json") or {"weeks": []}; gw = [x["bets_summary"]["bet"] for x in ix["weeks"] if x.get("graded") and x.get("bets_summary")]; RW, RL, RP = (sum(b[k] for b in gw) for k in ("w", "l", "p"))
bl = lambda p: f'<li><b>{E(p["pick"]).replace("-", "−")}</b> <span>{E(sh(T(p["game"].split("@")[0])))} at {E(sh(T(p["game"].split("@")[1])))}</span>{" " + chip(p["conf"]["l"]) if p.get("conf") else ""}<p>{E(p["why"])}</p></li>'
if up:
    page("/nfl/predictions/", f"NFL {WN} predictions: scores, win chances and odds", f"NFL {WN} predictions for all {len(up)} games: average score and win chance from {sims.get('n', 20000):,} simulations each, next to the betting line, plus our top bets and record.", f"NFL {WN} predictions", f"{plural(len(up), 'game')}, each played {sims.get('n', 20000):,} times by our simulator." if SM else f"{plural(len(up), 'game')} with the betting line and ours.", "",
         sec("Every game", '<div class="gms">' + "".join(gcard(g) for g in up) + "</div>", "Our simulator is set to the betting line’s score, then plays out who gets the ball. “Our line” is separate: it comes only from how teams have played this season.") + (sec("Our top bets", f'<ul class="bt">{"".join(bl(p) for p in bets)}</ul>', "Where our line and the betting line are 2.5 to 6 points apart. Research, not advice.") if bets else "") + (sec("Our record", f'<p class="lead">Our top bets have gone {recd(RW, RL, RP)} over {plural(len(gw), "graded week")}. That is too few to prove anything. <a href="/#record">See every pick next to what happened</a>.</p>') if gw else ""), [("NFL", "/nfl/"), (f"{WN} predictions", "/nfl/predictions/")], "/#gamesims", "Watch a simulated game", asof=f"Lines and starting quarterbacks: {E(re.sub(r' · lines/news.*', '', (wk.get('bets') or {}).get('built', '')))}." if (wk.get("bets") or {}).get("built") else asof_n)
tds = [x for x in (wk.get("bets") or {}).get("td", []) if nn(x["name"]) not in out_n | ir_n][:25]
if tds:
    pu = {p["id"]: p for p in NP}; amt = lambda v: f"{v:+d}".replace("-", "−")
    page("/nfl/anytime-touchdowns/", f"Anytime touchdown scorers, NFL {WN}: chances and fair odds", f"The 25 NFL players most likely to score a touchdown in {WN}, with each player’s chance and the odds that would be fair.", "Anytime touchdown chances", f"The players most likely to score in {WN}.", "", sec("Top 25", table([("Player", 1), ("Position", 1), ("Game", 1), ("Chance to score", 0), ("Fair odds", 0), ("Touchdowns this season", 0)], [[pl(pu.get(x["id"], x)), x["pos"], E(" at ".join(sh(T(t)) for t in x["game"].split("@"))), chip(lv_td(x["p_td"]), True) + " " + pct(x["p_td"]), amt(x["fair"]), x["season_td"]] for x in tds]), "Fair odds are the break-even price for that chance. If a sportsbook pays more than that, the bet is priced in your favor by our numbers.") + sec("How we get the chances", '<p class="lead">Our model uses each player’s carries, targets, goal-line work and snaps from this season and last, which teammates are out, and how many points his team is expected to score. From 2023 to 2026, its top five players each week scored 69% of the time. These are for research, not betting advice.</p>'), [("NFL", "/nfl/"), ("Anytime touchdowns", "/nfl/anytime-touchdowns/")], "/#week-bets", asof=asof_n)
if STK:
    AFC = "BUF MIA NE NYJ BAL CIN CLE PIT HOU IND JAX TEN DEN KC LV LAC".split()
    def conf(c):
        L = sorted([(t, v) for t, v in STK.items() if (t in AFC) == c], key=lambda x: (-x[1]["in"], -x[1]["one"], -x[1]["div"], -x[1]["rec"][0]))
        return table([("Team", 1), ("Record", 0), ("Make the playoffs", 0), ("Win the division", 0), ("Top seed", 0), (f"With a {WN} win", 0), ("With a loss", 0)], [[tl(t, True), recd(TS[t]["w"], TS[t]["l"], TS[t]["t"]), meter(v["in"]) + " " + ("In" if v["in"] == 1 else "Out" if v["in"] == 0 else pct(v["in"])), pct(v["div"]), pct(v["one"]), pct(v["in_w"]) if 0 < v["in"] < 1 else "–", pct(v["in_l"]) if 0 < v["in"] < 1 else "–"] for t, v in L])
    n_in = sum(v["in"] == 1 for v in STK.values()); page("/nfl/playoff-race/", f"NFL playoff picture, {WN}: every team’s chances", f"NFL playoff picture for {WN}: each team’s chance to make the playoffs, win its division and get the top seed, and what a win or loss this week would do.", "NFL playoff race", f"{n_in} teams are in, {sum(v['in'] == 0 for v in STK.values())} are out, {sum(0 < v['in'] < 1 for v in STK.values())} are still fighting.", "", sec("AFC", conf(True)) + sec("NFC", conf(False)) + sec("When stars sit out", table([("His team’s situation", 1), ("Sat or left early", 0)], [["Playoff seed already set", "73%"], ["In, with little left to gain", "38%"], ["Out of the race", "19%"], ["Still fighting for a spot", "15%"]]), "How often regular starters sat out or left early in the last week of the season, 2015 to 2025. If you play fantasy in Week 18, check what each team has at stake."), [("NFL", "/nfl/"), ("Playoff race", "/nfl/playoff-race/")], "/#race", asof=f"We play out the rest of the season {wk['stakes'].get('n', 20000):,} times with the NFL’s tiebreakers. “In” and “out” mean it came out that way every time.")
def leaders(sport, NPx, k, lab): return table([("Player", 1), ("Team", 1), (lab, 0)], [[pl(p), p["tl"] if "tl" in p else tl(p["team"]), f1(p[k])] for p in NPx])
hub = lambda L: '<div class="hub">' + "".join(f'<a href="{p}"><b>{n}</b><span>{d}</span></a>' for p, n, d in L if p in LIVE) + "</div>"
page("/nfl/", f"NFL stats {S}: predictions, teams, players and playoff race", f"Free NFL stats for {S}: {WN} predictions, playoff chances, team ranks, player game logs, touchdown chances and fantasy points allowed.", "NFL stats", f"{S} season, through Week {THR}.", "", hub([("/nfl/predictions/", f"{WN} predictions", "Scores, win chances and odds"), ("/nfl/playoff-race/", "Playoff race", "Every team’s chances"), ("/nfl/anytime-touchdowns/", "Anytime touchdowns", "Who is most likely to score"), ("/nfl/teams/", "Teams", "Records and ranks for all 32"), ("/nfl/players/", "Players", "Game logs and fantasy points"), ("/nfl/fantasy-points-allowed/", "Fantasy points allowed", "Best and worst matchups")]) + sec("Fantasy leaders", leaders("nfl", [p for p in NP if p["n"] >= mn][:15], "fd", "FanDuel points a game")), [("NFL", "/nfl/")], "/#week", asof=asof_n)

# =============================================================== NBA
N = J("nba.json"); NS = J("nbasims.json") or {}
if N:
    mv = {k: v["team"] for k, v in (J("nba_moves.json") or {}).items()}; B = N["teams"]; YS = N["season"]; thr = nice(N["through"]); GP = {"G": "guard", "F": "forward", "C": "center"}
    bu = lambda t: f"/nba/teams/{slug(B[t]['name'])}/"; bt = lambda t, full=False: f'<a href="{bu(t)}">{E(B[t]["name"] if full else B[t]["short"])}</a>' if t in B else E(t)
    asof_b = f"NBA stats through games on {thr}. This page updates by itself every day during the season."
    AL = []
    for p in N["players"]:
        q = dict(p); q["team"] = mv.get(p["name"], p["team"]); q["moved"] = q["team"] != p["team"]
        if q["team"] in B and q["gp"] >= 1: AL.append(q)
    BP = pick(AL, "nba", lambda v: v["gp"] >= 5 and v["min"] >= 14 and v["fd"] >= 10)
    for q in BP: q["tl"] = bt(q["team"])
    mg = max(3, max(t["gp"] for t in B.values())//4); RR = {k: ranker({q["id"]: q[k] for q in AL if q["gp"] >= mg}) for k in ("pts", "reb", "ast", "stl", "blk", "tpm", "min", "fd", "dk")}
    BR = {"ppg": ranker({t: v["ppg"] for t, v in B.items()}), "oppg": ranker({t: v["oppg"] for t, v in B.items()}, False)}; SL = N.get("slate") or {}; TG = {}
    for g in SL.get("games", []): TG[g["away"]] = (g, g["home"], 0); TG[g["home"]] = (g, g["away"], 1)
    BS = {g["id"]: g for g in NS.get("games", [])} if NS.get("date") == SL.get("date") else {}
    def ngame(t):
        d = SL.get("date", ""); L = [x for x in N["sched"].get(t, []) if x[0] >= d]; return L[0] if L else None
    def bfav(g):
        m = (g.get("mkt") or {}).get("spread"); return None if m is None else "Even" if m == 0 else f'{B[g["home"] if m < 0 else g["away"]]["short"]} by {abs(m):g}'
    def bcard(g):
        s = (BS.get(g["id"]) or {}).get("sum"); a, h = g["away"], g["home"]; rows = "".join(f'<tr><th scope="row">{bt(t, True)}</th><td>{f1(s[k]["avg"]) if s else f1(g["proj"][i])}</td><td>{pct(s[k]["win"]) if s else "–"}</td></tr>' for i, (t, k) in enumerate(((a, "away"), (h, "home")))); f = bfav(g)
        return f'<article class="gm" id="{slug(B[a]["short"])}-{slug(B[h]["short"])}"><h3>{E(B[a]["short"])} at {E(B[h]["short"])}</h3><p>{nday(g["tip"])}, {t12(g["tip"][11:16])}{f", {E(g["tv"])}" if g.get("tv") else ""}</p><table><thead><tr><th scope="col" class="l">Team</th><th scope="col">Average score</th><th scope="col">Win chance</th></tr></thead><tbody>{rows}</tbody></table>{f"<p class=ln>Betting line: <b>{f}</b>, total <b>{g["mkt"]["total"]:g}</b></p>" if f and g["mkt"].get("total") else ""}</article>'
    def nba_team(t):
        v = B[t]; body = ""; g = TG.get(t); L = sorted([q for q in AL if q["team"] == t and q["gp"] >= 3], key=lambda q: -q["min"])[:14]
        if g: body += sec(f"Game on {nday(g[0]['tip'])}: {'vs' if g[2] else 'at'} {E(B[g[1]]['name'])}", bcard(g[0]).replace("<h3>", "<h3 hidden>"))
        body += sec("How they rank", table([("Stat", 1), ("Number", 0), ("NBA rank", 0)], [["Points a game", f1(v["ppg"]), o(BR["ppg"][t])], ["Points allowed", f1(v["oppg"]), o(BR["oppg"][t])], ["Offense, points per 100 possessions", f1(v["ortg"]), o(v["ortg_rk"])], ["Defense, points allowed per 100 possessions", f1(v["drtg"]), o(v["drtg_rk"])], ["Pace, possessions a game", f1(v["pace"]), o(v["pace_rk"])]]), "1st is best. For pace, 1st is fastest.")
        body += sec("Players", table([("Player", 1), ("Pos", 1), ("Games", 0), ("Min", 0), ("Pts", 0), ("Reb", 0), ("Ast", 0), ("3s", 0), ("FanDuel", 0)], [[pl(q), q["pos"], q["gp"], f1(q["min"]), f1(q["pts"]), f1(q["reb"]), f1(q["ast"]), f1(q["tpm"]), f1(q["fd"])] for q in L]), "Season averages." + (" Players who were just traded show their numbers from both teams." if any(q["moved"] for q in L) else ""))
        body += sec(f"What the {E(v['short'])} defense gives up", table([("Position", 1), ("Points", 0), ("Rebounds", 0), ("Assists", 0), ("3s", 0), ("FanDuel", 0), ("Rank", 0)], [[GP[p].capitalize()+"s", f1(d["pts"]), f1(d["reb"]), f1(d["ast"]), f1(d["tpm"]), f1(d["fd"]), o(d["rk"])] for p, d in ((p, v["dvp"][p]) for p in "GFC" if p in v.get("dvp", {}))]), "Per game to the whole position. 1st gives up the most fantasy points.")
        nxts = [x for x in N["sched"].get(t, []) if x[0] >= SL.get("date", "")][:6]
        if nxts: body += sec("Next games", table([("Date", 1), ("Opponent", 1)], [[nday(d), ("vs " if h else "at ") + bt(op, True)] for d, op, h in nxts]))
        page(bu(t), f"{v['name']} stats {YS}: record, ranks and player averages", f"{v['name']} are {v['w']}-{v['l']}: {f1(v['ppg'])} points a game ({o(BR['ppg'][t])}), {f1(v['oppg'])} allowed. Player averages, defense vs position and next games.", v["name"], f"{v['w']}‑{v['l']} this season, {E(v['l10'].replace('-', '‑'))} in the last 10, {E(v['home'].replace('-', '‑'))} at home.", big((f1(v["ppg"]), f"points a game, {o(BR['ppg'][t])}"), (f1(v["oppg"]), f"allowed, {o(BR['oppg'][t])}")), body, [("NBA", "/nba/"), ("Teams", "/nba/teams/"), (v["name"], bu(t))], "/#nba-teams", ld=[{"@type": "SportsTeam", "name": v["name"], "sport": "Basketball", "url": SITE+bu(t), "memberOf": {"@type": "SportsOrganization", "name": "National Basketball Association"}}], asof=asof_b)
    def nba_player(q):
        t = q["team"]; lg = q["log"]; r15 = lg[-15:]; pn = GP.get(q["pos"], "player"); g = TG.get(t); y0 = int(YS[:4]); dt = lambda m: f"{datetime.date(y0 if int(m[:2]) > 7 else y0+1, int(m[:2]), int(m[3:])):%b} {int(m[3:])}"
        body = sec("Points, last games", bars([(dt(x[0]).split()[1], x[3], f"{dt(x[0])} against {B[x[1]]['short'] if x[1] in B else x[1]}") for x in r15], "points", q["pts"]), f"Last {plural(len(r15), 'game')}. The dashed line is his season average, {f1(q['pts'])}.")
        body += sec(f"{YS} averages", table([("Stat", 1), ("Season", 0), ("NBA rank", 0)], [[n, f1(q[k]), o(RR[k][q["id"]]) if k in RR and q["id"] in RR[k] else ""] for n, k in (("Points", "pts"), ("Rebounds", "reb"), ("Assists", "ast"), ("Steals", "stl"), ("Blocks", "blk"), ("Turnovers", "tov"), ("3-pointers made", "tpm"), ("Minutes", "min"), ("FanDuel points", "fd"), ("DraftKings points", "dk"))] + [["Shooting", f'{f1(q["fgp"])}%', ""], ["3-point shooting", f'{f1(q["tpp"])}%', ""], ["Free throws", f'{f1(q["ftp"])}%', ""]]), f"In {plural(q['gp'], 'game')}. Ranks need at least {mg} games.")
        ng = None if q["moved"] else ngame(t); inj = q.get("inj") or ""
        if q["moved"]: body += sec("Traded", f'<p class="lead">He was just traded to the {bt(t, True)}. The numbers here are from his old team until he plays.</p>')
        elif ng:
            d, op, hm = ng; dv = (B.get(op, {}).get("dvp") or {}).get(q["pos"]); pj = q.get("proj") if g and g[1] == op else None
            body += sec(f"Next game: {'vs' if hm else 'at'} {bt(op, True)}", f'<p class="lead">{nday(d)}. {f"Listed as {E(inj[0].lower()+inj[1:])} on the {nday(SL["date"])} report. " if inj and SL.get("date") else ""}{f"The {E(B[op]["short"])} give up {f1(dv["pts"])} points and {f1(dv["fd"])} FanDuel points a game to {pn}s, {o(dv["rk"])} most in the NBA." if dv else ""}{f" We project {f1(pj["fd"])} FanDuel points and {f1(pj["dk"])} DraftKings points for him." if pj and pj.get("fd") and not inj.lower().startswith(("out", "doubt")) else ""}</p>')
        body += sec("Game log", table([("Date", 1), ("Opponent", 1), ("Min", 0), ("Pts", 0), ("Reb", 0), ("Ast", 0), ("3s", 0), ("Stl", 0), ("Blk", 0), ("TO", 0)], [[dt(x[0]), bt(x[1])] + x[2:10] for x in reversed(lg)]))
        mates = [m for m in BP if m["team"] == t and m is not q][:8]
        if mates: body += sec(f"More {E(B[t]['short'])}", '<p class="ch">' + "".join(f'<a href="{m["url"]}">{E(m["name"])}</a>' for m in mates) + f'<a href="{bu(t)}">All {E(B[t]["short"])} stats</a></p>')
        page(q["url"], f'{q["name"]} stats {YS}: averages and game log', f'{q["name"]}, {B[t]["name"]} {pn}: {f1(q["pts"])} points, {f1(q["reb"])} rebounds and {f1(q["ast"])} assists a game in {plural(q["gp"], "game")}. Full game log, ranks and next matchup.', q["name"], f'{E(q.get("posn") or pn.capitalize())}, {bt(t, True)}. {plural(q["gp"], "game")}, {f1(q["min"])} minutes a night.', big((f1(q["pts"]), "points"), (f1(q["reb"]), "rebounds"), (f1(q["ast"]), "assists")), body, [("NBA", "/nba/"), ("Players", "/nba/players/"), (q["name"], q["url"])], f'/#nba-p-{q["id"]}', ld=[{"@type": "Person", "name": q["name"], "jobTitle": f"NBA {pn}", "url": SITE+q["url"], "memberOf": {"@type": "SportsTeam", "name": B[t]["name"], "url": SITE+bu(t)}}], asof=asof_b)
    for t in B: nba_team(t)
    for q in BP: nba_player(q)
    page("/nba/teams/", f"NBA teams {YS}: records, offense, defense and pace", f"All 30 NBA teams: record, points scored and allowed, offense and defense ranks and pace, through {thr}.", "NBA teams", f"Every team, through {thr}.", "", sec("All 30 teams", table([("Team", 1), ("Record", 0), ("Points", 0), ("Allowed", 0), ("Offense rank", 0), ("Defense rank", 0), ("Pace rank", 0), ("Last 10", 0)], [[bt(t, True), f'{v["w"]}‑{v["l"]}', f1(v["ppg"]), f1(v["oppg"]), o(v["ortg_rk"]), o(v["drtg_rk"]), o(v["pace_rk"]), v["l10"].replace("-", "‑")] for t, v in sorted(B.items(), key=lambda x: (-x[1]["w"]/max(1, x[1]["gp"]), -x[1]["net"]))])), [("NBA", "/nba/"), ("Teams", "/nba/teams/")], "/#nba-teams", asof=asof_b)
    page("/nba/players/", f"NBA player stats {YS}: points, rebounds, assists and fantasy points", f"Season averages for every NBA regular: points, rebounds, assists, 3-pointers and FanDuel points. Open a player for his full game log.", "NBA players", f"{plural(len(BP), 'player')}, through {thr}.", "", sec("Season averages", table([("Player", 1), ("Team", 1), ("Games", 0), ("Min", 0), ("Pts", 0), ("Reb", 0), ("Ast", 0), ("3s", 0), ("FanDuel", 0)], [[pl(q), q["tl"], q["gp"], f1(q["min"]), f1(q["pts"]), f1(q["reb"]), f1(q["ast"]), f1(q["tpm"]), f1(q["fd"])] for q in BP]), "Sorted by FanDuel points a game."), [("NBA", "/nba/"), ("Players", "/nba/players/")], "/#nba-players", asof=asof_b)
    page("/nba/defense-vs-position/", f"NBA defense vs position {YS}: points and fantasy points allowed", f"Which NBA defenses give up the most points, rebounds, assists, 3-pointers and FanDuel points to guards, forwards and centers.", "Defense vs position", "The softest and toughest matchups in the league.", "", "".join(sec(f"Against {GP[p]}s", table([("Rank", 0), ("Defense", 1), ("Pts", 0), ("Reb", 0), ("Ast", 0), ("3s", 0), ("FanDuel", 0), ("DraftKings", 0)], [[d["rk"], bt(t, True), f1(d["pts"]), f1(d["reb"]), f1(d["ast"]), f1(d["tpm"]), f1(d["fd"]), f1(d["dk"])] for t, d in sorted(((t, v["dvp"][p]) for t, v in B.items() if p in v.get("dvp", {})), key=lambda x: x[1]["rk"])]), "Per game to the whole position. 1st gives up the most fantasy points.") for p in "GFC"), [("NBA", "/nba/"), ("Defense vs position", "/nba/defense-vs-position/")], "/#nba-dvp", asof=asof_b)
    if SL.get("games"):
        d = nday(SL["date"]); page("/nba/predictions/", f"NBA predictions for {d}: scores, win chances and odds", f"NBA predictions for {d}: average score and win chance for {plural(len(SL['games']), 'game')}, each simulated {NS.get('n', 20000):,} times, next to the betting line.", f"NBA predictions, {d}", f"{plural(len(SL['games']), 'game')}{f', each played {NS["n"]:,} times by our simulator' if BS else ''}.", "", sec("Every game", '<div class="gms">' + "".join(bcard(g) for g in sorted(SL["games"], key=lambda g: g["tip"])) + "</div>") + sec("Top projected players", table([("Player", 1), ("Team", 1), ("Opponent", 1), ("FanDuel projection", 0), ("DraftKings projection", 0)], [[pl(q), q["tl"], bt(q["proj"]["opp"]), f1(q["proj"]["fd"]), f1(q["proj"]["dk"])] for q in sorted([q for q in BP if (q.get("proj") or {}).get("fd") and not q["moved"] and not (q.get("inj") or "").lower().startswith(("out", "doubt"))], key=lambda q: -q["proj"]["fd"]-q["proj"]["dk"])[:20]]), "Players ruled out or doubtful are left off. Check late injury news before you use these."), [("NBA", "/nba/"), ("Predictions", "/nba/predictions/")], "/#nba-sims", "Watch a simulated game", asof=f"Projections and lines for games on {nice(SL['date'])}.")
    page("/nba/", f"NBA stats {YS}: predictions, teams, players and matchups", f"Free NBA stats for {YS}: tonight’s predictions, team ranks, player averages and game logs, and defense vs position.", "NBA stats", f"{YS} season, through {thr}.", "", hub([("/nba/predictions/", "Predictions", "Scores, win chances and odds"), ("/nba/teams/", "Teams", "Records and ranks for all 30"), ("/nba/players/", "Players", "Averages and game logs"), ("/nba/defense-vs-position/", "Defense vs position", "Best and worst matchups")]) + sec("Fantasy leaders", leaders("nba", BP[:15], "fd", "FanDuel points a game")), [("NBA", "/nba/")], "/#nba", asof=asof_b)

# =============================================================== pick of the day
_P = (N or {}).get("potd")
if _P:
    _x = _P.get("now"); _x = None if _x and _x.get("off") else _x; _D = _P["done"]; _c = lambda k: sum(x["r"] == k for x in _D); _rc = f"{_c('w')} right, {_c('l')} wrong" + (f", {_c('t')} tied" if _c("t") else "")
    _nm = lambda sp, t: (sh(t) if t in NT else t) if sp == "nfl" else B[t]["short"] if t in B else t; _lv = lambda x: lv_win(x["w"]) if x["sp"] == "nba" else x["l"]; _gm = lambda x: " at ".join(E(_nm(x["sp"], t)) for t in x["id"].split("@"))
    def _win(x):
        s = (BS.get(x["id"]) or {}).get("sum") if x["sp"] == "nba" and NS.get("date") == x["d"] else None
        return s["home" if x["t"] == x["id"].split("@")[1] else "away"]["win"] if s else x.get("w")
    if _x:
        w_ = _win(_x) if _x["sp"] == "nba" else None; d_ = nday(_x["d"]); t_ = t12(_x["tip"][11:16]); bd = sec(f"{d_}: {E(_x['pick'])}", f'<p class="lead">{chip(_lv(_x))}{f" {pct(w_)} chance to win." if w_ else ""} {_gm(_x)}, {t_}.</p><ul class="wy">' + "".join(f"<li>{E(t)}</li>" for t in _x["why"]) + "</ul>" + (f'<p class="lead"><b>Watch:</b> {E(_x["risk"])}</p>' if _x.get("risk") else ""))
    else: bd = sec("No pick right now", '<p class="lead">Nothing on today’s schedule clears our bar. The next pick posts around 7:30 AM ET.</p>')
    _L = sorted([dict(x, r="p") for x in _P["wait"]] + _D, key=lambda x: x["d"], reverse=True); _RT = {"w": "Right", "l": "Wrong", "t": "Tie", "p": "Final score to come", "off": "Taken down before the game"}
    if _L: bd += sec("Every pick so far", table([("Date", 1), ("Pick", 1), ("Final score", 1), ("Result", 1)], [[nday(x["d"]), E(x["pick"]), f"{E(_nm(x['sp'], x['id'].split('@')[0]))} {x['s'][0]}, {E(_nm(x['sp'], x['id'].split('@')[1]))} {x['s'][1]}" if x.get("s") else "–", f'<b class="{"w" if x["r"] == "w" else "x" if x["r"] == "l" else ""}">{_RT[x["r"]]}</b>'] for x in _L]))
    bd += sec("How we choose it", '<ul class="wy wz"><li>On NFL game days, it’s our top bet with the best rating, if one is rated medium or high.</li><li>On other days, it’s the NBA winner we’re most sure about. We skip favorites of 10 points or more.</li><li>It posts around 7:30 AM ET. We only change it if news before the game moves our number a lot.</li><li>Picks chosen this way in the NBA won 72% of 613 nights when we replayed the 2022‑23 through 2026‑27 seasons.</li></ul><p class="lead">This is research, not betting advice.</p>')
    page("/pick-of-the-day/", "Pick of the day: today’s best NFL or NBA pick" + (f", {nday(_x['d'])}" if _x else ""), (f"Today’s pick: {_x['pick']}. " if _x else "") + "One free sports pick every day, with a confidence rating, the reasons and a full record of every pick.", "Pick of the day", (f"{_rc} so far." if _c("w") + _c("l") else "One pick a day, with the reasons and the record."), "", bd, [("Pick of the day", "/pick-of-the-day/")], "/#potd", asof="A new pick posts every morning.")

# =============================================================== write, sitemap
smp = os.path.join(R, "sitemap.xml"); old = dict(re.findall(r"<loc>([^<]+)</loc><lastmod>([^<]+)</lastmod>", open(smp).read())) if os.path.exists(smp) else {}; today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-5))).date().isoformat(); new = {}; ch = 0
core = lambda h: re.sub(r"\?v=[0-9a-f]{8}", "", h)
for p, h in PAGES.items():
    f = os.path.join(R, p.strip("/"), "index.html"); was = open(f, encoding="utf-8").read() if os.path.exists(f) else None
    if was != h: os.makedirs(os.path.dirname(f), exist_ok=True); open(f, "w", encoding="utf-8").write(h)
    diff = was is None or core(was) != core(h); ch += diff; new[SITE+p] = today if diff else old.get(SITE+p, today)
for u, d in old.items():      # a page that is still on disk but wasn't rebuilt today keeps its place
    if u not in new and u != SITE + "/" and os.path.exists(os.path.join(R, u[len(SITE):].strip("/"), "index.html")): new[u] = d
open(smp, "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{u}</loc><lastmod>{d}</lastmod></url>\n" for u, d in [(SITE + "/", today)] + sorted(new.items())) + "</urlset>\n")
print(f"pages: {len(PAGES)} built, {ch} changed, {len(new)+1} in the site map")
