-- Schema for data/shots.db. Applied by scripts/fetch_shots.py.
-- IF NOT EXISTS lets the fetch script be re-run on an existing database.

CREATE TABLE IF NOT EXISTS players (
    player_id   INTEGER PRIMARY KEY,      -- NBA.com PLAYER_ID
    name        TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS shots (
    shot_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id       TEXT    NOT NULL,       -- '0022500002' (text: keeps leading zeros)
    game_event_id INTEGER NOT NULL,       -- event number within the game
    player_id     INTEGER NOT NULL REFERENCES players(player_id),
    season        TEXT    NOT NULL,       -- '2025-26'
    season_type   TEXT    NOT NULL,       -- 'regular' | 'playoffs'
    game_date     TEXT    NOT NULL,       -- 'YYYY-MM-DD'
    loc_x         INTEGER NOT NULL,       -- tenths of a foot, hoop at (0,0)
    loc_y         INTEGER NOT NULL,
    distance_ft   INTEGER NOT NULL,
    zone_nba      TEXT    NOT NULL,       -- NBA's SHOT_ZONE_BASIC
    my_zone       TEXT,                   -- analysis.classify_zone(); filled by fetch_shots.py
    points        INTEGER NOT NULL,       -- 2 or 3, from SHOT_TYPE
    made          INTEGER NOT NULL,       -- 1 = made, 0 = missed
    UNIQUE (game_id, game_event_id)
);

CREATE INDEX IF NOT EXISTS idx_shots_lookup ON shots(player_id, season, season_type);

CREATE TABLE IF NOT EXISTS league_zone_avg (
    season       TEXT    NOT NULL,
    season_type  TEXT    NOT NULL,
    zone         TEXT    NOT NULL,
    attempts     INTEGER NOT NULL,
    makes        INTEGER NOT NULL,
    points       INTEGER NOT NULL,        -- SUM(made * points)
    fg_pct       REAL    NOT NULL,
    pps          REAL    NOT NULL,
    PRIMARY KEY (season, season_type, zone)
);
