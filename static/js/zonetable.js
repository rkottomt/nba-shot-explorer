// Zone breakdown table: one row per zone in court order, plus a Totals row.
// ± uses the same blue (above) / red (below) as the hexbin, so the two views agree.
import { DEAD_ZONE, MIN_SAMPLE } from "./constants.js";

// One color per zone, defined as CSS variables in style.css (with dark-mode steps),
// so the court highlight in step 12 can reuse the exact same colors.
// Both corner threes share violet: they're mirror images of the same shot, on
// opposite sides of the court, and the row label tells them apart. Green, orange
// and red are NOT used: they already mean made / missed / below league.
// (Blue is the "above league" pole in the hexbin but is also Restricted Area here;
// the two never appear together: zone colors are for rows / highlighting only.)
export const ZONE_COLOR_VAR = {
  "Restricted Area": "--zone-ra",
  "In The Paint (Non-RA)": "--zone-paint",
  "Mid-Range": "--zone-mid",
  "Left Corner 3": "--zone-corner",
  "Right Corner 3": "--zone-corner",
  "Above the Break 3": "--zone-atb",
  "Backcourt": "--zone-backcourt",
};

// Not shown as a row: NBA's data keeps made end-of-period heaves but almost no
// missed ones (17 of 20 buzzer heaves "made"), so Backcourt FG%/PPS are inflated.
// The API still returns it, and the Totals row still counts those shots.
const HIDDEN_ZONES = new Set(["Backcourt"]);

const DASH = "—";
const pct = (v) => (v == null ? DASH : `${(v * 100).toFixed(1)}%`);
const num = (v) => (v == null ? DASH : v.toFixed(3));

/** "above" | "below" | "even" | null (no data). */
export function diffClass(diff) {
  if (diff == null) return null;
  if (diff > DEAD_ZONE) return "above";
  if (diff < -DEAD_ZONE) return "below";
  return "even";
}

function diffCell(diff, attempts) {
  const cls = diffClass(diff);
  if (!attempts || cls == null) return `<td class="num">${DASH}</td>`;
  // The arrow and sign carry the meaning too, so it never relies on color alone.
  const arrow = { above: "▲", below: "▼", even: "" }[cls];
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
  const low = attempts < MIN_SAMPLE;
  const marker = low
    ? `<sup class="low-marker" title="Fewer than ${MIN_SAMPLE} attempts">*</sup>`
    : "";
  return `<td class="num diff ${cls}${low ? " low-sample" : ""}">` +
    `${arrow ? `<span class="arrow" aria-hidden="true">${arrow}</span> ` : ""}` +
    `${sign}${Math.abs(diff).toFixed(3)}${marker}</td>`;
}

function row(z) {
  const swatch = `<span class="zone-swatch" style="background: var(${ZONE_COLOR_VAR[z.zone]})"></span>`;
  return `
    <tr data-zone="${z.zone}">
      <th scope="row">${swatch}${z.zone}</th>
      <td class="num">${z.attempts}</td>
      <td class="num">${z.attempts ? pct(z.fg_pct) : DASH}</td>
      <td class="num">${z.attempts ? num(z.pps) : DASH}</td>
      <td class="num muted">${num(z.league_pps)}</td>
      ${diffCell(z.pps_diff, z.attempts)}
    </tr>`;
}

/** Render the /api/zones response into `container` (replaces its contents). */
export function renderZoneTable(container, data) {
  const t = data.totals;
  const totalFg = t.attempts ? t.makes / t.attempts : null;
  const totalDiff = t.pps != null && t.league_pps != null ? t.pps - t.league_pps : null;

  const shown = data.zones.filter((z) => !HIDDEN_ZONES.has(z.zone));
  const hiddenAttempts = data.zones
    .filter((z) => HIDDEN_ZONES.has(z.zone))
    .reduce((sum, z) => sum + z.attempts, 0);
  const anyLowSample = [...shown, t].some((z) => z.attempts > 0 && z.attempts < MIN_SAMPLE);

  container.innerHTML = `
    <table class="zone-table">
      <thead>
        <tr>
          <th scope="col">Zone</th>
          <th scope="col" class="num">FGA</th>
          <th scope="col" class="num">FG%</th>
          <th scope="col" class="num" title="Points per shot (field goals only)">PPS</th>
          <th scope="col" class="num" title="League PPS">Lg PPS</th>
          <th scope="col" class="num" title="PPS minus league PPS">±</th>
        </tr>
      </thead>
      <tbody>${shown.map(row).join("")}</tbody>
      <tfoot>
        <tr>
          <th scope="row">Totals</th>
          <td class="num">${t.attempts}</td>
          <td class="num">${pct(totalFg)}</td>
          <td class="num">${num(t.pps)}</td>
          <td class="num muted">${num(t.league_pps)}</td>
          ${diffCell(totalDiff, t.attempts)}
        </tr>
      </tfoot>
    </table>
    <ul class="table-notes">
      <li>PPS = field-goal points ÷ attempts (no free throws). ± is colored only beyond ±${DEAD_ZONE}.</li>
      ${anyLowSample ? `<li><span class="low-marker">*</span> Fewer than ${MIN_SAMPLE} attempts: ± is faded, treat it with caution.</li>` : ""}
      <li>Backcourt not listed: NBA's data keeps made end-of-quarter heaves but almost none of the misses,
        so its percentages are inflated.${hiddenAttempts ? ` Totals include ${hiddenAttempts} backcourt shot${hiddenAttempts === 1 ? "" : "s"}.` : ""}</li>
    </ul>`;
}
