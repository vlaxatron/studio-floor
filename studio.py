"""Studio Floor: metadata only. No third-party runtime dependencies."""

import hashlib, json, os, re, sqlite3, threading, time
from contextlib import closing
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
HOME = Path(os.getenv("STUDIO_HERMES_ROOT", str(Path.home() / ".hermes")))
DATA = Path.home() / "Library/Application Support/Hermes/plugin-files/data/studio-floor"
PORT = 4178


# Profile title scanner from office-3d (MIT; see LICENSE).
def _yaml_scalar(value: str) -> str:
    """Unquote a scalar YAML value as far as display names need it."""
    text = value.strip()
    if len(text) >= 2 and text[0] == text[-1] and text[0] in "'\"":
        text = text[1:-1]
    return text.strip()


def _scan_display_name(text: str) -> str:
    """Stdlib fallback: pull ``display_name`` and ``ui_meta.hermes-bots.title``."""
    display = ""
    in_ui = False
    in_bots = False
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].rstrip()
        if not line.strip():
            continue
        indent = len(line) - len(line.lstrip(" "))
        body = line.strip()
        if indent == 0:
            in_ui = in_bots = False
            if body.startswith("display_name:"):
                display = _yaml_scalar(body.split(":", 1)[1]) or display
            elif body.startswith("ui_meta:"):
                in_ui = True
            continue
        if in_ui and not in_bots and body.startswith("hermes-bots:"):
            in_bots = True
            continue
        if in_bots and body.startswith("title:"):
            title = _yaml_scalar(body.split(":", 1)[1])
            if title:
                return title
    return display


def alive(home):
    try:
        info = json.loads((home / "gateway_state.json").read_text())
        pid = int(info["pid"])
        if pid <= 0 or info.get("gateway_state") != "running":
            return set()
        os.kill(pid, 0)
        return set(info.get("served_profiles") or []) | {"default"}
    except (OSError, ValueError, TypeError, KeyError):
        return set()


from activity import clean, ACTIONS


def project_hint(conn, sid, since):
    # Only return a known repository basename. SQLite matches the path in the current turn;
    # no command, output or arguments leave the database.
    try:
        candidates = []
        for p in Path.home().iterdir():
            if (
                p.name
                in {
                    "Applications",
                    "Documents",
                    "Library",
                    "Music",
                    "Desktop",
                    "Downloads",
                    "Pictures",
                    "Movies",
                    "Public",
                }
                or p.name.startswith(".")
                or p.is_symlink()
            ):
                continue
            if (p / ".git").exists() and clean(p.name) == p.name:
                candidates.append(p)
            if len(candidates) >= 40:
                break
        if not candidates:
            return ""
        matches = ",".join(["(?,?)"] * (2 * len(candidates)))
        values = [
            v
            for p in candidates
            for path in (str(p), "~/" + p.name)
            for v in (p.name, path)
        ]
        row = conn.execute(
            f"""with projects(name,prefix) as (values {matches}),
                calls as (select id,tool_calls from messages where session_id=? and role='assistant' and timestamp>=? and tool_calls is not null order by id desc limit 64)
                select name from calls join projects on instr(calls.tool_calls,projects.prefix)>0
                and substr(calls.tool_calls,instr(calls.tool_calls,projects.prefix)+length(projects.prefix),1) not glob '[a-zA-Z0-9._-]'
                order by calls.id desc limit 1""",
            values + [sid, since],
        ).fetchone()
        return row[0] if row else ""
    except (sqlite3.Error, OSError):
        return ""


def profile(home, key, online, now):
    name = "Hermes" if key == "default" else key.replace("-", " ").title()
    try:
        name = _scan_display_name((home / "profile.yaml").read_text()) or name
    except OSError:
        pass
    uid = "mac:" + key
    agent = dict(
        id=uid,
        name=name,
        parent=None,
        source="mac",
        state="idle" if online else "offline",
        last=None,
        detail="Gateway online" if online else "Gateway not running",
    )
    rows = [agent]
    try:
        with closing(
            sqlite3.connect(
                (home / "state.db").as_uri() + "?mode=ro", uri=True, timeout=0.2
            )
        ) as conn:
            agent["last"] = conn.execute(
                "select max(last_activity_at) from sessions"
            ).fetchone()[0]
            jobs = conn.execute(
                """select id,source,turn_started_at,last_activity_at,parent_session_id from sessions
              where ended_at is null and (turn_started_at is not null or last_activity_at>?) order by rowid""",
                (now - 120,),
            ).fetchall()
            titles = {}
            actions = {}
            for sid, _, start, last, _ in jobs:
                try:
                    titles[sid] = clean(
                        conn.execute(
                            "select title from sessions where id=?", (sid,)
                        ).fetchone()[0]
                    )
                except sqlite3.Error:
                    pass
                try:
                    if not titles.get(sid) or re.match(
                        r"^Subagent[ :·#-]", titles[sid], re.I
                    ):
                        titles[sid] = project_hint(conn, sid, start or now - 120)
                    call = conn.execute(
                        "select tool_name from messages where session_id=? and role='tool' and timestamp>=? order by id desc limit 1",
                        (sid, max(start or 0, now - 120)),
                    ).fetchone()
                    if call:
                        actions[sid] = ACTIONS.get(call[0], "")
                except sqlite3.Error:
                    pass
            try:
                leases = {
                    r[0]
                    for r in conn.execute(
                        "select conversation_id from session_turn_leases where expires_at>?",
                        (now,),
                    )
                }
            except sqlite3.Error:
                leases = set()
            try:
                delegated = conn.execute(
                    """select delegation_id,coalesce(updated_at,dispatched_at) from async_delegations where state in ('running','dispatched','pending') and completed_at is null and coalesce(updated_at,dispatched_at)>?""",
                    (now - 3600,),
                ).fetchall()
            except sqlite3.Error:
                delegated = []
    except sqlite3.Error:
        agent.update(state="unknown", detail="No readable session database")
        return rows
    children = []
    turns = 0
    focus = []
    for sid, src, start, last, parent in jobs:
        direct = bool(start and (sid in leases or start > now - 3600))
        recent = bool(last and last > now - 120)
        if src == "subagent" and (recent or direct):
            children.append((sid, last or start, parent))
        elif direct or (src in ("kanban", "cron") and recent):
            turns += 1
            focus.append((last or start or 0, sid, src))
    aggregate = bool(delegated and not children)
    if aggregate:
        children.extend((i, last, None) for i, last in delegated)
    if children or turns:
        agent.update(
            state="working",
            detail=f"{turns} active turn(s) · {len(children)} worker(s)",
        )
    if focus:
        _, sid, src = max(focus)
        agent["task"] = (
            titles.get(sid)
            or actions.get(sid)
            or {"cron": "Scheduled run", "kanban": "Board assignment"}.get(src)
            or "Task title unavailable"
        )
        if titles.get(sid):
            agent["action"] = actions.get(sid, "")
        if turns > 1:
            agent["task"] += f" (+{turns - 1} more)"
    elif children:
        agent["task"] = "Coordinating workers"
    keys = {
        sid: uid + ":" + hashlib.sha256(sid.encode()).hexdigest()[:16]
        for sid, _, _ in children
    }
    for n, (sid, last, parent) in enumerate(children, 1):
        rows.append(
            dict(
                id=keys[sid],
                task=titles.get(sid) or actions.get(sid) or "Delegated work",
                action=actions.get(sid, "") if titles.get(sid) else "",
                parent=keys.get(parent, uid),
                source="mac",
                name=("Delegation " if aggregate else "Worker ") + str(n),
                last=last,
                state="working",
                detail="Active delegation · individual workers not visible"
                if aggregate
                else "Recent open Hermes subagent",
            )
        )
    return rows


def local():
    live = alive(HOME)
    now = time.time()
    rows = profile(HOME, "default", bool(live), now) if HOME.is_dir() else []
    for p in sorted((HOME / "profiles").glob("*")):
        if (
            re.fullmatch("[a-z0-9][a-z0-9_-]{0,63}", p.name)
            and not (p.parent / ".deleted" / p.name).exists()
            and any(
                (p / f).exists() for f in ("state.db", "config.yaml", "profile.yaml")
            )
        ):
            rows.extend(profile(p, p.name, p.name in live or bool(alive(p)), now))
    return rows, dict(
        id="mac",
        name="Hermes · Mac",
        status=("partial" if any(x["state"] == "unknown" for x in rows) else "live")
        if rows
        else "unavailable",
        detail="Read-only local session metadata. Open workers expire after two minutes of silence unless a turn is active.",
    )


def cloud(folder, now):
    source = dict(
        id="cloud",
        name="Hermes Cloud",
        status="unavailable",
        detail="Open Hermes Desktop with the Studio Floor relay enabled.",
    )
    try:
        folder.mkdir(exist_ok=True, parents=True)
        (folder / "viewer.txt").write_text(str(round(now * 1000)))
        packet = json.loads((folder / "cloud.json").read_text())
        rows = packet["rows"]
        if abs(now - packet["at"]) > 22:
            for r in rows:
                r.pop("task", None)
                r.pop("action", None)
                r.update(state="unknown", detail="Last known desk · relay paused")
            source.update(
                status="offline",
                detail="No fresh relay data. Keep Hermes Desktop open.",
            )
        elif packet["ok"]:
            source.update(
                status="live" if packet.get("children") else "partial",
                detail="Office 3D reports recent activity, not exact turns. Workers depend on session visibility."
                if packet.get("children")
                else "Worker coverage may be incomplete. Showing available sessions and delegation signals.",
            )
        elif rows:
            source.update(
                status="partial",
                detail="Roster connected. Waiting for cloud activity data.",
            )
        return rows, source
    except (OSError, KeyError, ValueError, TypeError):
        return [], source


lock = threading.Lock()
cache = {}
FEEDS = {"mac": "Hermes · Mac", "cloud": "Hermes Cloud", "codex": "Codex · Mac"}


def snapshot(enabled=frozenset(FEEDS)):
    with lock:
        stamp = time.monotonic()
        if enabled in cache and stamp - cache[enabled][0] < 2:
            return cache[enabled][1]
        rows = []
        sources = []
        for key, name in FEEDS.items():
            if key not in enabled:
                sources.append(
                    dict(
                        id=key,
                        name=name,
                        status="off",
                        detail="Paused in this browser.",
                    )
                )
                continue
            try:
                if key == "codex":
                    import codex_feed

                    more, feeds = codex_feed.collect()
                else:
                    more, feed = local() if key == "mac" else cloud(DATA, time.time())
                    feeds = [feed]
                rows.extend(more)
                sources.extend(feeds)
            except Exception as exc:
                sources.append(
                    dict(
                        id=key,
                        name=name,
                        status="unavailable",
                        detail="Collector unavailable: " + type(exc).__name__,
                    )
                )
        result = dict(at=time.time(), agents=rows, sources=sources)
        cache[enabled] = (stamp, result)
        return result


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if (
            self.headers.get("Host") not in [f"127.0.0.1:{PORT}", f"localhost:{PORT}"]
            or self.headers.get("Sec-Fetch-Site") == "cross-site"
            and self.path != "/"
        ):
            return self.send_error(403)
        path = urlparse(self.path).path
        if path == "/api/status":
            if self.headers.get("X-Studio") != "1":
                return self.send_error(403)
            enabled = frozenset(
                self.headers.get("X-Studio-Sources", ",".join(FEEDS)).split(",")
            ).intersection(FEEDS)
            body = json.dumps(snapshot(enabled), allow_nan=False).encode()
            mime = "application/json"
        elif path == "/":
            body = (ROOT / "dist/index.html").read_bytes()
            mime = "text/html; charset=utf-8"
        elif path == "/health":
            body = b"studio-floor"
            mime = "text/plain"
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'none'; connect-src 'self' data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; frame-ancestors 'none'; base-uri 'none'",
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Studio Floor on http://127.0.0.1:{PORT}", flush=True)
    import sys, subprocess

    if "--open" in sys.argv:
        subprocess.Popen(["/usr/bin/open", f"http://127.0.0.1:{PORT}/"])
    print("Keep this window open. Press Control-C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
