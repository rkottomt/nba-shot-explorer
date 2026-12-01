// App state + wiring: controls → fetch → render.
import { getMeta, getPlayers, getShots, getZones, isAbort, isTimeout, REQUEST_TIMEOUT_MS } from "./api.js";
import { drawCourt } from "./court.js";
import {
  drawDots, binShots, hexSizeMax, drawHexbin, clearDots,
  describeShot, describeHex, diffColorScale, applyHighlight,
} from "./shotchart.js";
import { renderZoneTable, renderCompareTable, renderTableMessage, markSelectedRow } from "./zonetable.js";
import { matchPlayer, hintFor } from "./players.js";
import { MIN_HEX_SHOTS, MIN_HEX_SHOTS_RANGE, FG_DIFF_CLAMP } from "./constants.js";

// H3: hand-written; strips accents so "nikola jokic" matches "Nikola Jokić".
import { normalizeName } from "./stats.js";

const d3 = window.d3;
const DEFAULT_PLAYER = "Stephen Curry";
const SEASON_TYPE_LABEL = { regular: "Regular season", playoffs: "Playoffs" };

// M2: if a request is still running after this long, say the server may be waking up.
const WAKING_AFTER_MS = 3000;
const WAKING_TEXT = "Waking up the server… free hosting sleeps when idle; this can take up to a minute.";

// ---------- state ----------
const state = {
  season: null,
  seasonType: "regular",
  playerA: null,             // { id, name }
  playerB: null,             // { id, name } or null; only used when compare is on
  compare: false,
  mode: "dots",              // "dots" | "hex"   (shared by both courts)
  minHexShots: MIN_HEX_SHOTS,                 // (shared by both courts)
  highlightZone: null,       // zone picked in the table, highlighted on both courts
};

// Last responses drawn, per slot: { shots, zones } or null. Switching mode,
// moving the slider or toggling compare redraws from these without fetching.
const current = { A: null, B: null };

const playersCache = new Map();   // seasonType -> [{id, name, attempts}]
let currentPlayers = [];          // the list for the current season type (for matchPlayer)
let playersByLabel = new Map();   // "Name (FGA)" -> player, for the datalist
let playersByName = new Map();    // normalizeName(name) -> player

// Stale-response guard: every load gets a number; only the NEWEST may render.
// A and B are fetched together under ONE number, so both courts and the table
// always come from the same request (picking quickly can't mix old and new).
let latestRequest = 0;
let latestPlayersRequest = 0;

// M1: the in-flight load's AbortController. A new load cancels the old one, so
// rapid switching doesn't leave a queue of requests for players no longer shown.
let inflight = null;

// ---------- panels ----------
// Each court panel has the same parts; panel B is shown only in compare mode.
function makePanel(id) {
  const root = document.getElementById(id);
  const svg = d3.select(root.querySelector(".court-svg"));
  // Marks first, court second: SVG paints in document order, so the court lines
  // sit ON TOP of the marks. The court has pointer-events: none (style.css).
  const layer = svg.append("g").attr("class", "shots");
  drawCourt(svg);
  return {
    root,
    layer,
    wrap: root.querySelector(".chart-wrap"),
    status: root.querySelector(".status"),
    title: root.querySelector(".chart-title"),
    legend: root.querySelector(".legend"),
  };
}
const panels = { A: makePanel("panel-a"), B: makePanel("panel-b") };
const activeSlots = () => (state.compare ? ["A", "B"] : ["A"]);

// ---------- DOM ----------
const layoutEl = document.getElementById("layout");
const inputA = document.getElementById("player-input");
const inputB = document.getElementById("player-b-input");
const playerBField = document.getElementById("player-b-field");
const playerALabel = document.getElementById("player-a-label");
const compareToggle = document.getElementById("compare-toggle");
const datalist = document.getElementById("player-list");
const tooltip = document.getElementById("tooltip");
const zoneTableEl = document.getElementById("zone-table");

// ---------- status overlay (per panel) ----------
function showLoading(p, text) {
  p.wrap.classList.add("is-loading");
  p.status.className = "status";
  p.status.innerHTML = `<span class="spinner" aria-hidden="true"></span>${text}`;
  p.status.hidden = false;
}

function showMessage(p, text) {
  p.wrap.classList.remove("is-loading");
  p.status.className = "status";
  p.status.textContent = text;
  p.status.hidden = false;
}

function showError(p, text, retry) {
  p.wrap.classList.remove("is-loading");
  p.status.className = "status error";
  p.status.innerHTML = "";
  p.status.append(text);
  const button = document.createElement("button");
  button.textContent = "Try again";
  button.addEventListener("click", retry);
  p.status.append(document.createElement("br"), button);
  p.status.hidden = false;
}

function hideStatus(p) {
  p.wrap.classList.remove("is-loading");
  p.status.hidden = true;
}

const FRIENDLY_ERROR =
  "Couldn't reach the server. If the site was idle it may be waking up (about a minute on the free tier).";
const TIMEOUT_ERROR =
  `The server didn't answer within ${REQUEST_TIMEOUT_MS / 1000} seconds. It may still be waking up; try again.`;
const errorText = (err) => (isTimeout(err) ? TIMEOUT_ERROR : FRIENDLY_ERROR);

// ---------- players ----------
const label = (p) => `${p.name} (${p.attempts})`;

async function loadPlayers() {
  const requestId = ++latestPlayersRequest;
  let players = playersCache.get(state.seasonType);
  if (!players) {
    players = (await getPlayers(state.season, state.seasonType)).players;
    playersCache.set(state.seasonType, players);
  }
  if (requestId !== latestPlayersRequest) return;          // season type changed again meanwhile

  currentPlayers = players;
  playersByLabel = new Map(players.map((p) => [label(p), p]));
  playersByName = new Map(players.map((p) => [normalizeName(p.name), p]));
  datalist.replaceChildren(
    ...players.map((p) => Object.assign(document.createElement("option"), { value: label(p) }))
  );
  syncInput(inputA, state.playerA);
  syncInput(inputB, state.playerB);
}

/** Show a player in an input, with FGA if they're in the current list. */
function syncInput(input, player) {
  if (!player) return;
  const entry = playersByName.get(normalizeName(player.name));
  input.value = entry && entry.id === player.id ? label(entry) : player.name;
}

// ---------- load: shots + zones for every active slot ----------
async function load() {
  const requestId = ++latestRequest;
  const { season, seasonType } = state;
  state.highlightZone = null;                               // new players/season: start clean
  const slots = activeSlots().filter((s) => playerFor(s));  // B may not be picked yet

  for (const s of activeSlots()) {
    const p = panels[s];
    const player = playerFor(s);
    if (!player) {                                          // compare on, B not chosen
      current.B = null;
      clearDots(p.layer);
      p.legend.replaceChildren();
      p.title.textContent = "Player B";
      showMessage(p, "Pick a player to compare.");
      continue;
    }
    p.title.textContent = `${player.name} · ${SEASON_TYPE_LABEL[seasonType]} ${season}`;
    showLoading(p, `Loading ${player.name}…`);
  }
  zoneTableEl.classList.add("is-loading");

  // M1: cancel the previous load's requests; this load gets its own controller.
  inflight?.abort();
  const controller = new AbortController();
  inflight = controller;
  const opts = { signal: controller.signal };

  // M2: still waiting after 3 s? Say why (Render's free tier sleeps when idle).
  const wakeTimer = setTimeout(() => {
    if (requestId === latestRequest) for (const s of slots) showLoading(panels[s], WAKING_TEXT);
  }, WAKING_AFTER_MS);

  let results;
  try {
    // One flat Promise.all: [shotsA, zonesA, shotsB, zonesB] (B only if active).
    const flat = await Promise.all(slots.flatMap((s) => [
      getShots(playerFor(s).id, season, seasonType, opts),
      getZones(playerFor(s).id, season, seasonType, opts),
    ]));
    results = Object.fromEntries(slots.map((s, i) => [s, { shots: flat[2 * i], zones: flat[2 * i + 1] }]));
  } catch (err) {
    if (isAbort(err) || requestId !== latestRequest) return;  // replaced by a newer load: not an error
    console.error(err);
    // H1: nothing from the previous player may stay on screen under the new title.
    for (const s of slots) {
      current[s] = null;
      clearDots(panels[s].layer);
      panels[s].legend.replaceChildren();
      showError(panels[s], errorText(err), load);
    }
    zoneTableEl.classList.remove("is-loading");
    renderTableMessage(zoneTableEl, "Zone stats couldn't be loaded. Use “Try again” on the court.");
    return;
  } finally {
    clearTimeout(wakeTimer);
    if (inflight === controller) inflight = null;
  }
  if (requestId !== latestRequest) return;                  // stale: user changed something

  for (const s of slots) current[s] = results[s];
  renderAll();
}

const playerFor = (slot) => (slot === "A" ? state.playerA : state.playerB);

// ---------- render (no network) ----------
function renderAll() {
  renderTable();
  renderCharts();
}

function renderTable() {
  zoneTableEl.classList.remove("is-loading");
  const a = current.A;
  const b = state.compare ? current.B : null;
  if (!a) return;
  if (b) {
    renderCompareTable(zoneTableEl, a.zones, b.zones, state.playerA.name, state.playerB.name);
  } else {
    renderZoneTable(zoneTableEl, a.zones);                  // shows 0s and dashes when empty
  }
  markSelectedRow(zoneTableEl, state.highlightZone);
}

/** Draw every active court in the current mode, with shared scales. */
function renderCharts() {
  const slots = activeSlots().filter((s) => current[s] && playerFor(s));

  // Hexbin: bin every court first, then ONE size scale from all bins pooled, so
  // equal shot counts draw at equal sizes on both courts. (Color is already
  // shared: a fixed ±FG_DIFF_CLAMP diverging scale.)
  let binsBySlot = {};
  let sizeMax = 1;
  if (state.mode === "hex") {
    for (const s of slots) {
      binsBySlot[s] = binShots(current[s].shots.shots, current[s].shots.league_fg_by_zone, state.minHexShots);
    }
    sizeMax = hexSizeMax(Object.values(binsBySlot));
  }

  for (const s of slots) {
    const p = panels[s];
    const { shots } = current[s].shots;
    if (shots.length === 0) {
      clearDots(p.layer);
      p.legend.replaceChildren();
      const when = state.seasonType === "playoffs" ? "playoff" : "regular-season";
      showMessage(p, `${playerFor(s).name} has no ${when} shots in ${state.season}.`);
      continue;
    }
    if (state.mode === "hex") {
      renderHexLegend(p, drawHexbin(p.layer, binsBySlot[s], sizeMax));
    } else {
      renderDotLegend(p, drawDots(p.layer, shots));
    }
    applyHighlight(p.layer, state.highlightZone);

    // L4: highlighting a zone this player never shot from would leave the court
    // fully dimmed with no explanation, so say so.
    const zone = state.highlightZone;
    if (zone && !shots.some((shot) => shot.zone === zone)) {
      showMessage(p, `${playerFor(s).name} took no ${zone} shots.`);
    } else {
      hideStatus(p);
    }
  }
}

const highlightNote = () => state.highlightZone
  ? `<span class="legend-note">Highlighting ${state.highlightZone} · Esc to clear</span>`
  : "";

function renderDotLegend(p, { made, attempts, hiddenBackcourt }) {
  const pct = ((made / attempts) * 100).toFixed(1);
  p.legend.innerHTML = `
    <span class="legend-item"><span class="legend-swatch made"></span>Made</span>
    <span class="legend-item"><span class="legend-swatch missed"></span>Missed</span>
    <span class="legend-total">${made} / ${attempts} made (${pct}%)</span>
    ${hiddenBackcourt ? `<span class="legend-note">${hiddenBackcourt} backcourt not shown</span>` : ""}
    ${highlightNote()}`;
}

function renderHexLegend(p, { hexes, colored }) {
  const color = diffColorScale();
  const stops = [-FG_DIFF_CLAMP, 0, FG_DIFF_CLAMP].map(color).join(", ");
  const pts = FG_DIFF_CLAMP * 100;
  const shared = state.compare ? " (same scale on both courts)" : "";
  p.legend.innerHTML = `
    <span class="legend-item">−${pts}
      <span class="legend-gradient" style="background: linear-gradient(90deg, ${stops})"></span>
      +${pts} pts FG% vs league</span>
    <span class="legend-item"><span class="legend-hex-low"></span>&lt; ${state.minHexShots} shots: not colored</span>
    <span class="legend-note">Size = shot volume${shared} · ${colored} of ${hexes} hexes have ≥ ${state.minHexShots} shots</span>
    ${highlightNote()}`;
}

// ---------- zone highlight (both courts) ----------
// The only place highlightZone changes (besides the reset in load()).
function setHighlight(zone) {
  state.highlightZone = zone;
  markSelectedRow(zoneTableEl, zone);
  renderCharts();                    // redraws marks + legend notes; ends with applyHighlight
}

// Row click toggles that zone; clicking Totals clears. Enter/Space work too.
zoneTableEl.addEventListener("click", (event) => {
  const tr = event.target.closest("tr");
  if (!tr) return;
  if (tr.classList.contains("totals-row")) return setHighlight(null);
  const zone = tr.dataset.zone;
  if (zone) setHighlight(state.highlightZone === zone ? null : zone);
});
zoneTableEl.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("tr[data-zone]")) {
    event.preventDefault();                                 // Space would scroll the page
    event.target.click();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.highlightZone) setHighlight(null);
});

// ---------- tooltip (event delegation on each court's marks layer) ----------
for (const p of Object.values(panels)) {
  p.layer
    .on("pointerover", (event) => {
      const d = d3.select(event.target).datum();
      if (!d) return;
      tooltip.innerHTML = Array.isArray(d) ? describeHex(d) : describeShot(d);   // hex bins are arrays
      tooltip.hidden = false;
    })
    .on("pointermove", (event) => {
      tooltip.style.left = `${event.clientX + 12}px`;
      tooltip.style.top = `${event.clientY + 12}px`;
    })
    .on("pointerout", () => { tooltip.hidden = true; });
}

// ---------- player pickers (A and B share one datalist) ----------
const hints = { A: document.getElementById("player-a-hint"), B: document.getElementById("player-b-hint") };

function setHint(slot, text, invalid = false) {
  hints[slot].textContent = text;
  (slot === "A" ? inputA : inputB).setAttribute("aria-invalid", String(invalid));
}

/** L5: tell the user when both pickers hold the same player. */
function updateSameHint() {
  const same = state.compare && state.playerA && state.playerB && state.playerA.id === state.playerB.id;
  if (same) setHint("B", "Same player as A: both sides will match.");
  else if (hints.B.textContent.startsWith("Same player")) setHint("B", "");
}

function wirePicker(input, slot) {
  const key = slot === "A" ? "playerA" : "playerB";

  const choose = (player) => {
    setHint(slot, "");
    input.value = label(player);
    if (player.id === state[key]?.id) return;               // already showing them
    state[key] = { id: player.id, name: player.name };
    updateSameHint();
    load();
  };

  // While typing: only an EXACT name (or a datalist pick, which is an exact
  // label) selects, so "Curry" doesn't jump to someone mid-word.
  input.addEventListener("input", () => {
    const exact = playersByLabel.get(input.value.trim());
    const result = exact ? { kind: "exact", player: exact } : matchPlayer(input.value, currentPlayers, normalizeName);
    if (result.kind === "exact") choose(result.player);
  });

  // Enter / leaving the box: also accept a unique partial ("jokic"). Otherwise
  // H2: explain why nothing changed, and put the box back to who's on screen,
  // so the input never disagrees with the chart.
  input.addEventListener("change", () => {
    const typed = input.value.trim();
    const result = matchPlayer(typed, currentPlayers, normalizeName);
    if (result.kind === "exact" || result.kind === "partial") return choose(result.player);
    const shown = state[key];
    setHint(slot, hintFor(result, typed, shown?.name), result.kind !== "empty");
    if (shown) syncInput(input, shown);
    else input.value = "";
  });

  // Select-all on focus so a new name can be typed immediately. When focus comes
  // from a click, the browser's mouseup right after would clear the selection,
  // so swallow that one mouseup.
  let justFocused = false;
  input.addEventListener("focus", () => { input.select(); justFocused = true; });
  input.addEventListener("mouseup", (event) => {
    if (justFocused) event.preventDefault();
    justFocused = false;
  });
  input.addEventListener("blur", () => { justFocused = false; });
}
wirePicker(inputA, "A");
wirePicker(inputB, "B");

// ---------- compare toggle ----------
compareToggle.addEventListener("change", () => {
  state.compare = compareToggle.checked;
  panels.B.root.hidden = !state.compare;
  playerBField.hidden = !state.compare;
  layoutEl.classList.toggle("compare", state.compare);
  playerALabel.textContent = state.compare ? "Player A" : "Player";
  updateSameHint();
  if (state.compare) {
    load();                        // fetches B (or prompts for it); A comes from the same request
    if (!state.playerB) inputB.focus();
  } else {
    current.B = null;
    renderAll();                   // back to one court + single table, no fetch needed
  }
});

// ---------- season type, view, slider (shared by both courts) ----------
document.querySelectorAll('input[name="season-type"]').forEach((radio) =>
  radio.addEventListener("change", async () => {
    state.seasonType = radio.value;
    load();                                            // same players, new season type
    try {
      await loadPlayers();
    } catch (err) {
      console.error(err);                              // the load() error UI already covers outages
    }
  })
);

const sliderField = document.getElementById("min-hex-field");
const slider = document.getElementById("min-hex");
const sliderValue = document.getElementById("min-hex-value");
[slider.min, slider.max] = MIN_HEX_SHOTS_RANGE;
slider.value = sliderValue.textContent = state.minHexShots;

document.querySelectorAll('input[name="mode"]').forEach((radio) =>
  radio.addEventListener("change", () => {
    state.mode = radio.value;
    sliderField.hidden = state.mode !== "hex";
    renderCharts();
  })
);

slider.addEventListener("input", () => {
  state.minHexShots = Number(slider.value);
  sliderValue.textContent = slider.value;
  renderCharts();
});

// Colors come from CSS variables; redraw when the OS switches light/dark.
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", renderCharts);

// ---------- start ----------
async function init() {
  showLoading(panels.A, "Loading players…");
  const wakeTimer = setTimeout(() => showLoading(panels.A, WAKING_TEXT), WAKING_AFTER_MS);   // M2
  try {
    const meta = await getMeta();
    state.season = meta.default.season;
    state.seasonType = meta.default.season_type;
    document.getElementById("season-label").textContent = state.season;
    await loadPlayers();
  } catch (err) {
    console.error(err);
    panels.A.title.textContent = "Shot chart";
    showError(panels.A, errorText(err), init);
    return;
  } finally {
    clearTimeout(wakeTimer);
  }
  const first = playersByName.get(normalizeName(DEFAULT_PLAYER)) ?? [...playersByLabel.values()][0];
  state.playerA = { id: first.id, name: first.name };
  syncInput(inputA, state.playerA);
  load();
}

init();
