"""API tests using Flask's test client against the real (read-only) data/shots.db."""
import pytest

import analysis
from app import app
from db import DB_PATH

pytestmark = pytest.mark.skipif(not DB_PATH.exists(), reason="data/shots.db not built")

CURRY = 201939          # 799 regular-season shots; Warriors missed the playoffs → 0 playoff shots
UNKNOWN_ID = 999999999


@pytest.fixture
def client():
    return app.test_client()


# ---------- happy paths + JSON shape ----------

def test_meta(client):
    r = client.get("/api/meta")
    assert r.status_code == 200
    body = r.get_json()
    assert set(body) == {"seasons", "season_types", "default"}
    assert "2025-26" in body["seasons"]
    assert body["season_types"] == ["regular", "playoffs"]
    assert body["default"] == {"season": "2025-26", "season_type": "regular"}


def test_players(client):
    r = client.get("/api/players?season=2025-26&season_type=regular")
    assert r.status_code == 200
    players = r.get_json()["players"]
    assert len(players) > 400
    assert set(players[0]) == {"id", "name", "attempts"}
    names = [p["name"] for p in players]
    assert names == sorted(names)
    curry = next(p for p in players if p["id"] == CURRY)
    assert curry["attempts"] == 799


def test_shots(client):
    r = client.get(f"/api/shots?player_id={CURRY}&season=2025-26&season_type=regular")
    assert r.status_code == 200
    body = r.get_json()
    assert set(body) == {"player", "season", "season_type", "shots", "league_fg_by_zone"}
    assert body["player"] == {"id": CURRY, "name": "Stephen Curry"}
    assert len(body["shots"]) == 799
    assert set(body["shots"][0]) == {"x", "y", "made", "zone", "points"}
    assert set(body["league_fg_by_zone"]) == set(analysis.ZONES)


def test_shots_zone_is_my_zone(client):
    """The API's zone must equal classify_zone(x, y), i.e. my_zone, not NBA's."""
    shots = client.get(f"/api/shots?player_id={CURRY}").get_json()["shots"]
    assert all(s["zone"] == analysis.classify_zone(s["x"], s["y"]) for s in shots)


def test_shots_defaults_to_regular_season(client):
    r = client.get(f"/api/shots?player_id={CURRY}")
    assert r.status_code == 200
    assert r.get_json()["season_type"] == "regular"
    assert len(r.get_json()["shots"]) == 799


def test_zones(client):
    r = client.get(f"/api/zones?player_id={CURRY}&season_type=regular")
    assert r.status_code == 200
    body = r.get_json()
    assert set(body) == {"player", "zones", "totals"}
    assert [z["zone"] for z in body["zones"]] == analysis.ZONES      # all 7, court order
    assert set(body["zones"][0]) == {
        "zone", "attempts", "makes", "fg_pct", "pps", "league_pps", "pps_diff"}
    assert set(body["totals"]) == {"attempts", "makes", "pps", "league_pps"}
    assert body["totals"]["attempts"] == 799
    assert sum(z["attempts"] for z in body["zones"]) == 799


@pytest.mark.parametrize("player_id, season_type", [
    (CURRY, "regular"),
    (CURRY, "playoffs"),          # 0 shots: sums must still match (0 == 0)
    (1628983, "playoffs"),        # Shai Gilgeous-Alexander, a playoff player
])
def test_zone_attempts_sum_to_shot_count(client, player_id, season_type):
    """The table and the chart must describe the same shots."""
    q = f"player_id={player_id}&season_type={season_type}"
    shots = client.get(f"/api/shots?{q}").get_json()["shots"]
    zones = client.get(f"/api/zones?{q}").get_json()
    assert sum(z["attempts"] for z in zones["zones"]) == len(shots)
    assert zones["totals"]["attempts"] == len(shots)
    assert sum(z["makes"] for z in zones["zones"]) == sum(s["made"] for s in shots)


def test_zones_pps_matches_analysis_pps(client):
    """Each zone's pps equals analysis.pps() over that zone's shots from /api/shots."""
    shots = client.get(f"/api/shots?player_id={CURRY}").get_json()["shots"]
    zones = client.get(f"/api/zones?player_id={CURRY}").get_json()["zones"]
    for z in zones:
        expected = analysis.pps([s for s in shots if s["zone"] == z["zone"]])
        assert z["pps"] == (None if expected is None else round(expected, 3))


# ---------- empty shots ----------

def test_shots_empty_for_player_without_playoff_shots(client):
    r = client.get(f"/api/shots?player_id={CURRY}&season_type=playoffs")
    assert r.status_code == 200
    assert r.get_json()["shots"] == []


def test_zones_empty_player_has_zero_attempts_and_nulls(client):
    body = client.get(f"/api/zones?player_id={CURRY}&season_type=playoffs").get_json()
    assert len(body["zones"]) == 7
    for z in body["zones"]:
        assert z["attempts"] == 0
        assert z["fg_pct"] is None and z["pps"] is None and z["pps_diff"] is None
        assert z["league_pps"] is not None                 # league still has a value
    assert body["totals"]["attempts"] == 0 and body["totals"]["pps"] is None


# ---------- 400s ----------

@pytest.mark.parametrize("url", [
    "/api/players?season_type=preseason",
    f"/api/shots?player_id={CURRY}&season_type=preseason",
    f"/api/zones?player_id={CURRY}&season_type=preseason",
])
def test_bad_season_type_is_400(client, url):
    r = client.get(url)
    assert r.status_code == 400
    assert "error" in r.get_json()


@pytest.mark.parametrize("url", [
    "/api/players?season=1999-00",
    f"/api/shots?player_id={CURRY}&season=1999-00",
])
def test_bad_season_is_400(client, url):
    r = client.get(url)
    assert r.status_code == 400
    assert "error" in r.get_json()


@pytest.mark.parametrize("url", [
    "/api/shots",                       # missing player_id
    "/api/shots?player_id=steph",       # not an integer
    "/api/zones",
])
def test_bad_player_id_is_400(client, url):
    r = client.get(url)
    assert r.status_code == 400
    assert "error" in r.get_json()


# ---------- 404 ----------

@pytest.mark.parametrize("endpoint", ["shots", "zones"])
def test_unknown_player_is_404(client, endpoint):
    r = client.get(f"/api/{endpoint}?player_id={UNKNOWN_ID}")
    assert r.status_code == 404
    assert "error" in r.get_json()


# ---------- frontend ----------

def test_index_served(client):
    r = client.get("/")
    assert r.status_code == 200
    assert b"NBA Shot Chart Explorer" in r.data


@pytest.mark.parametrize("path", ["/css/style.css", "/js/main.js", "/js/court.js", "/js/stats.js", "/js/constants.js"])
def test_static_files_served(client, path):
    assert client.get(path).status_code == 200
