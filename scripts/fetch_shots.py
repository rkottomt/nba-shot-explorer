"""ETL: fetch every team's shots from nba_api into data/shots.db.

Run from anywhere:  .venv/bin/python scripts/fetch_shots.py

- 30 teams x 2 season types = 60 requests, 1s apart, one retry each.
- Each team's response is cached as a CSV in data/raw/. If the cache file
  exists the request is skipped, so a crash halfway costs nothing.
- Inserts use INSERT OR IGNORE, so re-running never creates duplicates.
- At the end, every shot's my_zone is (re)computed with analysis.classify_zone,
  and league_zone_avg is rebuilt from scratch, grouped by my_zone.
"""
import sqlite3
import sys
import time
from itertools import groupby
from pathlib import Path

import pandas as pd
from nba_api.stats.endpoints import shotchartdetail
from nba_api.stats.static import teams

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))           # so "import analysis" finds the project-root file
import analysis                         # noqa: E402

SEASON = "2025-26"
SEASON_TYPES = {"regular": "Regular Season", "playoffs": "Playoffs"}  # our name -> NBA's name
SLEEP_SECONDS = 1

RAW_DIR = ROOT / "data" / "raw"
DB_PATH = ROOT / "data" / "shots.db"
SCHEMA_PATH = ROOT / "schema.sql"


def fetch_team(team_id: int, nba_season_type: str) -> pd.DataFrame:
    """One ShotChartDetail request for one team; returns the Shot_Chart_Detail table."""
    response = shotchartdetail.ShotChartDetail(
        team_id=team_id,
        player_id=0,                        # 0 = every player on that team
        season_nullable=SEASON,
        season_type_all_star=nba_season_type,
        context_measure_simple="FGA",       # all attempts (default "PTS" = makes only)
        timeout=120,
    )
    return response.get_data_frames()[0]    # [0] = shots, [1] = league averages (unused)


def load_team(team_id: int, season_type: str) -> pd.DataFrame:
    """Return one team's raw shots, from the cache if present, otherwise from NBA.com.

    Raises if both the request and its single retry fail.
    """
    cache = RAW_DIR / f"{SEASON}_{season_type}_{team_id}.csv"
    if cache.exists():
        # dtype=str for GAME_ID: without it pandas reads "0022500002" as the
        # number 22500002 and drops the leading zeros.
        return pd.read_csv(cache, dtype={"GAME_ID": str})

    for attempt in (1, 2):                  # first try + one retry
        try:
            df = fetch_team(team_id, SEASON_TYPES[season_type])
            break
        except Exception as e:
            print(f"    attempt {attempt} failed: {type(e).__name__}: {e}")
            if attempt == 2:
                raise
            time.sleep(SLEEP_SECONDS * 5)   # back off a little before the retry
    time.sleep(SLEEP_SECONDS)               # be polite between requests

    # Only successful responses are cached; a failed team is retried on the next run.
    # An empty DataFrame (team missed the playoffs) is still cached, header only.
    df.to_csv(cache, index=False)
    return df


def clean(raw: pd.DataFrame, season_type: str) -> pd.DataFrame:
    """Turn NBA's 24 raw columns into the columns of our shots table."""
    df = pd.DataFrame({
        "game_id": raw["GAME_ID"].astype(str),
        "game_event_id": raw["GAME_EVENT_ID"].astype(int),
        "player_id": raw["PLAYER_ID"].astype(int),
        "season": SEASON,                                 # a scalar is repeated for every row
        "season_type": season_type,
        # "20251021" -> datetime -> "2025-10-21"
        "game_date": pd.to_datetime(raw["GAME_DATE"].astype(str), format="%Y%m%d").dt.strftime("%Y-%m-%d"),
        "loc_x": raw["LOC_X"].astype(int),
        "loc_y": raw["LOC_Y"].astype(int),
        "distance_ft": raw["SHOT_DISTANCE"].astype(int),
        "zone_nba": raw["SHOT_ZONE_BASIC"],
        # "3PT Field Goal" -> 3, "2PT Field Goal" -> 2 (anything else would become NaN and fail below)
        "points": raw["SHOT_TYPE"].map({"2PT Field Goal": 2, "3PT Field Goal": 3}),
        "made": raw["SHOT_MADE_FLAG"].astype(int),
    })
    if df["points"].isna().any():
        raise ValueError(f"unexpected SHOT_TYPE values: {raw['SHOT_TYPE'].unique()}")
    df["points"] = df["points"].astype(int)
    return df


def save(conn: sqlite3.Connection, raw: pd.DataFrame, shots: pd.DataFrame) -> None:
    """Insert players and shots; duplicates are silently skipped."""
    # One row per player: a traded player appears in two teams' responses.
    players = raw[["PLAYER_ID", "PLAYER_NAME"]].drop_duplicates("PLAYER_ID")
    conn.executemany(
        "INSERT OR IGNORE INTO players (player_id, name) VALUES (?, ?)",
        players.itertuples(index=False, name=None),       # each row as a plain tuple
    )
    cols = list(shots.columns)
    conn.executemany(
        f"INSERT OR IGNORE INTO shots ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})",
        shots.itertuples(index=False, name=None),
    )


def fill_my_zone(conn: sqlite3.Connection) -> None:
    """Set my_zone = analysis.classify_zone(loc_x, loc_y) for every shot.

    Recomputed on every run, so a change to classify_zone() takes effect on re-run.
    """
    rows = conn.execute("SELECT shot_id, loc_x, loc_y FROM shots").fetchall()
    conn.executemany(
        "UPDATE shots SET my_zone = ? WHERE shot_id = ?",
        [(analysis.classify_zone(x, y), shot_id) for shot_id, x, y in rows],
    )


def rebuild_league_zone_avg(conn: sqlite3.Connection) -> None:
    """Recompute league averages per (season, season_type, my_zone) using analysis.pps()."""
    conn.execute("DELETE FROM league_zone_avg")
    conn.row_factory = sqlite3.Row       # rows act like dicts: shot["made"], shot["points"]
    shots = conn.execute("""
        SELECT season, season_type, my_zone, made, points
        FROM shots
        ORDER BY season, season_type, my_zone   -- groupby needs sorted input
    """).fetchall()
    conn.row_factory = None

    rows = []
    for (season, season_type, zone), group in groupby(
        shots, key=lambda s: (s["season"], s["season_type"], s["my_zone"])
    ):
        group = list(group)
        attempts = len(group)
        makes = sum(s["made"] for s in group)
        points = sum(s["made"] * s["points"] for s in group)
        rows.append((season, season_type, zone, attempts, makes, points,
                     makes / attempts, analysis.pps(group)))
    conn.executemany("INSERT INTO league_zone_avg VALUES (?, ?, ?, ?, ?, ?, ?, ?)", rows)


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA_PATH.read_text())

    all_teams = sorted(teams.get_teams(), key=lambda t: t["abbreviation"])  # static list, no request
    failed = []

    for season_type in SEASON_TYPES:
        for team in all_teams:
            label = f"{season_type:8} {team['abbreviation']}"
            try:
                raw = load_team(team["id"], season_type)
            except Exception:
                print(f"  {label}: FAILED")
                failed.append(label)
                continue
            if raw.empty:                   # e.g. team missed the playoffs
                print(f"  {label}: 0 shots")
                continue
            save(conn, raw, clean(raw, season_type))
            conn.commit()                   # commit per team so a crash keeps progress
            print(f"  {label}: {len(raw)} shots")

    fill_my_zone(conn)
    rebuild_league_zone_avg(conn)
    conn.commit()

    print("\n=== summary ===")
    print("shots with my_zone NULL:", conn.execute("SELECT COUNT(*) FROM shots WHERE my_zone IS NULL").fetchone()[0])
    for st, n in conn.execute("SELECT season_type, COUNT(*) FROM shots GROUP BY season_type"):
        print(f"rows ({st}): {n}")
    print("unique players:", conn.execute("SELECT COUNT(*) FROM players").fetchone()[0])
    print("league_zone_avg rows:", conn.execute("SELECT COUNT(*) FROM league_zone_avg").fetchone()[0])
    print("failed teams:", failed or "none")
    conn.close()


if __name__ == "__main__":
    main()
