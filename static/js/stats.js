export function expectedFg(hexShots, leagueFg) {
  let total = 0;
  let counted = 0;
  for (const shot of hexShots) {
    const fg = leagueFg[shot.zone];
    if (fg === undefined) continue;   // no league baseline for this zone
    total += fg;
    counted += 1;
  }
  return counted ? total / counted : null;
}

// Make names comparable: "Nikola Jokić" and "nikola jokic" → "nikola jokic".
export function normalizeName(s) {
  if (s == null) {
    return "";
  }

  return s.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}
