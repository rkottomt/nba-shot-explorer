// Half-court drawing + the shared x/y scales.
// Everything is drawn in NBA units (tenths of a foot): hoop at (0, 0),
// baseline at y = -52.5, half court at y = 417.5. Shots use the SAME scales,
// so dots and lines always line up.

const d3 = window.d3;

export const WIDTH = 500;     // 50 ft
export const HEIGHT = 470;    // 47 ft

// Hoop at the BOTTOM: larger y (farther from the hoop) maps to smaller SVG y.
export const x = d3.scaleLinear().domain([-250, 250]).range([0, WIDTH]);
export const y = d3.scaleLinear().domain([-52.5, 417.5]).range([HEIGHT, 0]);

const BASELINE_Y = -52.5;
const HALF_COURT_Y = 417.5;
const FT_LINE_Y = 137.5;      // 19 ft from the baseline
const CORNER_X = 220;         // 22 ft corner three
const ARC_R = 237.5;          // 23 ft 9 in arc

// The painted corner line runs straight up until it meets the 23'9" arc, at
// y = sqrt(237.5² - 220²) ≈ 89.48. That is NOT the same as NBA's zone boundary
// between "Corner 3" and "Above the Break 3", which is y = 87.5 (14 ft from the
// baseline; see analysis.py / SPEC §4). A shot at y = 88-89 near the sideline
// therefore sits beside the straight part of the line but is labeled
// Above the Break 3, which matches NBA's data. Zone rules aren't painted lines.
const CORNER_TOP_Y = Math.sqrt(ARC_R ** 2 - CORNER_X ** 2);   // ≈ 89.48

/** Points along a circle arc in NBA units. Angles in degrees, 0° = +x, 90° = toward half court. */
function arcPoints(cx, cy, r, fromDeg, toDeg, steps = 64) {
  return d3.range(steps + 1).map((i) => {
    const t = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  });
}

// Converts a list of [x, y] NBA points into an SVG path string.
const line = d3.line().x((p) => x(p[0])).y((p) => y(p[1]));

/** Draw all court lines into <svg>, inside a <g class="court">. Returns that group. */
export function drawCourt(svg) {
  const g = svg.append("g").attr("class", "court");
  const path = (points, cls = null) => g.append("path").attr("d", line(points)).attr("class", cls);

  // 1-2. Court outline; its top edge is the half-court line.
  path([[-250, BASELINE_Y], [250, BASELINE_Y], [250, HALF_COURT_Y], [-250, HALF_COURT_Y], [-250, BASELINE_Y]]);

  // 3. Center circle (6 ft radius): only the half on our side of half court.
  path(arcPoints(0, HALF_COURT_Y, 60, 180, 360));

  // 4. Rim (18 in diameter).
  g.append("circle").attr("cx", x(0)).attr("cy", y(0)).attr("r", x(7.5) - x(0));

  // 5. Backboard: 6 ft wide, 4 ft in from the baseline.
  path([[-30, -12.5], [30, -12.5]]);

  // 6. Paint: 16 ft wide, from the baseline to the free-throw line.
  path([[-80, BASELINE_Y], [-80, FT_LINE_Y], [80, FT_LINE_Y], [80, BASELINE_Y]]);

  // 7-8. Free-throw circle: solid half outside the lane, dashed half inside.
  path(arcPoints(0, FT_LINE_Y, 60, 0, 180));
  path(arcPoints(0, FT_LINE_Y, 60, 180, 360), "dashed");

  // 9-10. Restricted area: 4 ft arc, with short straight sides down to the backboard.
  path([[-40, -12.5], ...arcPoints(0, 0, 40, 180, 0), [40, -12.5]]);

  // 11-12. Three-point line: left corner up, across the arc, right corner down.
  const arcStart = (Math.atan2(CORNER_TOP_Y, CORNER_X) * 180) / Math.PI;   // ≈ 22.1°
  path([
    [-CORNER_X, BASELINE_Y],
    ...arcPoints(0, 0, ARC_R, 180 - arcStart, arcStart, 96),
    [CORNER_X, BASELINE_Y],
  ]);

  return g;
}
