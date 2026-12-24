// Finds a racing line between the cones, then a speed for every point on it.
//
// The line is one offset per station: 0 is the left boundary and 1 is the right.
// Bending is quadratic in those offsets, so each sweep moves every station to its
// own best value inside its limits. A few candidates trade bending against length,
// and the one with the quickest lap wins.
import { CAR, LIMITS } from "./car.js";

const SUB = 5; // stations per gate
const BENDS = [0.0015, 0.008, 0.03, 0.09]; // how much each candidate cares about length

export function buildCorridor(cones) {
  const gates = cones.length / 2, n = gates * SUB;
  const c = { n, lx: new Float64Array(n), ly: new Float64Array(n), dx: new Float64Array(n), dy: new Float64Array(n), lo: new Float64Array(n), hi: new Float64Array(n), h: new Float64Array(n), blocked: null };
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / SUB), t = (i % SUB) / SUB, k = (g + 1) % gates;
    const l0 = cones[2 * g], l1 = cones[2 * k], r0 = cones[2 * g + 1], r1 = cones[2 * k + 1];
    c.lx[i] = l0.x + (l1.x - l0.x) * t;
    c.ly[i] = l0.y + (l1.y - l0.y) * t;
    c.dx[i] = r0.x + (r1.x - r0.x) * t - c.lx[i];
    c.dy[i] = r0.y + (r1.y - r0.y) * t - c.ly[i];
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    const tx = c.lx[b] + c.dx[b] / 2 - c.lx[a] - c.dx[a] / 2, ty = c.ly[b] + c.dy[b] / 2 - c.ly[a] - c.dy[a] / 2;
    const tl = Math.hypot(tx, ty) || 1e-6, across = (tx * -c.dy[i] + ty * c.dx[i]) / tl; // clear width, signed
    const margin = (CAR.width / 2 + CAR.coneRadius + CAR.clearance) / Math.max(across, 1e-6);
    if (margin > 0.5 && !c.blocked) c.blocked = { station: i, reason: across < 0.2 ? "crossed" : "narrow" };
    c.lo[i] = Math.min(margin, 0.5);
    c.hi[i] = 1 - c.lo[i];
  }
  setSpacing(c, null);
  return c;
}

function setSpacing(c, a) {
  for (let i = 0; i < c.n; i++) {
    const j = (i + 1) % c.n, ai = a ? a[i] : 0.5, aj = a ? a[j] : 0.5;
    c.h[i] = Math.max(0.15, Math.hypot(c.lx[j] + c.dx[j] * aj - c.lx[i] - c.dx[i] * ai, c.ly[j] + c.dy[j] * aj - c.ly[i] - c.dy[i] * ai));
  }
}

// One pass over every `stride`th station. Returns the largest move.
export function sweep(c, a, stride, lengthCost) {
  const m = Math.floor(c.n / stride);
  let biggest = 0;
  const at = (k) => ((k + m) % m) * stride;
  const gap = (k) => { let s = 0; for (let q = 0, i = at(k); q < stride; q++) s += c.h[(i + q) % c.n]; return s; };
  for (let k = 0; k < m; k++) {
    const i = at(k), i1 = at(k - 1), i2 = at(k - 2), j1 = at(k + 1), j2 = at(k + 2);
    const ha = stride === 1 ? c.h[i2] : gap(k - 2), hb = stride === 1 ? c.h[i1] : gap(k - 1), hc = stride === 1 ? c.h[i] : gap(k), hd = stride === 1 ? c.h[j1] : gap(k + 1);
    const X = (q) => c.lx[q] + c.dx[q] * a[q], Y = (q) => c.ly[q] + c.dy[q] * a[q];
    const x2 = X(i2), y2 = Y(i2), x1 = X(i1), y1 = Y(i1), u1 = X(j1), v1 = Y(j1), u2 = X(j2), v2 = Y(j2);
    const ox = c.lx[i], oy = c.ly[i], dx = c.dx[i], dy = c.dy[i];
    // The three bends this station touches, split into coefficient * p + remainder.
    const k0 = 1 / hb, k1 = -(1 / hb + 1 / hc), k2 = 1 / hc;
    const w0 = 2 / (ha + hb), w1 = 2 / (hb + hc), w2 = 2 / (hc + hd);
    const rx0 = -x1 / hb - (x1 - x2) / ha + k0 * ox, ry0 = -y1 / hb - (y1 - y2) / ha + k0 * oy;
    const rx1 = u1 / hc + x1 / hb + k1 * ox, ry1 = v1 / hc + y1 / hb + k1 * oy;
    const rx2 = (u2 - u1) / hd - u1 / hc + k2 * ox, ry2 = (v2 - v1) / hd - v1 / hc + k2 * oy;
    let num = w0 * k0 * (dx * rx0 + dy * ry0) + w1 * k1 * (dx * rx1 + dy * ry1) + w2 * k2 * (dx * rx2 + dy * ry2);
    let den = (w0 * k0 * k0 + w1 * k1 * k1 + w2 * k2 * k2);
    num += lengthCost * ((dx * (ox - x1) + dy * (oy - y1)) / hb + (dx * (ox - u1) + dy * (oy - v1)) / hc);
    den += lengthCost * (1 / hb + 1 / hc);
    let next = -num / (den * (dx * dx + dy * dy) + 1e-12);
    next = a[i] + 1.5 * (next - a[i]);
    next = next < c.lo[i] ? c.lo[i] : next > c.hi[i] ? c.hi[i] : next;
    const move = Math.abs(next - a[i]);
    if (move > biggest) biggest = move;
    a[i] = next;
  }
  return biggest;
}

function fillBetween(c, a, stride) {
  const m = Math.floor(c.n / stride);
  for (let k = 0; k < m; k++) {
    const i = k * stride, end = k === m - 1 ? c.n : i + stride, next = a[k === m - 1 ? 0 : i + stride];
    for (let q = i + 1; q < end; q++) a[q] = Math.min(c.hi[q], Math.max(c.lo[q], a[i] + ((next - a[i]) * (q - i)) / (end - i)));
  }
}

export function solveOffsets(c, start, lengthCost, effort = 1) {
  const a = start ? Float64Array.from(start) : new Float64Array(c.n).fill(0.5);
  for (let i = 0; i < c.n; i++) a[i] = Math.min(c.hi[i], Math.max(c.lo[i], a[i]));
  setSpacing(c, a);
  for (const [stride, count] of [[SUB, 60], [2, 60], [1, 60]]) {
    for (let q = 0; q < count * effort; q++) if (sweep(c, a, stride, lengthCost) < 2e-5) break;
    if (stride > 1) fillBetween(c, a, stride);
  }
  return a;
}

export function toPath(c, a) {
  const n = c.n, p = { n, closed: true, x: new Float64Array(n), y: new Float64Array(n), s: new Float64Array(n + 1), heading: new Float64Array(n), bend: new Float64Array(n), v: new Float64Array(n), ax: new Float64Array(n) };
  for (let i = 0; i < n; i++) { p.x[i] = c.lx[i] + c.dx[i] * a[i]; p.y[i] = c.ly[i] + c.dy[i] * a[i]; }
  return measure(p);
}

export function measure(p) {
  const n = p.n, raw = new Float64Array(n);
  for (let i = 0; i < n; i++) p.s[i + 1] = p.s[i] + Math.hypot(p.x[(i + 1) % n] - p.x[i], p.y[(i + 1) % n] - p.y[i]);
  p.length = p.s[n];
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    const ax = p.x[i] - p.x[a], ay = p.y[i] - p.y[a], bx = p.x[b] - p.x[i], by = p.y[b] - p.y[i];
    p.heading[i] = Math.atan2(by + ay, bx + ax);
    raw[i] = (2 * (ax * by - ay * bx)) / (Math.hypot(ax, ay) * Math.hypot(bx, by) * Math.hypot(ax + bx, ay + by) + 1e-9);
  }
  for (let i = 0; i < n; i++) p.bend[i] = (raw[(i + n - 1) % n] + 2 * raw[i] + raw[(i + 1) % n]) / 4;
  return p;
}

// The fastest speed grip allows at each point, then what braking and drive allow between them.
export function setSpeeds(p, stopStation = -1) {
  const n = p.n, { grip, drive, brake, top } = LIMITS;
  for (let i = 0; i < n; i++) p.v[i] = Math.min(top, Math.sqrt(grip / Math.max(Math.abs(p.bend[i]), 1e-4)));
  if (stopStation >= 0) p.v[stopStation] = 0;
  // What cornering leaves over. Power waits until the car is unwinding out of the corner.
  const left = (v, bend) => Math.max(0, 1 - Math.abs((v * v * bend) / grip) ** 1.6);
  for (let q = 2 * n - 1; q >= 0; q--) {
    const i = q % n, j = (i + 1) % n, ds = p.s[i + 1] - p.s[i];
    p.v[i] = Math.min(p.v[i], Math.sqrt(p.v[j] ** 2 + 2 * brake * left(p.v[j], p.bend[j]) * ds + 1e-6));
  }
  for (let q = 0; q < 2 * n; q++) {
    const i = q % n, j = (i + 1) % n, ds = p.s[i + 1] - p.s[i];
    const pull = drive * Math.min(1, 14 / Math.max(p.v[i], 1)) * left(p.v[i], p.bend[i]);
    p.v[j] = Math.min(p.v[j], Math.sqrt(p.v[i] ** 2 + 2 * pull * ds + 1e-6));
  }
  p.time = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ds = p.s[i + 1] - p.s[i];
    p.ax[i] = (p.v[j] ** 2 - p.v[i] ** 2) / (2 * ds);
    p.time += (2 * ds) / Math.max(p.v[i] + p.v[j], 0.4);
  }
  return p;
}

// Drives the car's outline along the line and looks for any cone inside it.
export function findContact(p, cones) {
  const front = CAR.length * 0.62 + CAR.coneRadius, back = CAR.length * 0.38 + CAR.coneRadius, side = CAR.width / 2 + CAR.coneRadius;
  for (let i = 0; i < p.n; i++) {
    const cos = Math.cos(p.heading[i]), sin = Math.sin(p.heading[i]);
    for (const cone of cones) {
      const x = cone.x - p.x[i], y = cone.y - p.y[i];
      if (x > 5 || x < -5 || y > 5 || y < -5) continue;
      const along = x * cos + y * sin, across = -x * sin + y * cos;
      if (along < front && along > -back && Math.abs(across) < side) return { station: i, reason: "cone", cone: cone.id };
    }
  }
  return null;
}

// Full solve. Falls back to the centreline if the fast line touches a cone, and says
// where and why the car must stop if neither gets through.
export function solve(cones, warm, quick = false) {
  const c = buildCorridor(cones), attempts = quick ? [warm?.lengthCost ?? BENDS[1]] : BENDS;
  let best = null;
  for (const cost of attempts) {
    const offsets = solveOffsets(c, warm?.offsets, cost, quick ? 0.7 : 3);
    const path = setSpeeds(toPath(c, offsets));
    if (!best || path.time < best.path.time) best = { offsets, path, lengthCost: cost };
  }
  let blocked = c.blocked, kind = "racing";
  if (!blocked) {
    for (let retry = 0; retry < 3 && findContact(best.path, cones); retry++) {
      const hit = findContact(best.path, cones).station;
      for (let q = -4; q <= 4; q++) { const i = (hit + q + c.n) % c.n; c.lo[i] = Math.min(0.5, c.lo[i] + 0.05); c.hi[i] = 1 - c.lo[i]; }
      best.offsets = solveOffsets(c, best.offsets, best.lengthCost, 1);
      best.path = setSpeeds(toPath(c, best.offsets));
    }
    if (findContact(best.path, cones)) {
      const offsets = new Float64Array(c.n).fill(0.5), path = setSpeeds(toPath(c, offsets));
      blocked = findContact(path, cones);
      if (!blocked) { best = { offsets, path, lengthCost: best.lengthCost }; kind = "centreline"; }
    }
  }
  if (!blocked) {
    const limit = Math.tan(CAR.maxSteer) / CAR.wheelbase, i = best.path.bend.findIndex((b) => Math.abs(b) > limit);
    if (i >= 0) blocked = { station: i, reason: "tight" };
  }
  if (blocked) {
    const back = Math.ceil(3.4 / (best.path.length / c.n));
    setSpeeds(best.path, (blocked.station - back + c.n) % c.n);
  }
  return { ...best, corridor: c, blocked, kind };
}
