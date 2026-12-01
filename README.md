# NBA Shot Explorer

An interactive web app for exploring and comparing NBA shooting performance during the 2025–26 season.

**Live App:** https://nba-shot-explorer.onrender.com

**GitHub Repository:** https://github.com/rkottomt/nba-shot-explorer

The app is hosted on Render's free tier, so the first load may take up to a minute. A "Waking up the server…" message will appear while the server starts.

## Overview

NBA Shot Explorer allows users to explore shooting performance through interactive shot charts, heatmaps, and statistical comparisons. The dataset contains 233,633 shots from approximately 550 NBA players across the 2025–26 regular season and playoffs.

## How to Use

- **Player Search:** Search for any player using their full or partial name. The search also works without accent marks.
- **Season Selection:** Switch between regular season and playoff data.
- **Shots View:** View made shots in green and missed shots in orange. Hover over a shot to see more information.
- **Heatmap View:** View shots grouped into hexagons. The size represents shot volume, and the color represents FG% compared to the league average. Blue means above average, and red means below average. Use the slider to adjust the minimum number of shots needed for a hexagon to be colored.
- **Zone Table:** View field goal attempts, field goal percentage, points per shot, league points per shot, and the difference from the league average. Zones with fewer than 25 attempts are faded to indicate a small sample size.
- **Zone Highlighting:** Click a row in the zone table to highlight that area on the court. Press Esc to clear the selection.
- **Compare Mode:** Compare two players side by side using shared chart scales and a combined statistics table.

## Features I Am Most Proud Of

### Court Zone Classification

The court zone classifier matches the NBA's official zone labels on 100% of the 233,633 shots in the dataset. This is automatically tested through GitHub Actions to catch future changes that break the classifier.

### Expected Field Goal Percentage

The `expectedFg` function calculates the expected FG% of each hexagon using the league average of each shot's zone. This makes comparisons more accurate when a hexagon contains shots from multiple zones.

### Meaningful Statistics

I added several features to prevent misleading visualizations:

- Fading statistics with small sample sizes.
- A neutral band of ±0.02 for small differences from the league average.
- An adjustable minimum shot threshold for heatmaps.
- A 98th percentile cap on hexagon sizes to prevent unusually large hexagons.

### Backcourt Data Bias

While reviewing league statistics, I discovered that backcourt shooting efficiency was unusually high. Further investigation showed evidence of survivorship bias in the NBA's shot data. I excluded backcourt statistics from the zone table and added a note explaining why.

## Tech Stack

### Backend

- Python 3.13
- Flask
- Gunicorn with four threads
- SQLite

### Data Collection

- nba_api
- pandas

Data collection runs locally. The completed SQLite database is committed to the repository and is accessed in read-only mode by the deployed application.

### Frontend

- HTML and CSS
- Vanilla JavaScript ES modules
- D3.js v7
- d3-hexbin

The frontend uses CDN dependencies and does not require a build step.

### Testing and Deployment

- pytest
- Node.js tests
- GitHub Actions
- Render Blueprint

## Secrets and API Keys

This project does not require any API keys or secrets. The NBA API is accessed locally during data collection. The deployed application only reads from the existing SQLite database.

The `.env` file is included in `.gitignore`.

## Use of AI

I used multiple AI tools while developing this project.

- [Claude Chat](https://claude.ai/) (Claude Opus 5.5): Brainstorming, planning, reviewing the specification, drafting prompts, and reviewing screenshots and results.
- [Claude Code](https://www.anthropic.com/claude-code) (Claude Opus 5.5): Implementing most of the ETL pipeline, API, frontend, tests, CI, and deployment configuration.


I worked on the following functions with AI assistance:

- `classify_zone()` in `analysis.py`
- `pps()` in `analysis.py`
- `expectedFg()` in `static/js/stats.js`
- `normalizeName()` in `static/js/stats.js`

I reviewed the implementation, made design decisions, tested the application, and investigated incorrect results.

See `prompt_log.md` and `prompt_log_raw.md` for more details about my development process and AI usage.

## Known Limitations

- Points per shot does not include free throws.
- The dataset covers only the 2025–26 season and is not updated live.
- Hexagon sizes in compare mode represent raw shot volume, so players with more attempts may have larger hexagons.
- Backcourt statistics are excluded because of bias in the source data.

## Running Locally

**Requirements:** Python 3.13 and [uv](https://docs.astral.sh/uv/) (or plain `pip`). Node.js is optional; it's only needed to run the JavaScript tests.

```bash
git clone https://github.com/rkottomt/nba-shot-explorer.git
cd nba-shot-explorer

# Create a virtual environment and install dependencies
uv venv .venv
source .venv/bin/activate
uv pip install -r requirements-dev.txt
# (without uv: python3.13 -m venv .venv && source .venv/bin/activate && pip install -r requirements-dev.txt)

# Start the app
python -m flask --app app run --port 5001
```

Then open http://127.0.0.1:5001.

The shot database (`data/shots.db`) is already included in the repository, so no API keys or data downloads are needed.

### Running the tests

```bash
pytest -v
```

This runs the Python tests, the zone-agreement test against all 233,633 shots, and the JavaScript tests (if Node.js is installed).

### Rebuilding the database (optional)

```bash
python scripts/fetch_shots.py
```

This downloads the 2025–26 shot data from NBA.com through `nba_api` (60 requests, about 2 minutes) and rebuilds `data/shots.db`. NBA.com sometimes rate-limits or blocks requests, which is why the finished database is committed.