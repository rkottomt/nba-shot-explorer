// Shot marks drawn under the court lines: dots (one per shot) or hexbins.
import { x, y } from "./court.js";
import { expectedFg } from "./stats.js";
import { HEX_RADIUS, FG_DIFF_CLAMP, SIZE_CAP_PERCENTILE, ZONE_COLOR_VAR } from "./constants.js";

const d3 = window.d3;
const DOT_RADIUS = 3;

/**
 * Draw one circle per shot into `layer` (a <g>), replacing any previous dots.
 * Backcourt shots are skipped: they're beyond half court, outside the drawing.
 * Returns counts for the legend.
 */
export function drawDots(layer, shots) {
  layer.selectAll("path.hex").remove();                  // leaving hexbin mode
  const visible = shots.filter((s) => s.zone !== "Backcourt");

  // Misses first, makes last, so filled makes sit on top where dots overlap.
  const ordered = [...visible].sort((a, b) => a.made - b.made);

  layer
    .selectAll("circle.shot")
    .data(ordered)
    .join("circle")
    .attr("class", (d) => (d.made ? "shot made" : "shot missed"))
    .attr("cx", (d) => x(d.x))
    .attr("cy", (d) => y(d.y))
    .attr("r", DOT_RADIUS);

  return {
    made: shots.filter((s) => s.made).length,
    attempts: shots.length,
    hiddenBackcourt: shots.length - visible.length,
  };
}

/** Remove every shot mark (dots and hexes). */
export function clearDots(layer) {
  layer.selectAll("circle.shot, path.hex").remove();
}

// ---------- hexbin ----------

// Bins shots by their SVG position. Because the SVG uses 1 unit = 1 NBA unit,
// HEX_RADIUS is directly in tenths of a foot.
const hexbin = d3.hexbin().x((s) => x(s.x)).y((s) => y(s.y)).radius(HEX_RADIUS);

/**
 * Diverging color for "FG% minus expected FG%": red (below) → gray → blue (above),
 * clamped at ±FG_DIFF_CLAMP. Colors come from CSS variables, so dark mode works.
 */
export function diffColorScale() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return d3.scaleDiverging()
    .domain([-FG_DIFF_CLAMP, 0, FG_DIFF_CLAMP])
    .interpolator(d3.piecewise(d3.interpolateLab, [v("--div-below"), v("--div-mid"), v("--div-above")]))
    .clamp(true);
}

/**
 * Bin one player's shots into hexes and score each hex. Pure data, no drawing:
 * main.js bins BOTH players first so it can give them one shared size scale.
 * - bin.diff    = actual FG% − expectedFg(hex shots)
 * - bin.colored = enough shots (>= minShots) to show that diff as a color
 * - bin.leaders = zone(s) owning the hex, for highlighting
 */
export function binShots(shots, leagueFg, minShots) {
  const visible = shots.filter((s) => s.zone !== "Backcourt");
  const bins = hexbin(visible);                           // arrays of shots, with .x/.y centers
  bins.hiddenBackcourt = shots.length - visible.length;

  for (const bin of bins) {
    bin.makes = d3.sum(bin, (s) => s.made);
    bin.actual = bin.makes / bin.length;
    bin.expected = expectedFg(bin, leagueFg);
    bin.diff = bin.expected == null ? null : bin.actual - bin.expected;
    bin.colored = bin.length >= minShots && bin.diff != null;
    bin.minShots = minShots;                              // for the tooltip text

    // Which zone(s) own this hex, for highlighting: every zone with the top shot
    // count. Usually that's the single majority zone; an exact tie (e.g. 3 RA +
    // 3 paint) lists both, so the hex lights up for either and is never orphaned.
    bin.zoneCounts = d3.rollups(bin, (v) => v.length, (s) => s.zone).sort((a, b) => b[1] - a[1]);
    bin.leaders = bin.zoneCounts.filter(([, n]) => n === bin.zoneCounts[0][1]).map(([z]) => z);
  }

  return bins;
}

/**
 * Top of the hex size scale, from one or more players' bins pooled together.
 * It's the SIZE_CAP_PERCENTILE hex, not the max: otherwise one huge rim hex would
 * shrink every other hex. Pooling in compare mode means a 20-shot hex is drawn
 * the same size on both courts.
 */
export function hexSizeMax(binLists) {
  const counts = binLists.flat().map((b) => b.length).sort(d3.ascending);
  return Math.max(1, d3.quantile(counts, SIZE_CAP_PERCENTILE) ?? 1);
}

/**
 * Draw scored bins (from binShots) into `layer`, replacing any dots.
 * - size  = number of shots in the hex (sqrt scale, so AREA tracks volume),
 *           shared across courts via sizeMax
 * - color = bin.diff on the fixed diverging scale, only if bin.colored;
 *           other hexes are faint dashed outlines (volume, no verdict).
 */
export function drawHexbin(layer, bins, sizeMax) {
  layer.selectAll("circle.shot").remove();               // leaving dots mode
  const size = d3.scaleSqrt().domain([0, sizeMax]).range([0, HEX_RADIUS]).clamp(true);
  const color = diffColorScale();

  // Hollow low-sample hexes first, so filled hexes draw on top.
  const ordered = [...bins].sort((a, b) => a.colored - b.colored);
  layer
    .selectAll("path.hex")
    .data(ordered)
    .join("path")
    .attr("class", (b) => (b.colored ? "hex" : "hex low"))
    .attr("transform", (b) => `translate(${b.x},${b.y})`)
    .attr("d", (b) => hexbin.hexagon(size(b.length)))
    .style("fill", (b) => (b.colored ? color(b.diff) : null));

  return {
    hexes: bins.length,
    colored: bins.filter((b) => b.colored).length,
    hiddenBackcourt: bins.hiddenBackcourt,
  };
}

/** Text for the hover tooltip on one hex. */
export function describeHex(b) {
  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const head = `${b.length} shot${b.length === 1 ? "" : "s"} · ${b.makes} made (${pct(b.actual)})`;
  // Straddling hexes list their zones, e.g. "Restricted Area 30 · In The Paint (Non-RA) 18".
  const zones = b.zoneCounts.length > 1
    ? `<br>${b.zoneCounts.map(([z, n]) => `${z} ${n}`).join(" · ")}`
    : `<br>${b.zoneCounts[0][0]}`;
  if (!b.colored) return `${head}${zones}<br>&lt; ${b.minShots} shots: not colored`;
  const pts = (b.diff * 100).toFixed(1);
  return `${head}${zones}<br>Expected ${pct(b.expected)} · ${b.diff >= 0 ? "+" : ""}${pts} pts vs league`;
}

// ---------- zone highlight ----------

/**
 * Highlight one zone's marks (or clear with zone = null). Works for both modes:
 * - dots in the zone take the zone color (filled = made, outline = missed, as before)
 * - hexes owned by the zone (see bin.leaders) get a thick zone-colored outline,
 *   keeping their FG% fill
 * - everything else is dimmed.
 * Only CSS classes change, so style.css handles the colors and the 200ms fade.
 */
export function applyHighlight(layer, zone) {
  layer
    .classed("has-highlight", zone != null)
    .style("--hl", zone ? `var(${ZONE_COLOR_VAR[zone]})` : null);   // inherited by every mark
  layer.selectAll("circle.shot").classed("in-zone", (d) => zone != null && d.zone === zone);
  layer.selectAll("path.hex").classed("in-zone", (b) => zone != null && b.leaders.includes(zone));
}

/** Text for the hover tooltip on one shot. */
export function describeShot(d) {
  const feet = Math.round(Math.hypot(d.x, d.y) / 10);
  return `${d.made ? "Made" : "Missed"} ${d.points}PT · ${feet} ft<br>${d.zone}`;
}
