// Thin wrappers around the Flask JSON API. Each returns the parsed JSON body,
// or throws an Error whose message is the API's {"error": "..."} text.
//
// Every request has a timeout (M2), and can be cancelled by passing a `signal`
// from an AbortController (M1). A rejected fetch tells you which happened:
//   err.name === "TimeoutError"  → the server didn't answer in time
//   err.name === "AbortError"    → we cancelled it (a newer request replaced it)

// Render's free tier takes about a minute to wake up, so allow a bit more than that.
export const REQUEST_TIMEOUT_MS = 75_000;

export const isAbort = (err) => err?.name === "AbortError";
export const isTimeout = (err) => err?.name === "TimeoutError";

export async function getJSON(path, params = {}, { signal, timeoutMs = REQUEST_TIMEOUT_MS } = {}) {
  const url = new URL(path, globalThis.location?.origin ?? "http://localhost");
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  }

  // One signal that fires on EITHER our cancel or the timeout.
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  const res = await fetch(url, { signal: combined });   // network failure / abort / timeout → throws
  let body = null;
  try {
    body = await res.json();
  } catch {
    // non-JSON response (e.g. a proxy error page while the server wakes); handled below
  }
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body;
}

export const getMeta = (opts) => getJSON("/api/meta", {}, opts);

export const getPlayers = (season, seasonType, opts) =>
  getJSON("/api/players", { season, season_type: seasonType }, opts);

export const getShots = (playerId, season, seasonType, opts) =>
  getJSON("/api/shots", { player_id: playerId, season, season_type: seasonType }, opts);

export const getZones = (playerId, season, seasonType, opts) =>
  getJSON("/api/zones", { player_id: playerId, season, season_type: seasonType }, opts);
