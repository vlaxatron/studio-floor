# Studio Floor

A local, read-only 3D office for Hermes and Codex on macOS. See who is working, open an agent’s task details, or watch the robots take a break. The browser runs on your Mac; there’s no hosted dashboard to configure.

![Studio Floor with robots at the café, reading nook, arcade and workstations](docs/studio.png)

*The screenshot uses sample names and tasks. The running app never adds demo agents to your roster.*

## Start on a Mac

You need Python 3.9 or newer and a WebGL 2 browser. The built viewer, fonts and models are in this repository. Node is only needed to modify the viewer.

```sh
gh repo clone vlaxatron/studio-floor
cd studio-floor
python3 studio.py --open
```

Alternatively, double-click **Open Studio Floor.command** in Finder if `/usr/bin/python3` is available. The launcher opens [127.0.0.1:4178](http://127.0.0.1:4178/) and reuses an existing instance. Leave the server running; press **Control-C** in its terminal to stop. Opening `dist/index.html` directly will not load your agents.

## Find your agents

- **Hermes · Mac** reads profile and session metadata from `~/.hermes`.
- **Hermes Cloud** uses a small relay in Hermes Desktop. Follow the [cloud setup](docs/setup.md#connect-hermes-cloud) before expecting live cloud activity.
- **Codex · Mac** reads local Codex turns and spawned workers, including Codex work in the ChatGPT desktop app. It doesn’t show ordinary conversations or an account-wide list of other devices.

Use **Sources** to switch feeds on or off for this browser. It won’t pause an agent’s actual work. Click a robot, name tag or roster row to inspect a task. Labels come from available metadata, not an AI summary. Titles can contain personal information; [review the privacy notes](docs/sources.md) before sharing your screen.

## Explore the floor

Idle robots walk the aisles to the café, reading nook and arcade. Select an idle agent and choose **Walk somewhere else** to send it on a different break. A new task takes priority and sends it back to a workstation. These destinations are visual only. A worker that the source stops reporting leaves the roster.

Drag to orbit, scroll to zoom, or use the fit button to reset. The moon switches lighting. The floor selector appears when a work or break area has more than six agents. The roster spans all floors. Turn on **Reduce motion** in macOS Accessibility settings to skip animated journeys.

## Documentation

- [Setup and troubleshooting](docs/setup.md)
- [Source coverage and privacy](docs/sources.md)
- [Architecture and walking routes](docs/architecture.md)
- [Build, test and contribute](CONTRIBUTING.md)
- [Models and licenses](docs/assets.md)

Studio Floor is a local browser fork of [Office 3D](https://github.com/oslook/hermes-desktop-plugin-office-3d) at `127c28a`, distributed under the [MIT license](LICENSE). The [original documentation](UPSTREAM.md), plugin code and installer are retained for reference. **Do not run the original installer to launch this viewer.**
