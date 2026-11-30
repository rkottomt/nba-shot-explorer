"""Flask app: JSON API under /api/*, plus the static frontend at /.

Run locally:  .venv/bin/python -m flask --app app run --port 5001
On Render:    gunicorn app:app
"""
from flask import Flask, abort, jsonify, request
from werkzeug.exceptions import HTTPException

import analysis
import db

DEFAULT_SEASON = "2025-26"
SEASON_TYPES = ["regular", "playoffs"]

# static_url_path="" serves static/css/style.css at /css/style.css
app = Flask(__name__, static_folder="static", static_url_path="")
app.teardown_appcontext(db.close_db)


# ---------- helpers ----------

@app.errorhandler(HTTPException)
def json_error(e):
    """Return every error (400, 404, ...) as {"error": "..."} instead of an HTML page."""
    return jsonify(error=e.description), e.code


def season_params() -> tuple[str, str]:
    """Read and validate ?season= and ?season_type= (both optional)."""
    season = request.args.get("season", DEFAULT_SEASON)
    season_type = request.args.get("season_type", "regular")
    if season not in db.list_seasons():
        abort(400, f"unknown season '{season}'")
    if season_type not in SEASON_TYPES:
        abort(400, f"season_type must be one of {SEASON_TYPES}")
    return season, season_type


def player_param():
    """Read ?player_id=, returning the player row. 400 if missing/invalid, 404 if unknown."""
    raw = request.args.get("player_id")
    if raw is None:
        abort(400, "player_id is required")
    try:
        player_id = int(raw)
    except ValueError:
        abort(400, "player_id must be an integer")
    player = db.get_player(player_id)
    if player is None:
        abort(404, f"no player with id {player_id}")
    return player


def player_json(player) -> dict:
    return {"id": player["player_id"], "name": player["name"]}


def rnd(value, places=3):
    """Round for JSON, passing None through."""
    return None if value is None else round(value, places)


# ---------- routes ----------

@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/api/meta")
def meta():
    seasons = db.list_seasons()
    return jsonify(
        seasons=seasons,
        season_types=SEASON_TYPES,
        default={"season": DEFAULT_SEASON, "season_type": "regular"},
    )


@app.get("/api/players")
def players():
    season, season_type = season_params()
    rows = db.list_players(season, season_type)
    return jsonify(players=[
        {"id": r["player_id"], "name": r["name"], "attempts": r["attempts"]} for r in rows
    ])


@app.get("/api/shots")
def shots():
    season, season_type = season_params()
    player = player_param()
    rows = db.get_shots(player["player_id"], season, season_type)
    league = db.get_league_zone_avg(season, season_type)
    return jsonify(
        player=player_json(player),
        season=season,
        season_type=season_type,
        shots=[{"x": r["loc_x"], "y": r["loc_y"], "made": r["made"],
                "zone": r["my_zone"], "points": r["points"]} for r in rows],
        league_fg_by_zone={r["zone"]: rnd(r["fg_pct"]) for r in league},
    )


@app.get("/api/zones")
def zones():
    season, season_type = season_params()
    player = player_param()
    rows = db.get_shots(player["player_id"], season, season_type)
    league = {r["zone"]: r for r in db.get_league_zone_avg(season, season_type)}

    zone_rows = []
    for zone in analysis.ZONES:                       # fixed court order, all 7 zones
        zone_shots = [r for r in rows if r["my_zone"] == zone]
        attempts = len(zone_shots)
        makes = sum(r["made"] for r in zone_shots)
        pps = analysis.pps(zone_shots)                # None when attempts == 0
        league_pps = league[zone]["pps"] if zone in league else None
        zone_rows.append({
            "zone": zone,
            "attempts": attempts,
            "makes": makes,
            "fg_pct": rnd(makes / attempts) if attempts else None,
            "pps": rnd(pps),
            "league_pps": rnd(league_pps),
            "pps_diff": rnd(pps - league_pps) if pps is not None and league_pps is not None else None,
        })

    # League total PPS = all league points / all league attempts (same formula as analysis.pps,
    # applied to the precomputed per-zone sums instead of 200k+ individual shots).
    league_attempts = sum(r["attempts"] for r in league.values())
    league_points = sum(r["points"] for r in league.values())
    return jsonify(
        player=player_json(player),
        zones=zone_rows,
        totals={
            "attempts": len(rows),
            "makes": sum(r["made"] for r in rows),
            "pps": rnd(analysis.pps(rows)),
            "league_pps": rnd(league_points / league_attempts) if league_attempts else None,
        },
    )
