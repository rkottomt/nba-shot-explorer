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