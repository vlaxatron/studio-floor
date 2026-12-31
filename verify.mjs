import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
assert(fs.existsSync("dist/index.html"), "build the standalone viewer");
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1400, height: 890 } });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (x) => {
    if (x.type() === "error") console.log(x.text().slice(0, 130));
  });
  await p.goto("http://127.0.0.1:4178/");
  await p.waitForSelector(".desk");
  await p.waitForTimeout(1300);
  console.log("Live desks", await p.locator(".desk").count());
  assert.equal(await p.locator(".person.working:not(:has(.task))").count(), 0);
  assert.equal(
    await p.locator('.desk.idle:not([data-zone="lounge"])').count(),
    0,
  );
  assert.equal(
    await p.locator('.desk.working:not([data-zone="work"])').count(),
    0,
  );
  await p.screenshot({ path: process.env.TMPDIR + "/studio.png" });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator(".desk").first().click();
  await p.waitForSelector("#inspect:not([hidden])");
  await p.keyboard.press("Escape");
  await p.locator("#night").click();
  await p.locator("#plus").click();
  await p.locator("#reset").click();
  await p.locator("#feeds").click();
  await p.waitForSelector("dialog[open]");
  assert.equal(await p.locator("[role=switch]").count(), 3);
  await p.locator("[data-feed=mac]").click();
  await p.waitForSelector('.person[data-id^="mac:"]', { state: "detached" });
  await p.reload();
  await p.locator("#feeds").click();
  await p.waitForSelector("[data-feed=mac][aria-checked=false]");
  for (let key of ["cloud", "codex"])
    await p.locator(`[data-feed=${key}]`).click();
  await p.waitForSelector("#list .empty");
  assert.equal(await p.locator(".desk").count(), 0);
  for (let key of ["mac", "cloud", "codex"])
    await p.locator(`[data-feed=${key}]`).click();
  await p.keyboard.press("Escape");
  await p.waitForSelector(".desk");
  await p.setViewportSize({ width: 525, height: 800 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: process.env.TMPDIR + "/narrow.png" });
  assert.equal(
    await p.evaluate(() => document.body.scrollWidth <= innerWidth),
    true,
  );
  await p.locator('[data-filter="child"]').click();
  assert.equal(await p.locator(".person:not(.child)").count(), 0);
  await p.locator('[data-filter="working"]').click();
  assert.equal(await p.locator(".person:not(.working)").count(), 0);
  await p.locator('[data-filter="all"]').click();
  // Isolated load test, not displayed in the live viewer.
  let moving = false;
  await p.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        at: Date.now() / 1000,
        sources: [{ id: "mac", name: "Test", status: "live", detail: "" }],
        agents: Array.from({ length: 20 }, (_, i) => ({
          id: "t" + i,
          name: "Desk " + i,
          state: i === 0 && moving ? "working" : "idle",
          task: i === 0 && moving ? "Updating the map" : "",
          source: "mac",
          parent: null,
          detail: "",
        })),
      },
    }),
  );
  await p.locator("#refresh").click();
  await p.waitForSelector("#floors:not([hidden])", { timeout: 12500 });
  assert.equal(
    new Set(
      await p
        .locator(".desk.idle")
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.area)),
    ).size,
    3,
  );
  await p.emulateMedia({ reducedMotion: "no-preference" });
  for (const [state, zone] of [
    [true, "work"],
    [false, "lounge"],
  ]) {
    moving = state;
    await p.locator("#refresh").click();
    await p.waitForSelector(`.desk[data-id=t0][data-zone=${zone}]`);
    await p.waitForSelector(".desk[data-id=t0][data-motion=walking]");
    await p.waitForSelector(".desk[data-id=t0][data-motion=resting]");
    if (state)
      assert.equal(
        await p.locator(".person[data-id=t0] .task").innerText(),
        "Updating the map",
      );
    else
      assert.match(
        await p.locator(".person[data-id=t0] .task").innerText(),
        /Café|Arcade|Reading nook/,
      );
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.locator("#forward").click();
  assert.equal(await p.locator(".desk").first().innerText(), "Desk 6");
  await p.locator(".person").last().click();
  assert.equal(await p.locator(".desk.selected").innerText(), "Desk 19");
  // A full work floor plus spillover must not reserve a seventh desk.
  await p.unroute("**/api/status");
  await p.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        at: Date.now() / 1000,
        sources: [{ id: "mac", name: "Test", status: "live" }],
        agents: Array.from({ length: 7 }, (_, i) => ({
          id: "w" + i,
          name: "Worker " + i,
          state: "working",
          source: "mac",
        })),
      },
    }),
  );
  await p.locator("#refresh").click();
  await p.waitForSelector(".person[data-id=w6]");
  await p.locator(".person[data-id=w0]").click();
  assert.equal(await p.locator(".desk.working").count(), 6);
  await p.locator("#forward").click();
  assert.equal(await p.locator(".desk.working").count(), 1);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
