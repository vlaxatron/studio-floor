"""Read only turn state, timestamps, nicknames and parent links. No rollouts or messages."""

from contextlib import closing
import hashlib, os, re, sqlite3, time
from pathlib import Path
from activity import clean, ACTIONS


def latest(home, stem):
    return max(
        (p for p in home.glob(stem + "_*.sqlite") if p.stem.split("_")[-1].isdigit()),
        key=lambda p: int(p.stem.split("_")[-1]),
        default=None,
    )


def uid(key):
    return "codex:" + hashlib.sha256(key.encode()).hexdigest()[:16]


def collect(home=None, now=None):
    home = (
        Path(home or os.environ.get("CODEX_HOME") or Path.home() / ".codex")
        .expanduser()
        .resolve()
    )
    now = now if now is not None else time.time()
    state = latest(home, "state")
    history = latest(home, "thread_history")
    info = dict(
        id="codex",
        name="Codex · Mac",
        status="unavailable",
        detail="No local Codex turn database. Ordinary ChatGPT conversations are not monitored.",
    )
    sources = [
        info,
        dict(
            id="tasks",
            name="Codex · other devices",
            status="unavailable",
            detail="No supported account-wide activity feed detected. Remote machines are not counted.",
        ),
    ]
    if not state:
        return [], sources
    desk = dict(
        id="codex:app",
        name="Codex",
        source="codex",
        parent=None,
        last=None,
        state="unknown",
        detail="Local turn state unavailable",
    )
    if not history:
        info.update(
            status="partial",
            detail="This version has no paginated turn history. Recent files do not prove activity.",
        )
        return [desk], sources
    try:
        with closing(
            sqlite3.connect(state.as_uri() + "?mode=ro", uri=True, timeout=0.25)
        ) as con:
            con.execute("attach database ? as hist", (history.as_uri() + "?mode=ro",))
            con.execute("pragma query_only=on")
            last = con.execute(
                "select max(updated_at) from threads where archived=0"
            ).fetchone()[0]
            rows = con.execute(
                """select t.id,t.thread_source,t.updated_at,t.agent_nickname,
                coalesce(e.parent_thread_id,t.attached_thread_parent_id),max(h.started_at)
                from hist.thread_turns h join threads t on t.id=h.thread_id
                left join thread_spawn_edges e on e.child_thread_id=t.id
                where t.archived=0 and h.status='inProgress' and h.completed_at is null
                and (t.updated_at>? or h.started_at>?) group by t.id order by 6,t.id""",
                (now - 3600, now - 3600),
            ).fetchall()
            names = {}
            recent = {}
            for key, *_, started in rows:
                try:
                    names[key] = clean(
                        con.execute(
                            "select name from threads where id=?", (key,)
                        ).fetchone()[0]
                    )
                except sqlite3.Error:
                    pass
                try:
                    item = con.execute(
                        """select i.item_type from hist.thread_items i join hist.thread_turns h using(thread_id,turn_id) where i.thread_id=? and h.started_at=? and h.status='inProgress' and i.item_type not in ('userMessage','reasoning') order by i.rollout_ordinal desc limit 1""",
                        (key, started),
                    ).fetchone()
                    if item:
                        recent[key] = ACTIONS.get(item[0], "")
                except sqlite3.Error:
                    pass
    except sqlite3.Error:
        info.update(
            status="partial",
            detail="Local Codex metadata is busy or has an unsupported schema.",
        )
        return [desk], sources
    info.update(
        status="live",
        detail="Codex work recorded on this Mac, including the ChatGPT app. In-progress turns expire after an hour without updates. Ordinary chats are excluded.",
    )
    if not rows:
        desk.update(state="idle", last=last, detail="No current local Codex turns")
        return [desk], sources
    active = {}
    children = {}
    roots = []
    for key, kind, updated, nick, parent, start in rows:
        if not parent and kind == "subagent":
            parent = "unlinked"
        if parent:
            children.setdefault(parent, []).append(key)
        active[key] = (kind, updated, nick, start)
    for key in active:
        if key not in {child for group in children.values() for child in group}:
            roots.append(key)
    roots.extend(k for k in children if k not in active)
    result = []
    seen = set()

    def add(key, parent=None):
        if key in seen:
            return
        seen.add(key)
        kind, updated, nick, start = active.get(key, (None, None, None, None))
        name = (
            "Codex"
            if len(roots) == 1
            else "Codex " + str(len([r for r in result if not r["parent"]]) + 1)
        )
        detail = "Local Codex turn" if kind != "guardian_review" else "Codex review"
        if not start:
            detail = "Parent thread · no current turn"
        if parent:
            name = (
                nick
                if nick and re.fullmatch(r"[\w .-]{1,28}", nick)
                else "Worker " + str(1 + children[parent].index(key))
            )
            detail = "Local Codex subagent"
        topic = names.get(key) or (
            "Supporting: " + names[parent] if names.get(parent) else ""
        )
        result.append(
            dict(
                id=uid(key),
                task=(topic or recent.get(key) or detail) if start else "",
                action=recent.get(key, "") if topic and start else "",
                name=name,
                source="codex",
                state=(
                    "working" if start else "unknown" if key == "unlinked" else "idle"
                ),
                parent=uid(parent) if parent else None,
                last=updated or start,
                detail=detail,
            )
        )
        for sub in children.get(key, []):
            add(sub, key)

    for key in roots:
        add(key)
    for key in active:
        add(key)
    return result, sources
