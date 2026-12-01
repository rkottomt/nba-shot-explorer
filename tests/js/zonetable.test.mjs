// Compare-table rules (bolding), L5 same-player note, H1 error message.
import { test } from "node:test";
import assert from "node:assert/strict";
import { betterSide, renderCompareTable, renderTableMessage } from "../../static/js/zonetable.js";

const z = (pps, attempts) => ({ pps, attempts });

test("betterSide: clear winner, dead zone, low sample, no shots", () => {
  assert.equal(betterSide(z(1.20, 100), z(1.05, 100)), "a");
  assert.equal(betterSide(z(1.05, 100), z(1.20, 100)), "b");
  assert.equal(betterSide(z(1.06, 100), z(1.05, 100)), null);   // within ±0.02
  assert.equal(betterSide(z(1.60, 20), z(1.05, 100)), null);    // A < 25 FGA
  assert.equal(betterSide(z(null, 0), z(1.05, 100)), null);
});

const zones = (id, name) => ({
  player: { id, name },
  zones: [{ zone: "Mid-Range", attempts: 50, makes: 20, fg_pct: 0.4, pps: 0.8, league_pps: 0.83, pps_diff: -0.03 }],
  totals: { attempts: 50, makes: 20, pps: 0.8, league_pps: 1.09 },
});

test("L5: same player on both sides gets a note", () => {
  const box = { innerHTML: "" };
  renderCompareTable(box, zones(1, "Curry"), zones(1, "Curry"), "Curry", "Curry");
  assert.match(box.innerHTML, /same player/);
  renderCompareTable(box, zones(1, "Curry"), zones(2, "Jokić"), "Curry", "Jokić");
  assert.doesNotMatch(box.innerHTML, /same player/);
});

test("H1: table message replaces content and escapes HTML", () => {
  const box = { innerHTML: "<table>old numbers</table>" };
  renderTableMessage(box, "Couldn't load <stats>");
  assert.equal(box.innerHTML, '<p class="table-message">Couldn\'t load &lt;stats&gt;</p>');
});
