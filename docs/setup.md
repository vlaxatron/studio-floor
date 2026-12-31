# Setup and troubleshooting

[Studio Floor](../README.md) runs as a local process. Run `python3 --version` first. If you have Python elsewhere but the Finder launcher asks for Apple developer tools, use `python3 studio.py --open` from the project directory instead.

## Connect Hermes Cloud

1. Sign in to Hermes Desktop on your Mac and connect your cloud machine. The remote gateway must have `office-3d` enabled to report activity, not just names. The local viewer does not install anything remotely.
2. From the Studio Floor folder, install the small Desktop relay. These commands preserve an existing copy:

   ```sh
   relay="$HOME/.hermes/desktop-plugins/studio-floor"
   mkdir -p "$relay"
   cp -n bridge.js "$relay/plugin.js"
   ```

3. Reload desktop plugins from the command palette in Hermes Desktop, or restart Desktop. Enable **Studio Floor relay** if disabled. Leave Desktop running and the cloud source enabled in Studio Floor.
4. Open **Sources** and allow a few seconds for the first packet. A sleeping cloud machine may take longer. Cloud polling can wake a machine. An individual worker only appears if the gateway exposes it. See [source coverage](sources.md).

After updating the repository, compare `bridge.js` to the installed version before replacing it. The `cp -n` command above never upgrades an existing file.

## Common issues

| Symptom | Check |
| --- | --- |
| No connection | Run `curl http://127.0.0.1:4178/health` on this Mac. A running instance answers `studio-floor`. Only one process can bind this port. |
| Blank 3D area | Enable hardware acceleration and WebGL 2. The roster works without the renderer. |
| Missing desks | Check source switches, roster filters and the floor selector. Offline and unknown are not idle. |
| Cloud desks unknown | Check the gateway connection, Desktop relay and remote Office 3D plugin. A stale packet is not an idle signal. |
| Codex unavailable | Check that this Mac has Codex paginated thread history. Set `CODEX_HOME` in the launching shell for an alternate local profile. |
| No walk animation | Check macOS Reduce Motion, leave the page visible and select an idle robot. A busy agent stays at work. |
| Old interface | Reload the page. Restart the Python process after changing any collector. |

To stop, use Control-C in the server terminal. There is no login item. To uninstall, disable the relay, remove its dedicated plugin folder and cached packet as described in [privacy](sources.md), and remove the checkout. Leave Hermes and Codex databases untouched.
