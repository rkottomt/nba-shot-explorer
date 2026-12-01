// Zone breakdown table: one row per zone in court order, plus a Totals row.
// ± uses the same blue (above) / red (below) as the hexbin, so the two views agree.
import { DEAD_ZONE, MIN_SAMPLE, ZONE_COLOR_VAR } from "./constants.js";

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
    <tr data-zone="${z.zone}" tabindex="0" aria-pressed="false"
        title="Click to highlight ${z.zone} on the court">
      <th scope="row">${swatch}${z.zone}</th>
      <td class="num">${z.attempts}</td>
      <td class="num col-fg">${z.attempts ? pct(z.fg_pct) : DASH}</td>
      <td class="num">${z.attempts ? num(z.pps) : DASH}</td>
      <td class="num muted">${num(z.league_pps)}</td>
      ${diffCell(z.pps_diff, z.attempts)}
    </tr>`;
}

// ---------- compare table ----------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * Which side to bold: "a" | "b" | null. Same rules as the ± column, so the
 * table never declares a winner on noise:
 * - both need >= MIN_SAMPLE attempts (low-sample: no verdict)
 * - the gap must exceed DEAD_ZONE (closer than 0.02 PPS: too close to call)
 */
export function betterSide(a, b) {
  if (a?.pps == null || b?.pps == null) return null;
  if (a.attempts < MIN_SAMPLE || b.attempts < MIN_SAMPLE) return null;
  if (Math.abs(a.pps - b.pps) <= DEAD_ZONE) return null;
  return a.pps > b.pps ? "a" : "b";
}

function ppsCell(z, isBetter) {
  if (!z?.attempts) return `<td class="num pps-cell" title="0 FGA">${DASH}</td>`;
  const low = z.attempts < MIN_SAMPLE;
  const cls = ["num", "pps-cell", low && "low-sample", isBetter && "better"].filter(Boolean).join(" ");
  const marker = low ? `<sup class="low-marker" title="Fewer than ${MIN_SAMPLE} attempts">*</sup>` : "";
  return `<td class="${cls}" title="${z.attempts} FGA">${num(z.pps)}${marker}</td>`;
}

/** Render two /api/zones responses side by side: Zone, A PPS, B PPS, Lg PPS. */
export function renderCompareTable(container, zonesA, zonesB, nameA, nameB) {
  const byZoneB = new Map(zonesB.zones.map((z) => [z.zone, z]));
  const shownA = zonesA.zones.filter((z) => !HIDDEN_ZONES.has(z.zone));
  const ta = zonesA.totals;
  const tb = zonesB.totals;
  const samePlayer = zonesA.player.id === zonesB.player.id;   // L5

  const rows = shownA.map((a) => {
    const b = byZoneB.get(a.zone);
    const better = betterSide(a, b);
    const swatch = `<span class="zone-swatch" style="background: var(${ZONE_COLOR_VAR[a.zone]})"></span>`;
    return `
      <tr data-zone="${a.zone}" tabindex="0" aria-pressed="false"
          title="Click to highlight ${a.zone} on both courts">
        <th scope="row">${swatch}${a.zone}</th>
        ${ppsCell(a, better === "a")}
        ${ppsCell(b, better === "b")}
        <td class="num muted">${num(a.league_pps)}</td>
      </tr>`;
  });

  const totalsBetter = betterSide(ta, tb);
  const hidden = (zs) => zs.zones.filter((z) => HIDDEN_ZONES.has(z.zone)).reduce((s, z) => s + z.attempts, 0);
  const hiddenA = hidden(zonesA);
  const hiddenB = hidden(zonesB);
  const anyLow = [...shownA, ...zonesB.zones.filter((z) => !HIDDEN_ZONES.has(z.zone)), ta, tb]
    .some((z) => z.attempts > 0 && z.attempts < MIN_SAMPLE);

  container.innerHTML = `
    <p class="compare-key"><b>A</b> ${esc(nameA)} (${ta.attempts} FGA) · <b>B</b> ${esc(nameB)} (${tb.attempts} FGA)</p>
    ${samePlayer ? `<p class="compare-note">A and B are the same player, so both columns match and nothing is bolded.</p>` : ""}
    <table class="zone-table compare-table">
      <thead>
        <tr>
          <th scope="col">Zone</th>
          <th scope="col" class="num" title="${esc(nameA)}: points per shot">A PPS</th>
          <th scope="col" class="num" title="${esc(nameB)}: points per shot">B PPS</th>
          <th scope="col" class="num" title="League PPS">Lg PPS</th>
        </tr>
      </thead>
      <tbody>${rows.join("")}</tbody>
      <tfoot>
        <tr class="totals-row">
          <th scope="row">Totals</th>
          ${ppsCell(ta, totalsBetter === "a")}
          ${ppsCell(tb, totalsBetter === "b")}
          <td class="num muted">${num(ta.league_pps)}</td>
        </tr>
      </tfoot>
    </table>
    <ul class="table-notes">
      <li>Click a zone to highlight it on both courts; click again or press Esc to clear.</li>
      <li><b>Bold</b> = better PPS, only when both players have ≥ ${MIN_SAMPLE} attempts and the gap is over ${DEAD_ZONE}.
        Hover a cell for its FGA.</li>
      ${anyLow ? `<li><span class="low-marker">*</span> Fewer than ${MIN_SAMPLE} attempts: faded, treat with caution.</li>` : ""}
      <li>Heatmap: hex size = raw shot volume on one shared scale, so the higher-volume player's
        hexes look larger. Compare colors (efficiency), not sizes, between players.</li>
      <li>PPS = field-goal points ÷ attempts (no free throws). Backcourt not listed (NBA's data keeps made
        end-of-quarter heaves but almost none of the misses).${hiddenA || hiddenB
          ? ` Totals include backcourt shots (A: ${hiddenA}, B: ${hiddenB}).` : ""}</li>
    </ul>`;
}

/** Replace the table with a message (H1: never leave the previous player's numbers up). */
export function renderTableMessage(container, text) {
  container.innerHTML = `<p class="table-message">${esc(text)}</p>`;
}

/** Mark the row for `zone` as selected (null clears). Called by main.js. */
export function markSelectedRow(container, zone) {
  for (const tr of container.querySelectorAll("tbody tr[data-zone]")) {
    const on = tr.dataset.zone === zone;
    tr.classList.toggle("selected", on);
    tr.setAttribute("aria-pressed", String(on));
  }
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
          <th scope="col" class="num col-fg">FG%</th>
          <th scope="col" class="num" title="Points per shot (field goals only)">PPS</th>
          <th scope="col" class="num" title="League PPS">Lg PPS</th>
          <th scope="col" class="num" title="PPS minus league PPS">±</th>
        </tr>
      </thead>
      <tbody>${shown.map(row).join("")}</tbody>
      <tfoot>
        <tr class="totals-row">
          <th scope="row">Totals</th>
          <td class="num">${t.attempts}</td>
          <td class="num col-fg">${pct(totalFg)}</td>
          <td class="num">${num(t.pps)}</td>
          <td class="num muted">${num(t.league_pps)}</td>
          ${diffCell(totalDiff, t.attempts)}
        </tr>
      </tfoot>
    </table>
    <ul class="table-notes">
      <li>Click a zone to highlight it on the court; click again or press Esc to clear.</li>
      <li>PPS = field-goal points ÷ attempts (no free throws). ± is colored only beyond ±${DEAD_ZONE}.</li>
      ${anyLowSample ? `<li><span class="low-marker">*</span> Fewer than ${MIN_SAMPLE} attempts: ± is faded, treat it with caution.</li>` : ""}
      <li>Backcourt not listed: NBA's data keeps made end-of-quarter heaves but almost none of the misses,
        so its percentages are inflated.${hiddenAttempts ? ` Totals include ${hiddenAttempts} backcourt shot${hiddenAttempts === 1 ? "" : "s"}.` : ""}</li>
    </ul>`;
}
