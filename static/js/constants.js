// Thresholds shared across the frontend, defined once.

// ---------- sample-size thresholds ----------
// Same principle, different unit: below N attempts a shooting percentage is too
// noisy to judge, so we show the volume but not the efficiency color.
//
//   MIN_SAMPLE     unit = attempts in a ZONE (zone table). Below it, the ± cell is
//                  faded and marked *. Zones are large (hundreds of ft²), so 25
//                  is reachable for most rotation players.
//   MIN_HEX_SHOTS  unit = attempts in one HEX (hexbin). Below it, the hex is drawn
//                  gray: its size still shows how often the player shoots there,
//                  but its color (FG% vs expected) is withheld. A hex is only
//                  ~10 ft², so the default is lower; the viewer can move it with
//                  a slider between MIN_HEX_SHOTS_RANGE[0] and [1].
export const MIN_SAMPLE = 25;
export const MIN_HEX_SHOTS = 8;
export const MIN_HEX_SHOTS_RANGE = [3, 20];

// ---------- hexbin geometry ----------
// Hex radius in NBA units (tenths of a foot; the SVG is 1 unit = 1 NBA unit).
// 20 = 2 ft: a hex ~3.5 ft across, ~10 ft², 14 across the court. Measured on
// 427 players (>= 100 FGA): the typical player has 62% of shots in hexes with
// >= 8 shots at r=20, vs 37% at r=12. r=25 reaches 72% but merges the 3-ft
// corner-three strip with long twos. (SPEC §7 / commit message has the table.)
export const HEX_RADIUS = 20;

// Hex size scale tops out at this percentile of the player's hex counts, so one
// huge rim hex can't shrink the rest (Curry: 3 of 31 colored hexes capped vs 16 at p90).
export const SIZE_CAP_PERCENTILE = 0.98;

// ---------- zone colors ----------
// One CSS variable per zone (light + dark steps in style.css). Used by the zone
// table swatches and the court highlight, so both always match.
// Both corner threes share violet: mirror images of the same shot on opposite
// sides of the court; the row label tells them apart. Green, orange and red are
// NOT used: they already mean made / missed / below league.
export const ZONE_COLOR_VAR = {
  "Restricted Area": "--zone-ra",
  "In The Paint (Non-RA)": "--zone-paint",
  "Mid-Range": "--zone-mid",
  "Left Corner 3": "--zone-corner",
  "Right Corner 3": "--zone-corner",
  "Above the Break 3": "--zone-atb",
  "Backcourt": "--zone-backcourt",
};

// ---------- color thresholds ----------
// Hexbin color: FG% minus expected FG%, clamped to ±10 percentage points.
export const FG_DIFF_CLAMP = 0.10;

// Differences smaller than this (in points per shot) are shown as neutral.
// 0.02 PPS is 1 point per 50 shots: less than a single make for most zone
// sample sizes, so coloring it would present noise as a real edge.
export const DEAD_ZONE = 0.02;
