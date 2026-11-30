// Shot marks drawn on top of the court. drawHexbin() comes in step 11.
import { x, y } from "./court.js";

const DOT_RADIUS = 3;

/**
 * Draw one circle per shot into `layer` (a <g>), replacing any previous dots.
 * Backcourt shots are skipped: they're beyond half court, outside the drawing.
 * Returns counts for the legend.
 */
export function drawDots(layer, shots) {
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

export function clearDots(layer) {
  layer.selectAll("circle.shot").remove();
}

/** Text for the hover tooltip on one shot. */
export function describeShot(d) {
  const feet = Math.round(Math.hypot(d.x, d.y) / 10);
  return `${d.made ? "Made" : "Missed"} ${d.points}PT · ${feet} ft<br>${d.zone}`;
}
