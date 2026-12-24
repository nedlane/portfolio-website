// Finds a way through cones the car has not driven past yet. It only gets the cones
// seen so far. It joins left and right cones into gates, then walks from gate to gate.
import { CAR, LIMITS, wrap } from "./car.js";
import { measure } from "./solver.js";

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function planAhead(car, seen) {
  const left = seen.filter((c) => c.left), right = seen.filter((c) => !c.left), gates = [];
  for (const l of left) for (const r of right) {
    const wide = Math.hypot(l.x - r.x, l.y - r.y);
    if (wide > 7.5 || wide < CAR.width) continue;
    gates.push({ x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, l, r, wide, facing: Math.atan2(l.y - r.y, l.x - r.x) - Math.PI / 2 });
  }
  const route = [], tried = [];
  let x = car.x, y = car.y, heading = car.yaw;
  for (let step = 0; step < 9; step++) {
    let best = null, bestCost = 1e9;
    for (const g of gates) {
      const dx = g.x - x, dy = g.y - y, d = Math.hypot(dx, dy);
      if (d < 1.1 || d > 7.5) continue;
      const turn = Math.abs(wrap(Math.atan2(dy, dx) - heading)), face = Math.abs(wrap(g.facing - Math.atan2(dy, dx)));
      if (turn > 1.25 || face > 1.2) continue;
      if (step < 4) tried.push([x, y, g.x, g.y]);
      const cost = d + 4.5 * turn + 3 * face + 1.4 * Math.abs(g.wide - 4.6);
      if (cost < bestCost) { bestCost = cost; best = g; }
    }
    if (!best) break;
    heading = Math.atan2(best.y - y, best.x - x);
    x = best.x; y = best.y;
    route.push(best);
  }
  return { route, tried, path: route.length ? routePath(car, route) : null };
}

function routePath(car, route) {
  const pts = [[car.x - Math.cos(car.yaw) * 1.5, car.y - Math.sin(car.yaw) * 1.5], [car.x + Math.cos(car.yaw) * 0.6, car.y + Math.sin(car.yaw) * 0.6], ...route.map((g) => [g.x, g.y])];
  const xs = [], ys = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const steps = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.6));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3);
      xs.push(f(0)); ys.push(f(1));
    }
  }
  const n = xs.length;
  if (n < 4) return null;
  const p = measure({ n, closed: false, x: Float64Array.from(xs), y: Float64Array.from(ys), s: new Float64Array(n + 1), heading: new Float64Array(n), bend: new Float64Array(n), v: new Float64Array(n), ax: new Float64Array(n) });
  p.bend[0] = p.bend[1] = p.bend[2]; p.bend[n - 1] = p.bend[n - 2] = p.bend[n - 3];
  p.heading[0] = p.heading[1]; p.heading[n - 1] = p.heading[n - 2];
  // Slow for real corners, not for small kinks where the plan meets the car, and never go faster than
  // the car can stop in the distance it can see.
  for (let i = 0; i < n; i++) {
    let bend = 0, count = 0;
    for (let j = Math.max(3, i - 4); j <= Math.min(n - 4, i + 4); j++) { bend += p.bend[j]; count++; }
    const corner = clamp(Math.sqrt((LIMITS.grip * 0.55) / Math.max(Math.abs(bend / Math.max(1, count)), 0.02)), 4, 7);
    p.v[i] = Math.min(corner, Math.sqrt(LIMITS.brake * Math.max(0, p.s[n - 1] - p.s[i] - 1)));
  }
  return p;
}
