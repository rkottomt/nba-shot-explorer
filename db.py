"""Read-only access to data/shots.db: one connection per request, one function per query.

All zone values come from shots.my_zone (my analysis.classify_zone).
zone_nba is never read here; it exists only for the agreement test.
"""
import sqlite3
from pathlib import Path

from flask import g

DB_PATH = Path(__file__).resolve().parent / "data" / "shots.db"

# as_uri() percent-encodes the path ("#" -> "%23"). Without it, a folder name
# containing "#" cuts the URI short and SQLite opens the wrong file.
# mode=ro: the app can never modify the database.
DB_URI = f"{DB_PATH.as_uri()}?mode=ro"


def get_db() -> sqlite3.Connection:
    """Return this request's connection, opening it on first use."""
    if "db" not in g:
        g.db = sqlite3.connect(DB_URI, uri=True)
        g.db.row_factory = sqlite3.Row   # rows behave like dicts: row["made"]
    return g.db


def close_db(exc=None) -> None:
    """Close this request's connection (registered as a teardown in app.py)."""
    db = g.pop("db", None)
    if db is not None:
        db.close()


# ---------- queries ----------

def list_seasons() -> list[str]:
    rows = get_db().execute("SELECT DISTINCT season FROM shots ORDER BY season DESC")
    return [r["season"] for r in rows]


def get_player(player_id: int):
    """Return the player row, or None if the id is unknown."""
    return get_db().execute(
        "SELECT player_id, name FROM players WHERE player_id = ?", (player_id,)
    ).fetchone()


def list_players(season: str, season_type: str):
    """Players with at least one shot in this season/season type, sorted by name."""
    return get_db().execute("""
        SELECT p.player_id, p.name, COUNT(*) AS attempts
        FROM shots s JOIN players p ON p.player_id = s.player_id
        WHERE s.season = ? AND s.season_type = ?
        GROUP BY p.player_id
        ORDER BY p.name
    """, (season, season_type)).fetchall()


def get_shots(player_id: int, season: str, season_type: str):
    """Every shot for one player; empty list if they have none."""
    return get_db().execute("""
        SELECT loc_x, loc_y, made, my_zone, points
        FROM shots
        WHERE player_id = ? AND season = ? AND season_type = ?
        ORDER BY game_date, game_id, game_event_id
    """, (player_id, season, season_type)).fetchall()


def get_league_zone_avg(season: str, season_type: str):
    """Precomputed league rows (zone, attempts, makes, points, fg_pct, pps)."""
    return get_db().execute("""
        SELECT zone, attempts, makes, points, fg_pct, pps
        FROM league_zone_avg
        WHERE season = ? AND season_type = ?
    """, (season, season_type)).fetchall()
