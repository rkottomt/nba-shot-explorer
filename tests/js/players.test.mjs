// H2/H3: player-name matching. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchPlayer, hintFor } from "../../static/js/players.js";
import * as stats from "../../static/js/stats.js";

const players = [
  { id: 1, name: "Stephen Curry", attempts: 799 },
  { id: 2, name: "Seth Curry", attempts: 120 },
  { id: 3, name: "Nikola Jokić", attempts: 1300 },
  { id: 4, name: "Kristaps Porziņģis", attempts: 700 },
  { id: 5, name: "Zion Williamson", attempts: 900 },
  { id: 6, name: "Mark Williams", attempts: 400 },
];

// Stand-in normalizer for testing matchPlayer's LOGIC independently of stats.js.
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

test("exact name, any case", () => {
  assert.deepEqual(matchPlayer("stephen curry", players, fold), { kind: "exact", player: players[0] });
});

test("datalist label with FGA suffix is exact", () => {
  assert.equal(matchPlayer("Stephen Curry (799)", players, fold).player.id, 1);
});

test("unique partial matches", () => {
  assert.equal(matchPlayer("jokic", players, fold).player.id, 3);
  assert.equal(matchPlayer("jokic", players, fold).kind, "partial");
});

test("ambiguous partial lists every match", () => {
  const r = matchPlayer("curry", players, fold);
  assert.equal(r.kind, "ambiguous");
  assert.deepEqual(r.matches.map((p) => p.id), [1, 2]);
});

test("'williams' is ambiguous (Williamson contains it)", () => {
  assert.equal(matchPlayer("williams", players, fold).kind, "ambiguous");
});

test("no match", () => {
  assert.deepEqual(matchPlayer("Lebron", players, fold), { kind: "none" });
});

test("empty and whitespace-only input", () => {
  assert.deepEqual(matchPlayer("", players, fold), { kind: "empty" });
  assert.deepEqual(matchPlayer("   ", players, fold), { kind: "empty" });
  assert.deepEqual(matchPlayer(undefined, players, fold), { kind: "empty" });
});

test("hint text says what is still shown", () => {
  assert.equal(hintFor({ kind: "none" }, "Lebron", "Stephen Curry"),
    "No player matches “Lebron”. Still showing Stephen Curry.");
  assert.match(hintFor({ kind: "ambiguous", matches: [1, 2] }, "curry", null), /^2 players match “curry”/);
  assert.equal(hintFor({ kind: "empty" }, "", "X"), "");
});

// H3 with the REAL normalizeName from stats.js (skipped until it exists there).
const real = stats.normalizeName;
test("H3: accent-free typing matches accented names (real normalizeName)", { skip: !real && "normalizeName not in stats.js yet" }, () => {
  assert.equal(matchPlayer("nikola jokic", players, real).player?.id, 3);
  assert.equal(matchPlayer("Kristaps Porzingis", players, real).player?.id, 4);
  assert.equal(matchPlayer("  NIKOLA   JOKIĆ ", players, real).player?.id, 3);
});
