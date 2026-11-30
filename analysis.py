"""Court-zone classification and shooting efficiency.

Coordinates are NBA.com LOC_X / LOC_Y: tenths of a foot, hoop at (0, 0),
negative x = left corner (verified in spike, see SPEC §12).
"""
import math

# Court geometry in tenths of a foot
RESTRICTED_RADIUS = 40
PAINT_HALF_WIDTH = 80
FT_LINE_Y = 138
CORNER_X = 220
CORNER_MAX_Y = 87.5
ARC_RADIUS = 237.5
HALF_COURT_Y = 417.5

# Same strings as NBA's SHOT_ZONE_BASIC
ZONES = [
    "Restricted Area", "In The Paint (Non-RA)", "Mid-Range",
    "Left Corner 3", "Right Corner 3", "Above the Break 3", "Backcourt",
]


def classify_zone(x, y):
    """Return the NBA zone name for a shot at (x, y)."""
    d = math.hypot(x, y)

    if y > HALF_COURT_Y:
        return "Backcourt"
    if abs(x) >= CORNER_X and y <= CORNER_MAX_Y:
        return "Left Corner 3" if x < 0 else "Right Corner 3"
    if d >= ARC_RADIUS:
        return "Above the Break 3"
    if d < RESTRICTED_RADIUS:
        return "Restricted Area"
    if abs(x) <= PAINT_HALF_WIDTH and y <= FT_LINE_Y:
        return "In The Paint (Non-RA)"
    return "Mid-Range"


def pps(shots):
    """Return points per shot, or None if there are no attempts."""
    total_points = 0
    attempts = 0

    for shot in shots:
        total_points += shot["made"] * shot["points"]
        attempts += 1

    return total_points / attempts if attempts else None
