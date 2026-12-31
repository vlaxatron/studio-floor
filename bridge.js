import { host } from "@hermes/plugin-sdk";
// Derived from the Office 3D multi-machine query. Only refresh while the Mac viewer requests it.
function topic(row) {
  const label = typeof row?.title === "string" ? row.title.trim() : "";
  if (!label || /^(bot chat|new chat|untitled|new session)$/i.test(label))
    return "";
  return label
    .split(
      /\b(?:api[_ -]?key|token|password|secret|authorization|bearer|passphrase|credential|sk-[\w-]+)\b|[<{`]/i,
    )[0]
    .replace(/\S*(?:[/\\@=]|[a-zA-Z0-9_-]{25}|\d{6})\S*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 88);
}
export default {
  id: "studio-floor",
  name: "Studio Floor relay",
  defaultEnabled: true,
  register(ctx) {
    const names = new Map();
    let running = false,
      stopped = false;
    ctx.onDispose(() => {
      stopped = true;
    });
    async function tick() {
      if (running || stopped) return;
      running = true;
      try {
        if (ctx.files.readText) {
          const ping = await ctx.files.readText("data", "viewer.txt");
          if (!ping.ok || !(Math.abs(Date.now() - Number(ping.text)) < 30000))
            return;
        }
        const roster = await host.agents(),
          agents = roster.agents || [];
        const ids = [
          ...new Set(
            [...agents, ...(roster.sources || [])]
              .filter((a) => (a.connectionKind || a.kind) === "cloud")
              .map((a) => a.connectionId)
              .filter(Boolean),
          ),
        ];
        const groups = await Promise.all(
          ids.map(async (connectionId) => {
            const get = (path) =>
              window.hermesDesktop
                .api({
                  connectionId,
                  profile: "default",
                  path,
                  passive: false,
                  timeoutMs: 14000,
                })
                .catch(() => null);
            const [office, list] = await Promise.all([
              get("/api/plugins/office-3d/state"),
              get(
                // A named source disables Hermes subagent inclusion. Filter the visible list in memory instead.
                "/api/profiles/sessions?limit=100&min_messages=0&order=recent",
              ),
            ]);
            const people = agents.filter(
                (a) => a.connectionId === connectionId,
              ),
              states = new Map(
                (Array.isArray(office) ? office : []).map((r) => [
                  r.profile,
                  r,
                ]),
              );
            const profiles = new Set([
              ...states.keys(),
              ...people.map((a) => a.targetProfile || a.profile),
            ]);
            const rows = [];
            for (const profile of profiles) {
              const id = "cloud:" + connectionId + ":" + profile,
                a = people.find(
                  (a) => (a.targetProfile || a.profile) === profile,
                ),
                r = states.get(profile);
              const name =
                a?.profileMetadata?.title ||
                r?.display_name ||
                a?.profileMetadata?.display_name ||
                names.get(id) ||
                a?.handle?.replace(/^@/, "") ||
                profile;
              names.set(id, name);
              const state = !r
                ? "unknown"
                : r.busy
                  ? "working"
                  : r.online
                    ? "idle"
                    : "offline";
              const current = (list?.sessions || []).find(
                (x) =>
                  (x.profile || x.profile_name || "default") === profile &&
                  x.source !== "subagent" &&
                  x.ended_at == null &&
                  Date.now() / 1000 -
                    (x.last_active || x.last_activity_at || x.started_at) <
                    120,
              );
              rows.push({
                task:
                  state === "working"
                    ? topic(current) ||
                      (r?.delegated_sessions
                        ? "Coordinating workers"
                        : "Recent activity · no title")
                    : "",
                id,
                name,
                source: "cloud",
                state,
                last: r?.last_session_activity || null,
                parent: null,
                detail: r
                  ? "Office 3D · recent session activity"
                  : "Roster only · no live status",
              });
              const children = (list?.sessions || []).filter(
                (x) =>
                  (x.profile || x.profile_name || "default") === profile &&
                  x.source === "subagent" &&
                  x.ended_at == null &&
                  Date.now() / 1000 -
                    (x.last_active || x.last_activity_at || x.started_at) <
                    120,
              );
              children.forEach((x, i) =>
                rows.push({
                  task: topic(x) || "Delegated work",
                  id: id + ":worker:" + i,
                  parent: id,
                  name: "Worker " + (i + 1),
                  source: "cloud",
                  state: "working",
                  last: x.last_active || x.last_activity_at || x.started_at,
                  detail: "Recent unended subagent session",
                }),
              );
              if (
                !children.length &&
                r?.delegated_sessions > 0 &&
                !list?.sessions?.some(
                  (x) =>
                    x.source === "subagent" &&
                    x.ended_at == null &&
                    Date.now() / 1000 -
                      (x.last_active || x.last_activity_at || x.started_at) <
                      120,
                )
              )
                rows.push({
                  id: id + ":delegated",
                  parent: id,
                  name: "Delegated work",
                  source: "cloud",
                  state: "working",
                  last: null,
                  detail: "Aggregate signal · individual workers unavailable",
                });
            }
            return {
              rows,
              ok: states.size > 0,
              children:
                Array.isArray(list?.sessions) &&
                list?.profiles_truncated !== true &&
                !Object.values(list?.profiles_truncated || {}).some(Boolean) &&
                !Object.keys(list?.errors || {}).length,
            };
          }),
        );
        if (!stopped)
          await ctx.files.writeText(
            "data",
            "cloud.json",
            JSON.stringify({
              at: Date.now() / 1000,
              rows: groups.flatMap((g) => g.rows),
              ok: groups.length > 0 && groups.every((g) => g.ok),
              children: groups.every((g) => g.children),
            }),
          );
      } catch {
      } finally {
        running = false;
      }
    }
    tick();
    ctx.setInterval(tick, 5000);
  },
};
