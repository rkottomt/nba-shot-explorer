"""Compare my classify_zone() with NBA's SHOT_ZONE_BASIC over every shot in shots.db.

Run from anywhere:  .venv/bin/python scripts/zone_agreement.py

Prints overall agreement %, agreement per NBA zone, and the 10 most common
(mine, nba) disagreements with an example (x, y) for each.
Exits with status 1 if agreement is below 99.9%, so it can gate CI or a shell script.
"""
import sqlite3
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))           # so "import analysis" finds the project-root file
from analysis import classify_zone      # noqa: E402

DB_PATH = ROOT / "data" / "shots.db"
THRESHOLD = 0.999


def main() -> int:
    conn = sqlite3.connect(f"{DB_PATH.as_uri()}?mode=ro", uri=True)  # as_uri() escapes the "#" in our folder name
    rows = conn.execute("SELECT loc_x, loc_y, zone_nba FROM shots").fetchall()
    conn.close()

    per_zone_total = Counter()
    per_zone_agree = Counter()
    mismatches = Counter()               # (mine, nba) -> count
    examples = {}                        # (mine, nba) -> first (x, y) seen

    for x, y, nba in rows:
        mine = classify_zone(x, y)
        per_zone_total[nba] += 1
        if mine == nba:
            per_zone_agree[nba] += 1
        else:
            key = (mine, nba)
            mismatches[key] += 1
            examples.setdefault(key, (x, y))

    agree = sum(per_zone_agree.values())
    pct = agree / len(rows)
    print(f"Agreement: {agree:,} / {len(rows):,} = {pct:.3%}  (threshold {THRESHOLD:.1%})\n")

    print(f"{'NBA zone':<24}{'shots':>9}{'agree':>9}")
    for zone, total in per_zone_total.most_common():
        print(f"{zone:<24}{total:>9,}{per_zone_agree[zone] / total:>9.2%}")

    print(f"\nTop 10 disagreements ({sum(mismatches.values()):,} total):")
    print(f"{'count':>7}  {'mine':<24}{'nba':<24}example (x, y)")
    for (mine, nba), n in mismatches.most_common(10):
        print(f"{n:>7}  {mine:<24}{nba:<24}{examples[(mine, nba)]}")

    return 0 if pct >= THRESHOLD else 1


if __name__ == "__main__":
    sys.exit(main())
