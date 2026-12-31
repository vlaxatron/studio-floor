// Coordinates shared by the room and the navigation graph, in floor units.
export const areas = ["Café", "Reading nook", "Arcade"];
export const rowZ = (i) => -3.92 + i * 4;
export const spots = Array.from({ length: 9 }, (_, i) => {
  const j = i % 3,
    x = [-5.98, -3.63, -1.52][Math.floor(i / 3)],
    z = rowZ(j);
  return {
    id: "rest" + i,
    area: areas[j],
    x,
    z,
    y: i >= 6 || j === 2 ? 0.7 : j === 1 ? 0.93 : 0.86,
    yaw: i >= 6 ? -0.68 : j === 2 ? -0.56 : j === 1 ? 0.28 : 0.05,
    seated: i < 6 && j !== 2,
    exit: [
      { x, z: z + 1.92 },
      { x: 0, z: z + 1.92 },
    ],
  };
});
export function desk(i) {
  const x = 1.82 + (i % 2) * 4.3,
    z = rowZ(Math.floor(i / 2));
  return {
    id: "desk" + i,
    area: "Workspace",
    x,
    y: 0.85,
    z: z - 0.54,
    yaw: 0.34,
    seated: true,
    exit: [
      { x: x - 1.82, z: z - 0.54 },
      { x: x - 1.82, z: z + 1.92 },
      { x: 0, z: z + 1.92 },
    ],
  };
}
export function nextStop(current, taken, seed) {
  const free = spots.filter((s) => s.area !== current.area && !taken.has(s.id));
  return free[seed % free.length];
}
export function route(from, to) {
  const path = [...from.exit, ...[...to.exit].reverse(), to];
  return {
    x: from.x,
    z: from.z,
    y: from.y,
    yaw: from.yaw,
    area: from.area,
    path,
    goal: to,
    stride: 0,
  };
}
// Mid-walk changes take the nearest valid aisle back, not a diagonal across furniture.
export function redirect(w, to) {
  const old = w.path.findIndex((p) => p.x === 0);
  const exit =
    old >= 0 ? w.path.slice(0, old + 1) : w.goal.exit.slice(w.path.length - 1);
  return route({ ...w, exit }, to);
}
// Sidestep while two walkers share an aisle. Keep the passing side stable
// through the midpoint and don't change the waypoints used for redirects.
const passing = new WeakMap();
export function passingOffsets(walks) {
  const offsets = walks.map(() => ({ x: 0, z: 0 }));
  for (let i = 0; i < walks.length; i++) {
    const a = walks[i];
    if (!a) continue;
    if (!passing.has(a)) passing.set(a, new WeakMap());
    const sides = passing.get(a);
    for (let j = i + 1; j < walks.length; j++) {
      const b = walks[j];
      if (!b) continue;
      const dx = a.x - b.x,
        dz = a.z - b.z,
        d = Math.hypot(dx, dz);
      if (d >= 2.5) {
        sides.delete(b);
        continue;
      }
      if (!sides.has(b))
        sides.set(b, d ? { x: -dz / d, z: dx / d } : { x: 1, z: 0 });
      const dir = sides.get(b),
        along = dx * dir.x + dz * dir.z,
        across = dx * dir.z - dz * dir.x;
      const clearance = Math.sqrt(Math.max(0, 1.38 ** 2 - across ** 2));
      const shift = Math.max(0, clearance - along, (2.5 - d) * 0.38) / 2;
      for (const axis of ["x", "z"]) {
        offsets[i][axis] += dir[axis] * shift;
        offsets[j][axis] -= dir[axis] * shift;
      }
    }
  }
  return offsets;
}
export function advance(w, dt) {
  let left = Math.min(dt, 0.12) * 2.9;
  while (w.path.length && left > 0) {
    const p = w.path[0],
      dx = p.x - w.x,
      dz = p.z - w.z,
      d = Math.hypot(dx, dz);
    if (d < 1e-6) {
      w.path.shift();
      continue;
    }
    const amount = Math.min(left, d);
    w.x += (dx * amount) / d;
    w.z += (dz * amount) / d;
    left -= amount;
    w.stride += amount * 5.3;
    w.y = 0.685 + 0.055 * Math.abs(Math.sin(w.stride));
    const angle = Math.atan2(dx, dz) - w.yaw;
    w.yaw +=
      Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, dt * 14);
    if (amount >= d) w.path.shift();
  }
  if (!w.path.length) {
    const { x, y, z, area, yaw } = w.goal;
    Object.assign(w, { x, y, z, area, yaw });
  }
  return w;
}
