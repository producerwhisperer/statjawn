# Stat Jawn

statjawn.com: NFL and NBA stats, DFS research, game sims and pick checks. Served by GitHub Pages.

- The app is plain static files (index.html plus the .js modules and .json data).
- Data is refreshed by Stat Jawn's scheduled updates (NBA twice a day, NFL Tuesday, Thursday, Saturday night and Sunday morning) and pushed here with `web_sync.py`, which strips private data (entered lineups) first.
- On this domain the page also pulls live scores (ESPN public scoreboards) and live weather (Open-Meteo) right in the browser.
- `/nfl`, `/nba` and `sitemap.xml` are built by `tools/pages.py` from the same data after every update (web_sync.py runs it). Never edit them by hand.
