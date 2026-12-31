import assert from "node:assert/strict";
import { existsSync } from "node:fs";
assert(existsSync("web/walk.mjs"), "missing walking routes");
const { spots, route, advance, nextStop, desk, areas } =
  await import("./web/walk.mjs");
assert.equal(new Set(spots.map((s) => s.area)).size, 3);
assert(spots.length > 6);
for (let i = 0; i < 6; i++) {
  const taken = new Set(spots.slice(0, 6).map((s) => s.id));
  const target = nextStop(spots[i], taken, i);
  assert(target && !taken.has(target.id) && target.area !== spots[i].area);
  for (const [a, b] of [
    [desk(i), spots[i]],
    [spots[i], desk(i)],
    [spots[i], target],
  ]) {
    const w = route(a, b);
    let p = a,
      n = 0;
    while (w.path.length && n++ < 1400) {
      let v = advance(w, 0.025);
      assert(Math.hypot(v.x - p.x, v.z - p.z) < 0.12);
      assert(v.y < 1.15 && v.y >= 0.5);
      p = { ...v };
    }
    assert(n > 30 && n < 1400);
    assert(Math.abs(p.x - b.x) < 1e-4 && Math.abs(p.z - b.z) < 1e-4);
    assert.equal(w.area, b.area);
  }
}
const { redirect } = await import("./web/walk.mjs");
let w = route(desk(1), spots[0]);
while (w.path.length > 1) advance(w, 0.05);
advance(w, 0.05);
let back = redirect(w, desk(1));
assert.equal(back.path[0].x, spots[0].x);
assert.equal(back.path[0].z, spots[0].z + 1.92);
w = route(desk(1), spots[0]);
while (w.path.length > 2) advance(w, 0.025);
back = redirect(w, desk(0));
assert.equal(back.path[0].x, 0);
assert(areas.includes("Arcade"));
const { passingOffsets } = await import("./web/walk.mjs");
assert.equal(
  typeof passingOffsets,
  "function",
  "missing shared-aisle handling",
);
for (let i = 0; i < 6; i++)
  for (const spot of spots) {
    const a = route(desk(i), spot),
      b = route(spot, desk(i));
    while (a.path.length || b.path.length) {
      advance(a, 0.025);
      advance(b, 0.025);
      const [p, q] = passingOffsets([a, b]);
      assert(
        Math.hypot(a.x + p.x - b.x - q.x, a.z + p.z - b.z - q.z) > 1.25,
        `swap ${i} / ${spot.id}`,
      );
    }
  }
console.log("Routes, realistic step lengths, arrivals and free spots OK");
