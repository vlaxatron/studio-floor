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
  console.log(
    await p
      .locator("body")
      .innerText()
      .then((x) => x.slice(0, 500)),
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
  await p.keyboard.press("Escape");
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
  await p.route("**/api/status", (route) =>
    route.fulfill({
      json: {
        at: Date.now() / 1000,
        sources: [{ id: "mac", name: "Test", status: "live", detail: "" }],
        agents: Array.from({ length: 20 }, (_, i) => ({
          id: "t" + i,
          name: "Desk " + i,
          state: "idle",
          source: "mac",
          parent: null,
          detail: "",
        })),
      },
    }),
  );
  await p.locator("#refresh").click();
  await p.waitForSelector("#floors:not([hidden])", { timeout: 12500 });
  await p.locator("#forward").click();
  assert.equal(await p.locator(".desk").first().innerText(), "Desk 9");
  await p.locator(".person").last().click();
  assert.equal(await p.locator(".desk.selected").innerText(), "Desk 19");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
