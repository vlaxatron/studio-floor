# Working on Studio Floor

The maintained app is in `web/`, `studio.py`, `activity.py`, `codex_feed.py` and `bridge.js`. The older `desktop/` and `dashboard/` directories belong to the upstream Office 3D plugin. Its original workflows are archived under `docs/upstream-workflows`. Read [the architecture](docs/architecture.md) before changing motion or data sources.

## Development loop

Use Python 3.9+ and a modern Node.js installation with npm (Node 24 or newer recommended).

```sh
npm ci
npm test
npm run build
python3 studio.py --open
```

Rebuild after changing JavaScript, CSS or assets; restart Python after collector changes. Commit `dist/index.html` with its sources so a fresh clone runs without Node. The GitHub workflow runs unit tests and checks that the build matches the committed viewer.

## Browser checks

Set `CHROME` to your Chrome or Chromium executable. For example, on a Mac with Chrome installed:

```sh
export CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export TMPDIR="${TMPDIR:-$HOME/Library/Caches}"
npm run test:browser
```

`test:browser` runs an isolated Playwright page with sample agents and checks automatic walking, displacement, arrival and the manual control. `npm run screenshot` regenerates `docs/studio.png` with that same isolated fixture.

`npm run test:live` needs a running server and at least one visible agent. It checks source toggles, filtering, narrow layout and task transitions. Its temporary screenshots can contain **real task labels**. Never commit or upload these. Use the isolated screenshot command for docs.

Before a pull request, run `git diff --check`, include tests for changed behavior, document any new data fields, and credit new models in [assets](docs/assets.md). Don’t include databases, tokens, account IDs, or machine-specific configuration.
