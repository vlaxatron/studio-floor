# Architecture

```text
Hermes profiles ── read-only SQLite ─────────────────────────┐
Hermes Cloud ── Hermes Desktop / bridge.js ── cloud.json ────┼─ studio.py ── browser
Codex history ── read-only SQLite ── codex_feed.py ──────────┘   loopback
```

`studio.py` binds `127.0.0.1:4178`. The root serves only the built HTML. `GET /api/status` requires `X-Studio: 1`. `X-Studio-Sources` selects comma-separated `mac`, `cloud` and `codex`; `none` selects no feeds. The two-second cache is keyed by enabled sources. `GET /health` never reads agent databases. This is local isolation, not user authentication.

While visible, `web/app.js` polls every three seconds. A requested cloud snapshot refreshes a heartbeat. The Desktop relay checks that heartbeat before querying the connected gateways and writes a reduced status packet. No gateway credentials enter the browser. See [Sources](sources.md) for timeouts and data handling.

## Motion model

`web/walk.mjs` defines three rows, cross-aisles and a main aisle. Each destination has an exit path. A trip follows the current exit, the center aisle and the reversed destination exit. `advance` consumes a distance budget each frame and derives stride from distance, so the step rate follows movement. `redirect` handles new work mid-trip. Walkers sidestep each other in shared aisles without changing their destinations. This is waypoint navigation, not a physics or crowd simulation.

`web/room.js` reserves destinations by stable ID, attaches props at arrival and updates the selected robot and its badge while walking. Automatic excursions wait for the current journey to finish. Changing areas never changes a real agent’s state. Reduce Motion skips the animation. The roster and signal labels in `web/app.js` keep their data even when a different floor is visible.

## Adding an area

Update the scene geometry and `spots` together. Keep the cross-aisle clear at each row’s positive-Z edge. Provide free destinations outside the current area, a stationary pose and a clear exit. Exercise full occupancy and redirects in `test_walk.mjs` and check the camera at desktop and narrow widths before rebuilding the bundled page.
