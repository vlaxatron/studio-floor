# Studio Floor

A read-only browser office for this Mac. A local fork of [Office 3D](https://github.com/oslook/hermes-desktop-plugin-office-3d) at `127c28a`, with a new Three.js viewer and local collectors. The original plugin's documentation is in UPSTREAM.md. Its installer is **not** the launcher for Studio Floor.

## Run

Double-click **Open Studio Floor.command** in this folder. Or run `/usr/bin/python3 studio.py --open` from here. The included page serves at <http://127.0.0.1:4178/>; opening dist/index.html directly won't connect. Requires Python 3.9+ (on this Mac supplied by Apple Command Line Tools). No npm installation needed to run. Leave Terminal open when you start it this way; Control-C stops the server. Opening the launcher again reuses an existing instance. No login item or public deployment.

Click a robot, its name or a roster entry for details. Drag to orbit, scroll to zoom, and use the fit icon to reset. The moon toggles evening lighting. The roster can show only active work or children. With more than nine desks, use the floor selector or select anyone in the roster to jump to them. Sources shows stale or incomplete data. The live indicator refers to the local server, not to every source.

## What is counted

- **Hermes on this Mac**: profile metadata, running gateway state, active turns, open worker sessions and active delegation fallback. An open worker needs activity within two minutes or a current turn. Turn markers older than one hour require an unexpired lease. The root defaults to `~/.hermes`; override with `STUDIO_HERMES_ROOT`.
- **Hermes Cloud**: leave Hermes Desktop open and signed in. The separate `studio-floor` Desktop relay is installed on the development Mac. It uses connected cloud gateways, regardless of which one is selected. On a new Mac with Hermes Desktop, install `bridge.js` as `~/.hermes/desktop-plugins/studio-floor/plugin.js` and enable Studio Floor relay. Enable Office 3D on the remote gateway to get activity rather than a roster alone. This status is based on recent sessions, not a precise live-turn signal. Worker visibility depends on the remote session API (up to 100 recent records per connection). The cloud profile must expose child runs (`sessions.show_subagents`); a source filter would suppress them. The relay filters the recent-session list in Desktop and exports only status fields. When available, a delegation signal stands in for hidden individuals; it isn't a worker headcount. Reading status may wake a cloud gateway. Close or hide the viewer to let polling lapse after about 30 seconds. A stale packet becomes unknown after 22 seconds.
- **Local Codex**: this Mac's ChatGPT app records Codex work in `~/.codex` (`CODEX_HOME` supported). The collector reads paginated thread metadata, in-progress turn state and spawn edges from SQLite, not chat contents. Multiple active threads get separate desks; numbers are display positions, not durable names. Workers are nested under their parent. No activity for an hour ages out an unfinished record. Older rollout-only versions, ordinary ChatGPT conversations and work confined to other devices are not monitored. This build of the CLI has no `cloud list` command. Remote control pairing is not an account-wide task inventory.

## Privacy and dependencies

Only loopback is bound. Local processes and other users of this Mac could still access status. No prompts, response bodies, project paths or credentials are served. The browser loads its code, models and fonts locally. The Desktop relay writes a status packet and reads a heartbeat in `~/Library/Application Support/Hermes/plugin-files/data/studio-floor/`. Remove the relay from Desktop to disconnect cloud status. No changes to agent databases are required.

## Development

`npm ci` then `node build.mjs` embeds JS, fonts and models in `dist/index.html`. Python tests: `python3 -m unittest test_studio test_codex_feed`. Desktop relay test: `node test_bridge.mjs`. With the server running, set `CHROME` to a Chromium executable and `TMPDIR` to a writable directory, then run `node verify.mjs` for Playwright checks. Fixtures are isolated from the actual dashboard.

MIT upstream license in LICENSE. Models: [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit), CC0, via [shorepine/kenney](https://github.com/shorepine/kenney/tree/main/3d/furniture): pottedPlant, plantSmall1, loungeDesignSofa, bookcaseOpen. Three.js (MIT), Manrope and IBM Plex Mono (OFL) notices are in notices/. Robots, room architecture and desk props are procedural.
