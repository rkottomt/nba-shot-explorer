// Thin wrappers around the Flask JSON API. Each returns the parsed JSON body,
// or throws an Error whose message is the API's {"error": "..."} text.

async function getJSON(path, params = {}) {
  const url = new URL(path, window.location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  }

  const res = await fetch(url);            // network failure → fetch itself throws
  let body = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response (e.g. a proxy error page); handled below
  }
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body;
}

export const getMeta = () => getJSON("/api/meta");

export const getPlayers = (season, seasonType) =>
  getJSON("/api/players", { season, season_type: seasonType });

export const getShots = (playerId, season, seasonType) =>
  getJSON("/api/shots", { player_id: playerId, season, season_type: seasonType });

export const getZones = (playerId, season, seasonType) =>
  getJSON("/api/zones", { player_id: playerId, season, season_type: seasonType });
