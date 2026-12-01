# Raw prompt log: session of 2026-11-30

Every message I sent in this session, in order. Prompts are copied verbatim inside
`text` blocks. Answers to multiple-choice questions and shell commands I ran
myself with the `!` prefix are included too, marked as such.

**Commits:** the hash(es) each prompt led to. "(after #N)" means the work was done
for this prompt but committed only after a go-ahead in a later prompt.
Final history: `git log --oneline`.

*History of this file: first written under #20. At 18:26 my prompt-log draft was
saved over it by mistake. Restored under #26 from the session transcript, with
#21–#26 added.*

---

## #1: Write the spec

```text
I'm building an "NBA Shot Chart Explorer" for a class capstone due in 2 days.
Stack: Python + nba_api to pre-fetch shot data into SQLite, a Flask API
deployed on Render, and a vanilla JS + D3 frontend (no React) served by Flask.

Features (MVP first):
1. Pick a player + season, see a half-court shot chart (made/missed dots)
2. Toggle to a hexbin heatmap of shot frequency, colored by FG% vs league avg
3. Zone breakdown table: points per shot by zone vs league average
4. Compare two players side by side

Do NOT write code yet. Write SPEC.md with: architecture, folder structure,
DB schema, API endpoints with example JSON, and a build order. Keep it simple
enough that I can explain every file in an oral exam. Ask me questions about
anything ambiguous.
```

**Answers to Claude's clarifying questions (my selections):**
- Data scope: `All players, 1 season`
- DB deploy: `Commit the .db file (Recommended)`
- Season type: `Regular + Playoffs`
- Compare: `Two charts + diff table (Recommended)`

**Commits:** none at the time. SPEC.md was first committed in `e31c343` (#5).

**Shell (`!`):**
```text
code SPEC.md
```
```text
open -a "Visual Studio Code" SPEC.md
```

---

## #2: Revise the spec (first version, interrupted)

```text
Revise SPEC.md:
1. Add analysis.py with classify_zone(x, y) and pps(); I will write it by hand.
   Store both NBA's zone and mine; add a test checking agreement ≥99%.
2. Add tests/test_analysis.py and .github/workflows/test.yml. Tests + CI
   move to Day 1 and are never on the cut list.
3. Add prompt_log.md and REFLECTION.md to the folder structure.
4. Raise the gray-hex threshold to 8 and make it a slider.
5. Add click-a-zone-row-to-highlight-on-court.
6. Verify render.yaml keys against current Render docs.
Mark every file as "AI-written" or "I write".
```

*(I interrupted this one and resent it as #3.)*

**Commits:** none.

---

## #3: Revise the spec (resent)

```text
Revise SPEC.md:
1. Add analysis.py with classify_zone(x, y) and pps(); I will write it by hand.
   Store both NBA's zone and mine; add a test checking agreement ≥99%.
2. Add tests/test_analysis.py and .github/workflows/test.yml. Tests + CI
   move to Day 1 and are never on the cut list.
3. Add prompt_log.md and REFLECTION.md to the folder structure.
4. Raise the gray-hex threshold to 8 and make it a slider.
5. Add click-a-zone-row-to-highlight-on-court.
6. Verify render.yaml keys against current Render docs.
```

**Commits:** none at the time. The revised SPEC.md went into `e31c343` (#5).

---

## #4: Project setup + spike snippet

```text
No it's okay. 

Set up the project per SPEC.md: folders, venv instructions, requirements.txt
(flask, gunicorn only) and requirements-dev.txt. Then give me a short REPL
snippet for the ShotChartDetail(player_id=0, team_id=0) spike from §7 step 2.
Don't write fetch_shots.py yet. I want to see the raw response first.
```

**Commits:** none at the time. Folders and requirements went into `e31c343` (#5).

---

## #5: Environment, spike, GitHub

```text
Do the setup and spike yourself, then set up GitHub. Steps:

1. ENVIRONMENT
   - Check `uv --version`; if missing, install it with `brew install uv`.
   - From the project root: `uv python install 3.13`, `uv venv .venv`,
     then install requirements-dev.txt into .venv. Confirm python is 3.13.x.

2. SPIKE
   - Write scripts/spike.py containing the ShotChartDetail(player_id=0,
     team_id=0, season_nullable="2025-26", season_type_all_star="Regular Season",
     context_measure_simple="FGA", timeout=120) call from your last message.
   - Run it with .venv/bin/python. Print: shape, columns, head(3).T,
     PLAYER_ID nunique, SHOT_ZONE_BASIC value_counts, SHOT_TYPE value_counts,
     LOC_X/LOC_Y describe, and mean LOC_X per zone.
   - Save to data/raw/regular_2025-26.csv.
   - If it times out or is refused, try ONCE more, then stop and tell me.
     Don't silently switch to the per-team fallback.
   - Report the output to me and check it against SPEC §5. Tell me explicitly
     whether Left Corner 3 has positive or negative LOC_X.
   - Do NOT write fetch_shots.py yet. Wait for my go-ahead.

3. GITHUB
   - Check `gh auth status`; if not logged in, stop and tell me to run
     `gh auth login` (don't attempt it yourself).
   - If the project isn't a git repo, `git init` with branch main.
   - Confirm .gitignore excludes .venv/, __pycache__/, .pytest_cache/,
     data/raw/, .DS_Store, and any .env file.
   - Run `git status` and show me exactly what will be committed before committing.
   - Commit: "Project skeleton, requirements, and nba_api spike script".
   - If github.com/rkottomt/nba-shot-explorer doesn't exist, create it
     public with `gh repo create rkottomt/nba-shot-explorer --public
     --source=. --push`. If it exists, add it as origin and push.
   - Give me the repo URL.

Summarize what you did at the end, including anything that failed.
```

**Commits:** `e31c343` Project skeleton, requirements, and nba_api spike script

---

## #6: Isolate the spike failure

```text
Good diagnosis. Before choosing an option, isolate the cause with up to 3
single requests, stopping at the first success:

1. One player: player_id=201939 (Curry), team_id=0, same season/params.
   If this ALSO 500s → NBA.com is likely down or our params are wrong;
   stop and tell me. Do not go to step 2.
2. If 1 works: one team, team_id=1610612744 (GSW), player_id=0.
3. Report shape + the corner-sign answer from whichever succeeded.

Also check: does nba_api 1.12.0 send the headers stats.nba.com expects?
Show me the request headers being sent.

Then recommend (a) or (b) based on evidence, and update SPEC §2 and §8 step 2
to reflect what actually works. Add a "Spike findings" note to SPEC
recording the player_id=0/team_id=0 failure. Commit that SPEC change
separately. Don't write fetch_shots.py yet.
```

**Commits:** `c679fa7` SPEC: switch to per-team fetch after spike; add spike findings

---

## #7: Schema + ETL

```text
Yes, update §4 to point to §12. Then:

1. SCHEMA: add game_event_id INTEGER NOT NULL to shots, with
   UNIQUE(game_id, game_event_id). Use INSERT OR IGNORE so re-runs and
   retries can't create duplicates. Keep the my_zone column (NULL for now).
   Players table: dedupe by player_id (traded players appear under 2 teams).

2. Write scripts/fetch_shots.py per the updated §8:
   - Loop 30 teams × 2 season types, 1s sleep, one retry per failed call.
   - Cache each team's raw response in data/raw/ and skip the request if the
     cache file exists, so a crash halfway doesn't mean refetching everything.
   - Convert GAME_DATE YYYYMMDD → YYYY-MM-DD; points from SHOT_TYPE.
   - Rebuild league_zone_avg at the end.
   - Print a summary: rows per season type, unique players, league_zone_avg
     row count, and any teams that failed.
   - Explain each pandas step in a short comment.

3. Run it with .venv/bin/python. Then run sanity checks and show me the output:
   - Curry's regular-season row count should be 799 (matches the spike)
   - No duplicate (game_id, game_event_id)
   - league_zone_avg rows (expect 14) and their fg_pct values
   - ls -lh data/shots.db (must be < 100 MB)

4. Update .gitignore so data/shots.db is NOT ignored but data/raw/ is.
   Show git status, then commit as "ETL: fetch all teams into shots.db".
   Push.

Don't touch analysis.py; I'm writing it next.
```

**Commits:** `476405d` ETL: fetch all teams into shots.db

**Shell (`!`):**
```text
code analysis.py
```
```text
 touch analysis.py && open -a "Visual Studio Code" analysis.py
```

---

## #8: Review analysis.py, write tests + agreement script

```text
I wrote analysis.py by hand (committed). Don't rewrite it. Review it for
bugs, then write tests/test_analysis.py (boundary points, corners both
sides, backcourt, pps empty/normal) and a script that runs my classify_zone
over every shot in shots.db, prints agreement % with NBA's zone, and shows
the 10 most common (mine, nba, example x/y) disagreements.
```

**Commits:** `e3427d4` Zone tests, agreement script, and SPEC boundary corrections (after #9)

**Shell (`!`), including my own commits:**
```text
 touch analysis.py && open -a "Visual Studio Code" analysis.py
```
```text
.venv/bin/pytest
```
```text
.venv/bin/python scripts/zone_agreement.py
```
```text
git add analysis.py
```
```text
git commit -m "analysis.py: hand-written zone classifier; fixed 4 boundaries via agreement test (99.61% → 100%)"
```
→ created `6368276` (later amended into `65a3d56`, see below)
```text
 touch analysis.py && open -a "Visual Studio Code" analysis.py
```
```text
 .venv/bin/python -m pytest -q && .venv/bin/python scripts/zone_agreement.py
```
```text
 git add analysis.py && git commit --amend --no-edit
```
→ `65a3d56` analysis.py: hand-written zone classifier; fixed 4 boundaries via agreement test (99.61% → 100%) *(my commit)*

---

## #9: Commit tests, threshold 99.9%, CI

```text
Yes, commit those and push both. Raise the agreement threshold to 99.9%
first. Then do prompt #4: add .github/workflows/test.yml that installs only
flask + pytest (no nba_api, no pandas) and runs pytest on every push. The
agreement test needs the real shots.db, so mark it to skip when the DB is
missing; CI runs the 39 pure-logic tests. Push, then use `gh run watch` and
tell me whether CI is green.
```

**Commits:**
- `e3427d4` Zone tests, agreement script, and SPEC boundary corrections
- `3b0ec56` CI: run pytest on every push (flask + pytest only)
- (also pushed my `65a3d56`)

---

## #10: my_zone, db.py, app.py, API tests

```text
Good call on running the agreement test in CI; keep it.

Next, §8 step 7:
1. Populate shots.my_zone using my analysis.classify_zone (a small script or
   a step at the end of fetch_shots.py). Rebuild league_zone_avg grouped by
   my_zone. The API and frontend use my_zone everywhere; NBA's zone stays
   only for the agreement test.
2. db.py: read-only connection (handle the # path issue), one function per
   query. app.py: /api/meta, /api/players, /api/shots per SPEC §5, with 400
   on bad season_type/season, 404 on unknown player, [] for a player with no
   shots. /api/zones should use my analysis.pps().
3. tests/test_api.py with the Flask test client: one happy path per
   endpoint, the 400, the 404, the empty-shots case, and JSON key shape.
4. Run pytest, then start the server and give me curl commands. I'll run
   them myself before you commit.
5. Commit as two commits (my_zone population; API + tests) and push.
```

**Commits** (after #11):
- `0beeaf8` Populate my_zone with classify_zone; league_zone_avg by my_zone
- `584b3a3` API: db.py, app.py, and test_api.py

**Shell (`!`):**
```text
meta
```
```text
# meta
```
```text
sqlite3 "data/shots.db" "SELECT COUNT(*), SUM(made) FROM shots WHERE player_id=201939 AND season_type='regular' AND my_zone='Above the Break 3';"
```

---

## #11: Commit API; plan court lines

```text
Curl output checks out (799 attempts, zone sums match my manual sqlite
query, 400/404 correct). Commit both and push, confirm CI is green, then
stop the server.

Next, §8 step 8: index.html, css/style.css, js/api.js, js/court.js,
js/shotchart.js (drawDots only), js/main.js. Before writing court.js, list
every court line you'll draw with its coordinates in NBA units (tenths of a
foot, hoop at 0,0, baseline y=-52.5), using the boundary values we
verified against the data (corner line ends y=87.5, arc r=237.5, paint
|x|<=80, FT line 137.5/138, RA r=40). Wait for my OK before coding.
```

**Commits:**
- `0beeaf8` Populate my_zone with classify_zone; league_zone_avg by my_zone
- `584b3a3` API: db.py, app.py, and test_api.py

---

## #12: Build the frontend (step 8)

```text
Approved: corner lines to 89.48, hoop at bottom. Add a short comment in
court.js explaining 89.48 vs the 87.5 zone boundary.

Build step 8 now. Requirements:
- Dots: made = filled green, missed = orange outline, r=3, Backcourt
  filtered out. Legend with "made / attempts".
- Datalist player picker showing "Name (FGA)", default to Stephen Curry.
- Season-type toggle (regular/playoffs). Empty state message when a player
  has 0 shots, not a blank court.
- Loading indicator during fetch; a friendly error if the API fails.
- Ignore stale responses if the user switches players quickly (explain how).
- Responsive: court scales to container width.
Run the server and tell me the URL. I'll check it in the browser before
you commit. Sanity check for me: list 3 Left Corner 3 shots from Curry's
data with their x so I can confirm they render on the left.
```

**Commits:** `8b52644` Frontend step 8: court, dot chart, player picker, season toggle (after #13)

---

## #13: Frontend tweaks, commit, Render

```text
Looks right in the browser. Geometry checks out. My changes:
1. Dot opacity ~0.6 so rim density shows.
2. Draw court lines ABOVE the dots (pointer-events: none) so the rim/RA
   stay visible and tooltips still work.
3. Picker: select-all on focus so I can type a new name immediately.
4. Layout: leave room for a zone table to the right of the court on wide
   screens (just the grid now, the table comes in step 9).
Then commit, push, and do the Render deploy prompt from before.
```

**Commits:**
- `8b52644` Frontend step 8: court, dot chart, player picker, season toggle
- `ddaa6e7` Render Blueprint: runtime python, plan free, gunicorn app:app

---

## #14: Live checks + README

```text
Live at https://nba-shot-explorer.onrender.com. Run the two curl checks
against it. Then add the live URL to the top of README.md (just a title,
one-line description, and the link; I'll write the rest myself later)
and commit + push.
```

**Commits:** `38014f7` README: title, description, and live URL

---

## #15: Zone table (step 10)

```text
Stop the server, then step 10: zone table in the right panel.
- Fetch /api/zones alongside /api/shots (same stale-response guard).
- Columns: Zone, FGA, FG%, PPS, League PPS, ±. Rows in court order,
  Totals row at the bottom.
- ± cell: green if above league, red if below, neutral within ±0.02
  (explain why a dead zone helps). Zones with 0 attempts show "—".
- Small color swatch per row that matches a zone color I can reuse later
  for highlighting on the court.
- Add a test that /api/zones attempts sum to the /api/shots count.
Run the server, give me the URL, and tell me Curry's Above the Break 3
row so I can compare it to my earlier sqlite check. Don't commit until
I've looked.
```

**Commits:** `7fc4a24` Zone table (step 10): PPS vs league by zone, low-sample rule (after #17)

---

## #16: Backcourt investigation + low-sample rule

```text
Table logic checks out (I verified totals: 938 pts / 799 = 1.174).
Two changes before commit:
1. Backcourt: league PPS 1.552 on 34 shots league-wide is implausible
   (real heave FG% is ~3%). Investigate: how many shots have y > 417.5,
   distance > 47ft, or ACTION_TYPE containing "heave"/"half court"? Report
   findings before changing anything. If NBA's data is just odd, drop the
   Backcourt row from the table and note why in the footer.
2. Low-sample rule: if a zone's FGA < 25, fade the ± cell and add a
   "low sample" marker. Make the 25 a shared constant I'll reuse for the
   hexbin threshold.
Keep the shared violet for corners. Commit after I review.
```

**Commits** (after #17):
- `7fc4a24` Zone table (step 10): PPS vs league by zone, low-sample rule
- `5b76c84` SPEC §12: backcourt heave finding and decision

---

## #17: Commit zone table; hexbin constants + radius analysis

```text
Looks right, commit both changes and push.

For the hexbin: keep a separate MIN_HEX_SHOTS in constants.js, default 8,
with a slider (3–20). Same principle as MIN_SAMPLE, different unit, so
document both in one comment block. Also reconsider hex radius: 12 units
(1.2 ft) feels too small to be meaningful; propose a radius and justify it
with numbers (e.g. median shots per non-empty hex for a typical player at
r=12 vs r=20 vs r=25).

Before you write drawHexbin: I'm writing expectedFg(hexShots, leagueFg)
myself. Wait for me to paste it.
```

**Commits:**
- `7fc4a24` Zone table (step 10): PPS vs league by zone, low-sample rule
- `5b76c84` SPEC §12: backcourt heave finding and decision
- (the `MIN_HEX_SHOTS` constants went into `e384cb0`, after #19)

**Shell (`!`), including my own commit:**
```text
code static/js/stats.js
```
```text
 mkdir -p static/js && touch static/js/stats.js && open -a "Visual Studio Code" static/js/stats.js
```
```text
git add static/js/stats.js && git commit -m "expectedFg: hand-written per-hex expected FG%"
```
→ `c356f1d` expectedFg: hand-written per-hex expected FG% *(my commit)*

*(Claude wrote drawHexbin after this commit, treating it as the go-ahead.)*

---

## #18: Heatmap review fixes

```text
Reviewed the heatmap in the browser. Issues:
1. BUG: the zone table's ± column is missing (cut off at panel width?),
   so the low-sample * markers don't show either. Fix the layout so all
   6 columns fit; abbreviate "League PPS" → "Lg PPS" if needed.
2. Hex size barely varies: colored hexes are all 8–14 shots because the
   size cap is the 90th pct. Show me sizes for Curry with the cap at
   p90 vs p98 vs max, recommend one, and I'll decide.
3. Below-threshold outlines are too noisy: drop them to ~0.25 opacity.
4. Make the slider label and legend wording consistent.
Then switch the table ± to blue/red as agreed. Show me before committing.
```

**Commits:** `e384cb0` Hexbin (step 11): drawHexbin, view toggle, min-shots slider (after #19)

---

## #19: p98 cap, commit hexbin; zone highlight (step 12)

```text
Checked: all 6 columns and the * markers show, colors are right.
Use p98 as a named constant (SIZE_CAP_PERCENTILE = 0.98) in constants.js
with a one-line comment on why. Commit the hexbin step, push, confirm CI
green and Render redeployed.

Then step 12: clicking a zone table row highlights that zone on the court
(dots or hexes) in the zone's color and dims the rest; click again or Esc
clears. Hexes that straddle zones: highlight if the majority of their
shots are in that zone (explain if you'd do it differently). Keep the
highlight state in main.js. Show me before committing.
```

**Commits:**
- `e384cb0` Hexbin (step 11): drawHexbin, view toggle, min-shots slider
- `57cf300` Zone highlight (step 12) (after #20)

---

## #20: Commit step 12; this log

```text
Checked all 4 cases plus Esc and keyboard. Agree with the tie rule.
Commit as "Zone highlight (step 12)" and push; confirm CI and Render.

Then, for my prompt log: list every prompt I've sent you this session
VERBATIM, in order, with the commit hash(es) each one led to. Don't
summarize or edit my wording. Write it to prompt_log_raw.md. I'll write
the actual prompt_log.md myself from it, adding my own notes.
```

**Commits:** `57cf300` Zone highlight (step 12). This file was first written here. It was committed as "Raw prompt log (verbatim)" under #26.

**Shell (`!`):**
```text
open prompt_log.md
```
```text
 open -a "Visual Studio Code" prompt_log_raw.md
```

---

## #21: My prompt log draft (pasted, no other text)

```text
# NBA Shot Explorer – Prompt Log

## 1. Project Information

- **Project:** NBA Shot Explorer
- **Live URL:** https://nba-shot-explorer.onrender.com
- **Repo URL:** https://github.com/rkottomt/nba-shot-explorer 
- **Project dates:** November 30 – December 2, 2026

### Time Spent

| Date | Time | Duration |
|---|---|---|
| November 30 | 1:00–6:20 PM |

## 2. Tools and Models

| Tool | Model | What I Used It For |
|---|---|---|
| Claude Chat | Claude Opus 5.5 | Brainstorming, reviewing the spec, reviewing screenshots, and checking results |
| Claude in the terminal | Claude Opus 5.5 | Spec, ETL, API, frontend, tests, CI, and Render configuration |
| ChatGPT | GPT-6.2 | Help implementing `analysis.py` and `expectedFg` |
| Me | N/A | Design decisions, code integration, debugging, browser testing, SQL checks, and deployment |

I used Claude Chat to discuss ideas and review decisions without changing the code. I used the terminal agent to implement and test the project. I reviewed the results and made decisions about what needed to change.

## 3. Workflow Summary

I followed a spec-first process similar to HW10. I started with SPEC.md, reviewed it, and pointed out problems before starting implementation. I built the project one step at a time and reviewed the changes before allowing Claude to commit them.

## 4. Code I Worked On

### `analysis.py`

Commit: `65a3d56` (originally `6368276`, then amended).

Functions:

- `classify_zone(x, y)`
- `pps(shots)`


### `static/js/stats.js`

Commit: `c356f1d`

Function:

- `expectedFg(hexShots, leagueFg)`


### Design Decisions

- Check the most specific court zones first because some conditions overlap.
- Use named constants instead of hardcoded numbers.
- Return `None` or `null` when there is no data instead of returning zero.
- Use a loop in `pps()` so it works with any iterable without needing `len()`.
- Weight expected FG% by the number of shots from each zone.
- Handle missing zones to avoid invalid calculations.

## 5. Step-by-Step Log

### Step 0 – Idea and Spec

**Prompt:** [Paste original prompt]

**What happened:**

Claude suggested project ideas based on my interests in computer vision, basketball, and poker. I chose the NBA shot chart explorer.

I reviewed the first spec and found several problems:

- There was no code planned for me to implement.
- The tests only covered the API.
- CI was missing.
- Cutting tests contradicted the project requirements.
- Some required files were missing.
- The minimum of three shots per hex was too low.
- The Render configuration keys were not verified.

I asked Claude to fix these problems before starting.

### Step 1 – Spike

**Prompt:** [Paste original prompt]

**What happened:**

Claude assumed that requesting shots with `player_id=0` and `team_id=0` would return data for the entire league. The request failed twice with HTTP 500 errors.

We tested smaller requests:

- Curry: 799 shots.
- Golden State Warriors: 7,280 shots.

We changed the approach to requesting data for 30 teams and two season types.

We also confirmed that negative LOC_X means the left side of the court and that GAME_DATE uses the YYYYMMDD format.

### Step 2 – ETL

**Prompt:** [Paste original prompt]

**What happened:**

We collected 233,633 shots.

We added a UNIQUE constraint on game ID and game event ID to prevent duplicate shots. We used INSERT OR IGNORE and cached each team's data so we would not need to download it again.

League averages were calculated using our own dataset.

### Step 3 – Court Zone Classification

**Prompt:** [Paste original prompt]

**What happened:**

I implemented the court classification and PPS functions with help from ChatGPT.

The first version had 99.61% agreement with the NBA's zone labels. I also accidentally pasted the question "is this good" into the Python file, which caused a syntax error.

We found four boundary problems:

| Boundary | Original | Corrected |
|---|---|---|
| Corner cutoff | 92.5 | 87.5 |
| Paint width | abs(x) < 80 | abs(x) <= 80 |
| Free-throw line | y < 137.5 | y <= 138 |
| Restricted area | d <= 40 | d < 40 |

After fixing these, agreement reached 100%.

I also increased the test threshold from 99% to 99.9% because the original threshold was too low to catch actual problems.

Another issue was that the `#` in my folder name caused problems with SQLite URI paths.

### Step 4 – CI

**Prompt:** [Paste original prompt]

**What happened:**

We set up GitHub Actions to install Flask and pytest and run the tests.

I originally asked Claude to skip the agreement test in CI. Claude included it because the database was already committed.

I agreed with this decision because it means changes that break the court classification will cause CI to fail.

### Step 5 – API

**Prompt:** [Paste original prompt]

**What happened:**

We built the API for returning shot data and statistics.

The `my_zone` field uses the classifier from `analysis.py`. This means the classifier is used by the actual application, not just the tests.

I checked the API using curl and manually verified the numbers using SQLite.

For example, Curry had 451 above-the-break three-point attempts and 172 makes.

### Step 6 – Court and Shot Dots

**Prompt:** [Paste original prompt]

**What happened:**

I reviewed the court coordinates before Claude wrote the drawing code.

We found that the drawn corner three-point line ends at y = 89.48, while the NBA zone boundary is 87.5. These values are different because the physical court lines and NBA zone labels are not exactly the same.

After reviewing the first version, I requested the following changes:

- Change shot opacity to 0.6.
- Draw the court lines above the shot dots.
- Add a select-all option to the picker.
- Use a two-column layout.

### Step 7 – Deployment

**Prompt:** [Paste original prompt]

**What happened:**

We deployed the application using a Render Blueprint.

I used curl to check the live application and confirmed that it returned 799 shots for Curry.

Live URL: https://nba-shot-explorer.onrender.com

### Step 8 – Zone Table

**Prompt:** [Paste original prompt]

**What happened:**

Claude predicted that Curry's legend would show 322 out of 799 shots (40.3%). The actual result was 374 out of 799 shots (46.8%). The original number was not verified.

I also noticed that the league's backcourt PPS was 1.552 based on only 34 shots. This seemed too high for backcourt shots.

We investigated and found evidence of survivorship bias. Made shots at the end of periods were recorded more often than missed shots. Of the 34 recorded shots, 17 of 20 taken in the final three seconds were made, compared with zero of 14 taken earlier.

I decided to remove the backcourt row and add a note explaining the issue.

I also made two design decisions:

- Fade the difference cell when a zone has fewer than 25 attempts.
- Use a neutral range of ±0.02 so small differences are not shown as strengths or weaknesses.

### Step 9 – Hexbin

**Prompt:** [Paste original prompt]

**What happened:**

I worked on the `expectedFg` function with help from ChatGPT and committed it. Claude then tested it with four test cases.

The function calculates expected FG% using the league average of each shot's zone. This handles hexes that contain shots from multiple zones.

I made the following decisions:

- Use eight shots as the minimum per hex instead of 25 because hexes cover smaller areas than zones.
- Set the hex radius to 20 based on court measurements.
- Use hollow outlines for hexes with fewer than eight shots because gray could be confused with league-average performance.
- Use the 98th percentile as the hex size cap after comparing the 90th, 95th, and 98th percentiles and the maximum.

During browser testing, I noticed that the difference column was being cut off. I requested a fix.

I also changed the table colors to blue and red to match the heatmap because green was already used for made shots.

### Step 10 – Zone Highlight

**Prompt:** [Paste original prompt]

**What happened:**

The original highlighting rule required a strict majority of shots in a hex to belong to a zone.

This meant that hexes with a 50/50 split could not be highlighted by either zone.

We changed the rule so that a zone can highlight a hex as long as no other zone has more shots.

## 6. Where the AI Was Wrong

| Issue | AI Mistake | Correction |
|---|---|---|
| League data | Assumed one request could return the entire league | Used individual team requests |
| Court boundaries | Included three incorrect boundary values in the spec | Fixed them using NBA labels |
| Half-court boundary | Used 422.5 in the spec | Changed it to 417.5 |
| Shot legend | Predicted 322/799 without checking | Verified the actual value of 374/799 |
| Hex threshold | Suggested reusing the zone threshold of 25 | Used a separate threshold of eight |

The biggest thing I learned was that AI-generated code and numbers can look correct without actually being correct. Testing against real data helped me find problems that I would not have noticed by reading the code alone.

The court classification improved from 99.61% to 100% agreement after checking the actual NBA labels.

## 7. Remaining Work

### Step 11 – Compare Mode

**Prompt:** TBD

**What happened:** TBD

**Design decisions:** TBD

**Issues and fixes:** TBD

### Step 12 – Bug Hunt

**Prompt:** TBD

**Bugs found:** TBD

**Fixes:** TBD

**Testing results:** TBD

### Step 13 – README

**Prompt:** TBD

**What happened:** TBD

### Final Reflection

To be completed after finishing the project.
```

**Commits:** none at the time. Saved as `prompt_log.md` under #22, committed as "Prompt log draft" (#26).

---

## #22: Save the draft

```text
yes update prompt_log.md
```

**Commits:** none at the time. `prompt_log.md` was committed as "Prompt log draft" (#26).

---

## #23: Open the draft

```text
open prompt_log.md in vs code
```

**Commits:** none.

---

## #24: Compare mode (step 13)

```text
Step 13: compare mode per SPEC §6. Checkbox reveals a player B picker and
a second court panel. Both share the view toggle, slider, season type, and
color/size scales (so colors are comparable). Table becomes Zone, A PPS,
B PPS, Lg PPS with the better PPS bolded; apply the low-sample rule to each
player. Fetch both with Promise.all under one stale-response guard.
Highlight a zone on both courts at once. Show me before committing.
```

**Commits:** `63fdc3c` Compare mode (step 13) (after #25)

---

## #25: Commit compare mode

```text
Checked all 5 cases plus Curry vs Curry and Gobert vs Curry. Agree with
both decisions (bold follows the low-sample + dead-zone rules).
Note in the table footer that hex size in compare mode = raw shot volume,
so the higher-volume player's hexes look larger. Add it to SPEC §9 known
limitations too. Commit as "Compare mode (step 13)", push, confirm CI
and Render.
```

**Commits:** `63fdc3c` Compare mode (step 13)

---

## #26: Restore this log, commit logs, QA bug hunt

```text
Yes: restore the original verbatim raw prompt list to prompt_log_raw.md,
now including every prompt since then too (compare mode etc.). Don't touch
prompt_log.md; that's my draft. Then commit both files separately:
"Raw prompt log (verbatim)" and "Prompt log draft" and push.

Then the bug hunt: act as a QA tester. List every way a user could break
this app (picker: typed names not in the list, partial names, empty input;
rapid switching; compare with the same player twice; 0-shot players in
both modes; API down; Render cold start; narrow mobile width; keyboard-only;
browser back/refresh losing state). Don't fix anything. Rank by severity
with a one-line repro for each.
```

**Commits:** "Raw prompt log (verbatim)" (this file) and "Prompt log draft". The hashes are in `git log`, since a file can't contain its own commit hash.

---

## Commit index

| Commit | Message | Prompt |
|---|---|---|
| `e31c343` | Project skeleton, requirements, and nba_api spike script | #5 |
| `c679fa7` | SPEC: switch to per-team fetch after spike; add spike findings | #6 |
| `476405d` | ETL: fetch all teams into shots.db | #7 |
| `65a3d56` | analysis.py: hand-written zone classifier; fixed 4 boundaries via agreement test (99.61% → 100%) | my commit (amend of `6368276`), during #8 |
| `e3427d4` | Zone tests, agreement script, and SPEC boundary corrections | #8 → #9 |
| `3b0ec56` | CI: run pytest on every push (flask + pytest only) | #9 |
| `0beeaf8` | Populate my_zone with classify_zone; league_zone_avg by my_zone | #10 → #11 |
| `584b3a3` | API: db.py, app.py, and test_api.py | #10 → #11 |
| `8b52644` | Frontend step 8: court, dot chart, player picker, season toggle | #12 → #13 |
| `ddaa6e7` | Render Blueprint: runtime python, plan free, gunicorn app:app | #13 |
| `38014f7` | README: title, description, and live URL | #14 |
| `7fc4a24` | Zone table (step 10): PPS vs league by zone, low-sample rule | #15, #16 → #17 |
| `5b76c84` | SPEC §12: backcourt heave finding and decision | #16 → #17 |
| `c356f1d` | expectedFg: hand-written per-hex expected FG% | my commit, after #17 |
| `e384cb0` | Hexbin (step 11): drawHexbin, view toggle, min-shots slider | #17, #18 → #19 |
| `57cf300` | Zone highlight (step 12) | #19 → #20 |
| `63fdc3c` | Compare mode (step 13) | #24 → #25 |
| (see `git log`) | Raw prompt log (verbatim) | #26 |
| (see `git log`) | Prompt log draft | #22 → #26 |
