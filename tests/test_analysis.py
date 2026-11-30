"""Tests for analysis.py.

Boundary points come from two sources:
- court geometry: hoop at (0, 0), baseline at y = -52.5 (the hoop is 5.25 ft in),
  units are tenths of a foot;
- the real data in shots.db, where NBA's labels show exactly which side of
  each line a borderline coordinate falls on (see SPEC §12).
"""
import sqlite3
from collections import Counter
from pathlib import Path

import pytest

from analysis import classify_zone, pps

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "shots.db"

RA, PAINT, MID = "Restricted Area", "In The Paint (Non-RA)", "Mid-Range"
LC3, RC3, ATB3, BACK = "Left Corner 3", "Right Corner 3", "Above the Break 3", "Backcourt"


# ---------- classify_zone: one point per zone ----------

@pytest.mark.parametrize("x, y, expected", [
    (0, 0, RA),            # the hoop
    (0, 100, PAINT),       # middle of the lane
    (150, 50, MID),        # baseline, outside the lane
    (-230, 0, LC3),
    (230, 0, RC3),
    (0, 250, ATB3),        # top of the key
    (0, 500, BACK),
])
def test_one_point_per_zone(x, y, expected):
    assert classify_zone(x, y) == expected


# ---------- classify_zone: boundaries ----------

@pytest.mark.parametrize("x, y, expected", [
    # Restricted area: 4 ft arc, EXCLUSIVE: d < 40. NBA's farthest RA shot is at
    # d ≈ 39.96, and 26 shots at exactly (0, 40) are labeled paint.
    (0, 39, RA),
    (0, 40, PAINT),
    (28, 28, RA),          # diagonal, d ≈ 39.6
    (0, 41, PAINT),
    # Paint sides: 16 ft lane → |x| ≤ 80 inclusive (NBA labels x = ±80 as paint)
    (80, 100, PAINT),
    (-80, 100, PAINT),
    (81, 100, MID),
    (-81, 100, MID),
    # Free-throw line: NBA labels y = 138 paint and y = 139 mid-range
    (0, 138, PAINT),
    (0, 139, MID),
    # Arc: 23 ft 9 in = 237.5 (NBA: max mid-range d ≈ 237.497, min above-break d ≈ 237.54)
    (0, 237, MID),
    (0, 238, ATB3),
    (168, 168, ATB3),      # diagonal, d ≈ 237.6
    (167, 168, MID),       # diagonal, d ≈ 236.9
    # Half court: 47 ft from baseline → y = 470 - 52.5 = 417.5
    (0, 417, ATB3),
    (0, 418, BACK),
])
def test_boundaries(x, y, expected):
    assert classify_zone(x, y) == expected


# ---------- classify_zone: corners, both sides ----------

@pytest.mark.parametrize("x, y, expected", [
    # 22 ft corner line; NBA's corner shots have |x| ≥ 221
    (-221, 0, LC3),
    (221, 0, RC3),
    (-249, -40, LC3),      # deep in the corner, behind the hoop
    (249, -40, RC3),
    # Corner ends 14 ft up from the baseline: y = 140 - 52.5 = 87.5.
    # NBA's highest corner shot is y = 87; above that it's above-the-break.
    (-230, 87, LC3),
    (230, 87, RC3),
    (-230, 88, ATB3),
    (230, 88, ATB3),
    # Inside the corner line is a long two, on either side
    (-219, 0, MID),
    (219, 0, MID),
])
def test_corners(x, y, expected):
    assert classify_zone(x, y) == expected


def test_left_is_negative_x():
    """Spike finding (SPEC §12): Left Corner 3 has negative LOC_X."""
    assert classify_zone(-230, 0) == LC3
    assert classify_zone(230, 0) == RC3


# ---------- pps ----------

def test_pps_empty_list_is_none():
    assert pps([]) is None


def test_pps_empty_generator_is_none():
    assert pps(s for s in []) is None


def test_pps_normal():
    shots = [
        {"made": 1, "points": 3},
        {"made": 0, "points": 3},
        {"made": 1, "points": 2},
        {"made": 0, "points": 2},
    ]
    assert pps(shots) == pytest.approx(5 / 4)


def test_pps_all_misses_is_zero_not_none():
    assert pps([{"made": 0, "points": 3}]) == 0


def test_pps_single_make():
    assert pps([{"made": 1, "points": 3}]) == 3


# ---------- agreement with NBA over the real data ----------

@pytest.mark.skipif(not DB_PATH.exists(), reason="data/shots.db not built")
def test_zone_agreement_with_nba():
    conn = sqlite3.connect(f"{DB_PATH.as_uri()}?mode=ro", uri=True)  # as_uri() escapes the "#" in our folder name
    rows = conn.execute("SELECT loc_x, loc_y, zone_nba FROM shots").fetchall()
    conn.close()

    mismatches = Counter(
        (classify_zone(x, y), nba) for x, y, nba in rows if classify_zone(x, y) != nba
    )
    agreement = 1 - sum(mismatches.values()) / len(rows)
    assert agreement >= 0.999, (
        f"agreement {agreement:.3%}; top (mine, nba) mismatches: {mismatches.most_common(5)}"
    )
