// Isolated screenshot + animation smoke test. Never contacts the local status server.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const agents = [
  ["mac", "Piper", "Reviewing the onboarding flow"],
  ["mac", "Mica"],
  ["mac", "Finch"],
  ["cloud", "Nova", "Drawing the city map"],
  ["cloud", "Juniper"],
  ["codex", "Codex", "Refining the room lighting"],
  ["codex", "Scout", "Testing walking routes", "Codex"],
].map(([source, name, task, parent]) => ({
  id: name,
  name,
  task,
  parent,
  source,
  state: task ? "working" : "idle",
  detail: "Sample agent",
}));
const sources = ["Hermes · Mac", "Hermes Cloud", "Codex · Mac"].map(
  (name, i) => ({
    name,
    id: ["mac", "cloud", "codex"][i],
    status: "live",
    detail: "Illustrative data",
  }),
);
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 920 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.host !== "example.test") return route.abort();
    if (u.pathname === "/api/status")
      return route.fulfill({
        json: { agents, sources, at: Date.now() / 1000 },
      });
    if (u.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: fs.readFileSync("dist/index.html"),
      });
    return route.abort();
  });
  await p.goto("http://example.test/");
  await p.waitForSelector(".desk");
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.locator(".desk").count(), agents.length);
  await p.waitForTimeout(550);
  if (process.argv.includes("--capture"))
    await p.screenshot({ path: "docs/studio.png" });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  const idle = p.locator(".desk.idle[data-motion=walking]").first();
  await idle.waitFor({ timeout: 22000 });
  const id = await idle.getAttribute("data-id");
  const badge = p.locator(`.desk[data-id="${id}"]`),
    dest = await badge.getAttribute("data-area");
  const start = await badge.boundingBox();
  await p.waitForTimeout(900);
  const end = await badge.boundingBox();
  assert(Math.hypot(start.x - end.x, start.y - end.y) > 4);
  await p.waitForSelector(`.desk[data-id="${id}"][data-motion=resting]`);
  await p.locator(`.person[data-id="${id}"]`).click();
  await p.locator(".visit").click();
  await p.waitForSelector(`.desk[data-id="${id}"][data-motion=walking]`);
  assert.notEqual(await badge.getAttribute("data-area"), dest);
  assert.deepEqual(errors, []);
  console.log("Automatic walk, displacement, arrival and manual walk passed.");
} finally {
  await b.close();
}
