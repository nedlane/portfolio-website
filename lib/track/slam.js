// A small working SLAM. Wheel speed and a drifting gyro carry the pose between scans. Each
// scan is then lined up against the map built so far, which pulls the drift back out.
import { wrap } from "./car.js";

const GYRO_BIAS = 0.05, SPEED_ERROR = 1.02; // what an uncorrected estimate gets wrong
const SCAN_TIME = 0.05;

let seed = 11;
const noise = (s) => { seed = (seed * 16807) % 2147483647; return ((seed / 2147483647) * 2 - 1) * s; };

export function createSlam(car) {
  const pose = () => ({ x: car.x, y: car.y, yaw: car.yaw });
  return { estimate: pose(), drift: pose(), map: new Map(), spread: 0.05, since: 0, speed: 1, bias: 0, moved: 0, scan: [], path: [], driftPath: [] };
}

function predict(p, car, dt, speed = 1, bias = 0) {
  p.yaw = wrap(p.yaw + (car.yawRate + GYRO_BIAS * Math.min(1, car.v) - bias) * dt);
  p.x += Math.cos(p.yaw) * car.v * SPEED_ERROR * speed * dt;
  p.y += Math.sin(p.yaw) * car.v * SPEED_ERROR * speed * dt;
}

export function stepSlam(slam, car, visible, dt, lidar) {
  predict(slam.estimate, car, dt, slam.speed, slam.bias);
  slam.moved += car.v * dt;
  predict(slam.drift, car, dt);
  slam.spread = Math.min(3, slam.spread + 0.16 * dt * Math.min(1, car.v));
  slam.since += dt;
  if (slam.since >= SCAN_TIME) {
    slam.since = 0;
    if (lidar) scan(slam, car, visible); else slam.scan = [];
    for (const [path, p] of [[slam.path, slam.estimate], [slam.driftPath, slam.drift]]) { path.push([p.x, p.y]); if (path.length > 320) path.shift(); }
  }
}

// Lost for a while: take the heading from GNSS, then search the whole map for the place the
// scan fits best, first in metre steps and then in finer ones.
function reacquire(slam, car, seen, place) {
  const { estimate: e, map } = slam, was = [e.x, e.y, e.yaw], marks = [...map.values()];
  const fit = (x, y) => {
    e.x = x; e.y = y;
    let s = 0;
    for (const p of seen) {
      const [u, v] = place(p);
      let best = 1.5;
      for (const m of marks) if (m.left === p.left) { const d = Math.hypot(m.x - u, m.y - v); if (d < best) best = d; }
      s += 1.5 - best;
    }
    return s;
  };
  e.yaw = wrap(car.yaw + noise(0.02));
  const xs = marks.map((m) => m.x), ys = marks.map((m) => m.y);
  let at = [e.x, e.y, fit(e.x, e.y)];
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++) for (let y = Math.min(...ys); y <= Math.max(...ys); y++) { const s = fit(x, y); if (s > at[2]) at = [x, y, s]; }
  for (const step of [0.5, 0.25, 0.12]) { const [cx, cy] = at; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const s = fit(cx + i * step, cy + j * step); if (s > at[2]) at = [cx + i * step, cy + j * step, s]; } }
  e.x = at[0]; e.y = at[1];
  let matched = 0;
  for (const p of seen) { const [u, v] = place(p); if (marks.some((m) => m.left === p.left && Math.hypot(m.x - u, m.y - v) < 0.45)) matched++; }
  if (matched >= 7 && matched > seen.length * 0.65) return true;
  [e.x, e.y, e.yaw] = was;
  return false;
}

function scan(slam, car, visible) {
  const { estimate: e, map } = slam, cos = Math.cos(car.yaw), sin = Math.sin(car.yaw);
  // What the sensor measures, relative to the car.
  const seen = visible.map((c) => { const x = c.x - car.x, y = c.y - car.y; return { id: c.id, left: c.left, x: x * cos + y * sin + noise(0.006), y: -x * sin + y * cos + noise(0.006) }; });
  const place = (p) => [e.x + Math.cos(e.yaw) * p.x - Math.sin(e.yaw) * p.y, e.y + Math.sin(e.yaw) * p.x + Math.cos(e.yaw) * p.y];
  // Lost and nothing here looks familiar: leave the map alone and try again on the next scan.
  if (slam.spread > 0.45 && map.size > 5 && !reacquire(slam, car, seen, place)) { slam.scan = []; return; }
  // The two GNSS antennas give a heading that never drifts.
  const locked = slam.spread < 0.45, before = [e.x, e.y];
  if (locked) { const off = wrap(car.yaw + noise(0.0015) - e.yaw); e.yaw = wrap(e.yaw + 0.5 * off); slam.bias = Math.max(-0.1, Math.min(0.1, slam.bias - off * 0.6)); }
  // Pair every return with the nearest thing on the map, then find the turn and shift that fit best.
  for (let pass = 0; pass < 3; pass++) {
    const pairs = [];
    for (const p of seen) {
      const [x, y] = place(p);
      let best = pass ? 1.6 : 3.2, hit = null;
      for (const m of map.values()) { const d = Math.hypot(m.x - x, m.y - y); if (m.left === p.left && d < best) { best = d; hit = m; } }
      if (hit) pairs.push([x, y, hit.x, hit.y, Math.min(hit.count, 40)]);
    }
    if (pairs.length < 3) break;
    const total = pairs.reduce((s, p) => s + p[4], 0);
    const mean = [0, 1, 2, 3].map((k) => pairs.reduce((s, p) => s + p[k] * p[4], 0) / total);
    let a = 0, b = 0;
    for (const [x, y, u, v, w] of pairs) { const px = x - mean[0], py = y - mean[1], qx = u - mean[2], qy = v - mean[3]; a += w * (px * qx + py * qy); b += w * (px * qy - py * qx); }
    const turn = 0.3 * Math.atan2(b, a), ct = Math.cos(turn), st = Math.sin(turn), dx = e.x - mean[0], dy = e.y - mean[1];
    e.x = mean[2] + ct * dx - st * dy; e.y = mean[3] + st * dx + ct * dy; e.yaw = wrap(e.yaw + turn);
    slam.spread += (0.06 - slam.spread) * 0.4;
  }
  // Whatever the scan keeps having to correct is an error in the wheel speed, so learn it.
  if (locked && slam.moved > 0.1) {
    const along = (e.x - before[0]) * Math.cos(e.yaw) + (e.y - before[1]) * Math.sin(e.yaw);
    slam.speed = Math.max(0.94, Math.min(1.06, slam.speed + (0.25 * along) / slam.moved));
  }
  slam.moved = 0;
  slam.scan = [];
  for (const p of seen) {
    const [x, y] = place(p), m = map.get(p.id), k = m ? Math.max(0.02, 1 / (m.count + 1)) : 1;
    slam.scan.push([x, y]);
    if (!m) { if (slam.spread < 0.5) map.set(p.id, { x, y, left: p.left, count: 1 }); }
    else if (Math.hypot(m.x - x, m.y - y) < 0.8) { m.x += (x - m.x) * k; m.y += (y - m.y) * k; m.count++; }
  }
}
