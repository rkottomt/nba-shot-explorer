// App state + wiring: controls → fetch → render.
import { getMeta, getPlayers, getShots, getZones } from "./api.js";
import { drawCourt } from "./court.js";
import { drawDots, clearDots, describeShot } from "./shotchart.js";
import { renderZoneTable } from "./zonetable.js";

const d3 = window.d3;
const DEFAULT_PLAYER = "Stephen Curry";
const SEASON_TYPE_LABEL = { regular: "Regular season", playoffs: "Playoffs" };

// ---------- state ----------
const state = {
  season: null,
  seasonType: "regular",
  player: null,              // { id, name }
};

const playersCache = new Map();   // seasonType -> [{id, name, attempts}]
let playersByLabel = new Map();   // "Name (FGA)" -> player, for the datalist
let playersByName = new Map();    // lowercase name -> player, so typing a bare name works

// Stale-response guard: every shots request gets a number. Only the response to
// the NEWEST request may render; an older one that arrives late is dropped.
// (Picking A then quickly B: if A's response lands after B's, A is ignored.)
let latestShotsRequest = 0;
let latestPlayersRequest = 0;

// ---------- DOM ----------
const svg = d3.select("#court");
const chartWrap = document.getElementById("chart-wrap");
const statusEl = document.getElementById("status");
const titleEl = document.getElementById("chart-title");
const legendEl = document.getElementById("legend");
const input = document.getElementById("player-input");
const datalist = document.getElementById("player-list");
const tooltip = document.getElementById("tooltip");
const zoneTableEl = document.getElementById("zone-table");

// Dots first, court second: SVG paints in document order, so the court lines sit
// ON TOP of the dots and the rim/restricted area stay visible in dense areas.
// The court has pointer-events: none (style.css), so hovers still reach the dots.
const shotsLayer = svg.append("g").attr("class", "shots");
drawCourt(svg);

// ---------- status overlay ----------
function showLoading(text) {
  chartWrap.classList.add("is-loading");
  zoneTableEl.classList.add("is-loading");
  statusEl.className = "status";
  statusEl.innerHTML = `<span class="spinner" aria-hidden="true"></span>${text}`;
  statusEl.hidden = false;
}

function showMessage(text) {
  chartWrap.classList.remove("is-loading");
  zoneTableEl.classList.remove("is-loading");
  statusEl.className = "status";
  statusEl.textContent = text;
  statusEl.hidden = false;
}

function showError(text, retry) {
  chartWrap.classList.remove("is-loading");
  zoneTableEl.classList.remove("is-loading");
  statusEl.className = "status error";
  statusEl.innerHTML = "";
  statusEl.append(text);
  const button = document.createElement("button");
  button.textContent = "Try again";
  button.addEventListener("click", retry);
  statusEl.append(document.createElement("br"), button);
  statusEl.hidden = false;
}

function hideStatus() {
  chartWrap.classList.remove("is-loading");
  zoneTableEl.classList.remove("is-loading");
  statusEl.hidden = true;
}

const FRIENDLY_ERROR =
  "Couldn't reach the server. If the site was idle it may be waking up (about a minute on the free tier).";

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

  playersByLabel = new Map(players.map((p) => [label(p), p]));
  playersByName = new Map(players.map((p) => [p.name.toLowerCase(), p]));
  datalist.replaceChildren(
    ...players.map((p) => Object.assign(document.createElement("option"), { value: label(p) }))
  );
  syncInput();
}

/** Show the current player in the input, with FGA if they're in this list. */
function syncInput() {
  if (!state.player) return;
  const entry = playersByName.get(state.player.name.toLowerCase());
  input.value = entry && entry.id === state.player.id ? label(entry) : state.player.name;
}

// ---------- shots + zones ----------
// Both requests run in parallel under ONE request number, so the chart and the
// table always describe the same player: a stale pair is dropped together.
async function loadShots() {
  const requestId = ++latestShotsRequest;
  const { player, season, seasonType } = state;
  titleEl.textContent = `${player.name} · ${SEASON_TYPE_LABEL[seasonType]} ${season}`;
  showLoading(`Loading ${player.name}…`);

  let data, zones;
  try {
    [data, zones] = await Promise.all([
      getShots(player.id, season, seasonType),
      getZones(player.id, season, seasonType),
    ]);
  } catch (err) {
    if (requestId !== latestShotsRequest) return;           // a newer request owns the screen
    console.error(err);
    showError(FRIENDLY_ERROR, loadShots);
    return;
  }
  if (requestId !== latestShotsRequest) return;             // stale: user picked someone else

  renderZoneTable(zoneTableEl, zones);                      // shows 0s and dashes when empty

  if (data.shots.length === 0) {
    clearDots(shotsLayer);
    legendEl.replaceChildren();
    const when = seasonType === "playoffs" ? "playoff" : "regular-season";
    showMessage(`${player.name} has no ${when} shots in ${season}.`);
    return;
  }

  const counts = drawDots(shotsLayer, data.shots);
  renderLegend(counts);
  hideStatus();
}

function renderLegend({ made, attempts, hiddenBackcourt }) {
  const pct = ((made / attempts) * 100).toFixed(1);
  legendEl.innerHTML = `
    <span class="legend-item"><span class="legend-swatch made"></span>Made</span>
    <span class="legend-item"><span class="legend-swatch missed"></span>Missed</span>
    <span class="legend-total">${made} / ${attempts} made (${pct}%)</span>
    ${hiddenBackcourt ? `<span class="legend-note">${hiddenBackcourt} backcourt not shown</span>` : ""}`;
}

// ---------- tooltip (event delegation on the shots layer) ----------
shotsLayer
  .on("pointerover", (event) => {
    const d = d3.select(event.target).datum();
    if (!d) return;
    tooltip.innerHTML = describeShot(d);
    tooltip.hidden = false;
  })
  .on("pointermove", (event) => {
    tooltip.style.left = `${event.clientX + 12}px`;
    tooltip.style.top = `${event.clientY + 12}px`;
  })
  .on("pointerout", () => { tooltip.hidden = true; });

// ---------- controls ----------
function selectFromInput() {
  const value = input.value.trim();
  const player = playersByLabel.get(value) ?? playersByName.get(value.toLowerCase());
  if (!player || player.id === state.player?.id) return;    // not a full match yet, or no change
  state.player = { id: player.id, name: player.name };
  input.value = label(player);
  loadShots();
}
input.addEventListener("input", selectFromInput);     // fires when a datalist option is picked
input.addEventListener("change", selectFromInput);    // Enter / blur after typing a name
// Select-all on focus so a new name can be typed immediately. When focus comes
// from a click, the browser's mouseup right after would clear the selection,
// so swallow that one mouseup.
let justFocused = false;
input.addEventListener("focus", () => {
  input.select();
  justFocused = true;
});
input.addEventListener("mouseup", (event) => {
  if (justFocused) event.preventDefault();
  justFocused = false;
});
input.addEventListener("blur", () => { justFocused = false; });

document.querySelectorAll('input[name="season-type"]').forEach((radio) =>
  radio.addEventListener("change", async () => {
    state.seasonType = radio.value;
    loadShots();                                       // same player, new season type
    try {
      await loadPlayers();
    } catch (err) {
      console.error(err);                              // shots error UI already covers outages
    }
  })
);

// ---------- start ----------
async function init() {
  showLoading("Loading players…");
  try {
    const meta = await getMeta();
    state.season = meta.default.season;
    state.seasonType = meta.default.season_type;
    document.getElementById("season-label").textContent = state.season;
    await loadPlayers();
  } catch (err) {
    console.error(err);
    titleEl.textContent = "Shot chart";
    showError(FRIENDLY_ERROR, init);
    return;
  }
  const curry = playersByName.get(DEFAULT_PLAYER.toLowerCase()) ?? [...playersByLabel.values()][0];
  state.player = { id: curry.id, name: curry.name };
  syncInput();
  loadShots();
}

init();
