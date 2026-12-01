// Player-name matching for the pickers (fixes H2 and H3).
// `normalize` is passed in: the app uses normalizeName from stats.js, so
// "nikola jokic" matches "Nikola Jokić". Tests can pass their own.

const LABEL_SUFFIX = /\s*\(\d+\)\s*$/;   // "Stephen Curry (799)" → "Stephen Curry"

/**
 * Match what the user typed against the player list.
 * Returns one of:
 *   { kind: "exact",     player }   normalized names are equal
 *   { kind: "partial",   player }   exactly one name contains the text ("Jokic")
 *   { kind: "ambiguous", matches }  several names contain it ("Williams")
 *   { kind: "none" }                nothing contains it ("Lebron")
 *   { kind: "empty" }               blank input
 */
export function matchPlayer(query, players, normalize) {
  const q = normalize(String(query ?? "").replace(LABEL_SUFFIX, ""));
  if (!q) return { kind: "empty" };

  const exact = players.filter((p) => normalize(p.name) === q);
  if (exact.length === 1) return { kind: "exact", player: exact[0] };

  const partial = players.filter((p) => normalize(p.name).includes(q));
  if (partial.length === 1) return { kind: "partial", player: partial[0] };
  if (partial.length > 1) return { kind: "ambiguous", matches: partial };
  return { kind: "none" };
}

/** Hint shown under a picker when typed text didn't select anyone. */
export function hintFor(result, typed, currentName) {
  const still = currentName ? ` Still showing ${currentName}.` : "";
  if (result.kind === "none") return `No player matches “${typed}”.${still}`;
  if (result.kind === "ambiguous") {
    return `${result.matches.length} players match “${typed}”: pick one from the list.${still}`;
  }
  return "";
}
