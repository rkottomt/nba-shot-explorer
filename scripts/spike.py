"""Spike: inspect the raw league-wide ShotChartDetail response before writing fetch_shots.py.

Run from the project root:  .venv/bin/python scripts/spike.py
"""
from pathlib import Path

import pandas as pd
from nba_api.stats.endpoints import shotchartdetail

OUT = Path(__file__).resolve().parent.parent / "data" / "raw" / "regular_2025-26.csv"

r = shotchartdetail.ShotChartDetail(
    team_id=0,                               # 0 = all teams
    player_id=0,                             # 0 = all players
    season_nullable="2025-26",
    season_type_all_star="Regular Season",
    context_measure_simple="FGA",            # default "PTS" returns made shots only
    timeout=120,
)
shots, league = r.get_data_frames()[:2]      # [0] Shot_Chart_Detail, [1] LeagueAverages

pd.set_option("display.width", 200)
pd.set_option("display.max_columns", 50)

print("shape:", shots.shape)
print("\ncolumns:", shots.columns.tolist())
print("\nhead(3).T:\n", shots.head(3).T)
print("\nPLAYER_ID nunique:", shots["PLAYER_ID"].nunique())
print("\nSHOT_ZONE_BASIC:\n", shots["SHOT_ZONE_BASIC"].value_counts())
print("\nSHOT_TYPE:\n", shots["SHOT_TYPE"].value_counts())
print("\nLOC_X / LOC_Y describe:\n", shots[["LOC_X", "LOC_Y"]].describe())
print("\nmean LOC_X per zone:\n", shots.groupby("SHOT_ZONE_BASIC")["LOC_X"].mean().sort_values())

OUT.parent.mkdir(parents=True, exist_ok=True)
shots.to_csv(OUT, index=False)
print(f"\nsaved {len(shots)} rows to {OUT}")
