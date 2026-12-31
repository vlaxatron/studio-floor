import assert from "node:assert/strict";
import fs from "node:fs";
assert(fs.existsSync("bridge.js"), "Desktop relay missing");
const code = fs
  .readFileSync("bridge.js", "utf8")
  .replace(/import .* from .*/, "")
  .replace("export default", "return ");
const proto = Function(
  "host",
  "window",
  code,
)(
  {
    agents: async () => ({
      agents: [
        { connectionId: "north", connectionKind: "cloud", profile: "default" },
      ],
    }),
  },
  {
    hermesDesktop: {
      api: async ({ path, passive }) =>
        passive || path.includes("source=subagent")
          ? Promise.reject(new Error("Passive"))
          : path.includes("plugins")
            ? [
                {
                  profile: "default",
                  display_name: "A",
                  online: true,
                  busy: true,
                },
              ]
            : {
                profiles_truncated: { default: false },
                sessions: [
                  {
                    profile: "default",
                    source: "local",
                    title: "Build the landing page",
                    preview: "SECRET",
                    last_active: Date.now() / 1000,
                  },
                  {
                    profile: "default",
                    source: "subagent",
                    last_active: Date.now() / 1000,
                    id: "child",
                    title: "Fix colors token=SECRET",
                  },
                ],
              },
    },
  },
);
let data;
proto.register({
  setInterval() {},
  onDispose() {},
  files: {
    async writeText(_, n, s) {
      data = s;
    },
  },
});
await new Promise((r) => setTimeout(r, 30));
assert(!data.includes("SECRET"));
assert.equal(JSON.parse(data).rows.length, 2);
assert.equal(JSON.parse(data).rows[1].parent, JSON.parse(data).rows[0].id);
assert.equal(JSON.parse(data).children, true);
assert.equal(JSON.parse(data).rows[0].task, "Build the landing page");
assert.ok(JSON.parse(data).rows[1].task.startsWith("Fix colors"));
