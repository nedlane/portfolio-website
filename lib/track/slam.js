// A small working SLAM. The IMU and wheel speed carry the pose between scans, GNSS anchors it,
// and each scan is lined up against the map built so far. Without the LiDAR only the first part
// is left, and the pose drifts away.
import { wrap } from "./car.js";

const GYRO_BIAS = 0.06, SPEED_ERROR = 1.03; // sensor errors the filter has to find and remove
const SCAN_TIME = 0.05;

let seed = 11;
const noise = (s) => { seed = (seed * 16807) % 2147483647; return ((seed / 2147483647) * 2 - 1) * s; };

export function createSlam(car) {
  const pose = () => ({ x: car.x, y: car.y, yaw: car.yaw });
  return { estimate: pose(), shown: pose(), map: new Map(), scan: [], path: [], lost: false, spread: 0.05, snap: 0, since: SCAN_TIME, speed: 1, bias: 0, moved: 0 };
}

export function stepSlam(slam, car, visible, dt, lidar) {
  const e = slam.estimate, moving = Math.min(1, car.v);
  if (!lidar && !slam.lost) { slam.lost = true; slam.scan = []; }
  // What the filter has learnt about its sensors goes stale once nothing is checking it.
  const speed = slam.lost ? 1 : slam.speed, bias = slam.lost ? 0 : slam.bias;
  e.yaw = wrap(e.yaw + (car.yawRate + GYRO_BIAS * moving - bias) * dt);
  e.x += Math.cos(e.yaw) * car.v * SPEED_ERROR * speed * dt;
  e.y += Math.sin(e.yaw) * car.v * SPEED_ERROR * speed * dt;
  slam.moved += car.v * dt;
  slam.since += dt;
  if (slam.lost) slam.spread = Math.min(2.6, slam.spread + 0.42 * moving * dt);
  if (slam.since >= SCAN_TIME) {
    slam.since = 0;
    if (lidar) scan(slam, car, visible);
    slam.path.push([e.x, e.y, slam.lost]);
    if (slam.path.length > 320) slam.path.shift();
  }
  // The drawn pose slides quickly onto the new estimate after a gap, so the correction can be seen.
  slam.snap = Math.max(0, slam.snap - dt);
  const k = slam.snap > 0 ? 1 - Math.exp(-dt * 11) : 1, s = slam.shown;
  s.x += (e.x - s.x) * k; s.y += (e.y - s.y) * k; s.yaw = wrap(s.yaw + wrap(e.yaw - s.yaw) * k);
}

function scan(slam, car, visible) {
  const { estimate: e, map } = slam, cos = Math.cos(car.yaw), sin = Math.sin(car.yaw);
  // What the sensor measures, relative to the car.
  const seen = visible.map((c) => { const x = c.x - car.x, y = c.y - car.y; return { id: c.id, left: c.left, x: x * cos + y * sin + noise(0.005), y: -x * sin + y * cos + noise(0.005) }; });
  const place = (p) => [e.x + Math.cos(e.yaw) * p.x - Math.sin(e.yaw) * p.y, e.y + Math.sin(e.yaw) * p.x + Math.cos(e.yaw) * p.y];
  const back = slam.lost;
  if (back) {
    // Relocalise: a rough fix from GNSS, close enough for the scan to find its place on the map.
    e.x = car.x + noise(0.3); e.y = car.y + noise(0.3); e.yaw = wrap(car.yaw + noise(0.01));
    slam.lost = false; slam.snap = 0.6;
  } else {
    const off = wrap(car.yaw + noise(0.0004) - e.yaw), along = (car.x - e.x) * Math.cos(car.yaw) + (car.y - e.y) * Math.sin(car.yaw) + noise(0.01);
    if (slam.moved > 0.05) slam.speed = Math.max(0.94, Math.min(1.06, slam.speed + (0.2 * along) / slam.moved));
    slam.bias = Math.max(-0.1, Math.min(0.1, slam.bias - off * 0.6));
    e.yaw = wrap(e.yaw + 0.85 * off);
    e.x += 0.5 * (car.x + noise(0.008) - e.x); e.y += 0.5 * (car.y + noise(0.008) - e.y);
  }
  slam.moved = 0;

  // Pair every return with the nearest thing on the map, then find the turn and shift that fit best.
  let matched = 0;
  for (let pass = 0; pass < (back ? 6 : 3); pass++) {
    const pairs = [];
    for (const p of seen) {
      const [x, y] = place(p);
      let best = back && pass < 2 ? 1.8 : 0.9, hit = null;
      for (const m of map.values()) { const d = Math.hypot(m.x - x, m.y - y); if (m.left === p.left && d < best) { best = d; hit = m; } }
      if (hit) pairs.push([x, y, hit.x, hit.y, Math.min(hit.count, 60)]);
    }
    matched = pairs.length;
    if (matched < 3) break;
    const total = pairs.reduce((s, p) => s + p[4], 0), mean = [0, 1, 2, 3].map((k) => pairs.reduce((s, p) => s + p[k] * p[4], 0) / total);
    let a = 0, b = 0;
    for (const [x, y, u, v, w] of pairs) { const px = x - mean[0], py = y - mean[1], qx = u - mean[2], qy = v - mean[3]; a += w * (px * qx + py * qy); b += w * (px * qy - py * qx); }
    const turn = (back ? 1 : 0.1) * Math.atan2(b, a), ct = Math.cos(turn), st = Math.sin(turn), dx = e.x - mean[0], dy = e.y - mean[1], gain = back ? 1 : 0.6;
    e.x += gain * (mean[2] + ct * dx - st * dy - e.x); e.y += gain * (mean[3] + st * dx + ct * dy - e.y); e.yaw = wrap(e.yaw + turn);
  }
  slam.spread += (0.05 - slam.spread) * (back ? 1 : 0.3);

  slam.scan = [];
  const settled = !back && slam.snap <= 0; // no new cones until the pose has settled again
  for (const p of seen) {
    const [x, y] = place(p), m = map.get(p.id);
    slam.scan.push([x, y]);
    if (!m) { if (settled) map.set(p.id, { x, y, left: p.left, count: 1 }); }
    else if (settled) { const k = Math.max(0.02, 1 / (m.count + 1)); m.x += (x - m.x) * k; m.y += (y - m.y) * k; m.count++; }
  }
}
