// The live scene: one track, one car and seven ways of looking at them.
// Everything drawn here is worked out as it runs. Nothing is a recording.
import { TRACKS, placeCones, placeOutfield } from "./tracks.js";
import { LIMITS, CAR, createCar, driveCar, gapTo, wrap } from "./car.js";
import { buildCorridor, setSpeeds, solve, sweep, toPath } from "./solver.js";
import { planAhead } from "./planner.js";
import { createSlam, stepSlam } from "./slam.js";
import { createRenderer, makeView } from "./renderer.js";

const STEP = 1 / 120;
const MOST = 7.4e6; // pixels in one frame, so a 4K screen or TV isn't asked for more than it can draw
const SMOOTH = 1.75; // draw finer than a standard monitor, so thin parts stay steady
const SIGHT = 34; // metres ahead
const HALF_VIEW = Math.PI / 3; // the sensor faces forward and sees 60 degrees either side
const EXPLORE = new Set(["perception", "mapping", "planner"]);
const FOLLOW = new Set(["follower", "actuation", "firmware"]);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

const MESSAGES = {
  narrow: "The car stops here. That gap is too narrow.",
  crossed: "The car stops here. The two sides cross over.",
  cone: "The car stops here. A cone is in the way.",
  tight: "The car stops here. That corner is too tight.",
};

// Red under braking through amber to pale green flat out. It also gets lighter, so it reads without colour.
export function speedColour(v, slowest = 5, quickest = LIMITS.top) {
  const t = clamp((v - slowest) / (quickest - slowest), 0, 1), stops = [[1, 0.13, 0.1], [1, 0.55, 0.08], [0.78, 1, 0.5], [0.5, 1, 0.86]];
  const q = t * 3, i = Math.min(2, Math.floor(q)), f = q - i;
  return [0, 1, 2].map((k) => mix(stops[i][k], stops[i + 1][k], f));
}

export function createScene(canvas, { onStatus = () => {}, onChange = () => {}, onDrag = () => {}, onFrame = () => {} } = {}) {
  const renderer = createRenderer(canvas);
  if (!renderer) return null;

  let width = 1, height = 1, ratio = 1, maxRatio = 2, shape = null, cones = [], outfield = [], result = null, car = null, plan = null, seen = new Map();
  let step = "hero", night = 0, nightGoal = 0, playing = true, visible = true, dead = false, raf = 0, last = 0, clock = 0;
  let camera = null, frameRect = { left: 0.05, right: 0.95, top: 0.3, bottom: 0.95 }, drag = null, chosen = -1, dirty = false, settle = 0;
  let range = [5, 20], link = true, lidar = true, slam = null, travelled = 0, allowed = true, message = "", changed = false, trail = [], skids = [], sweepAngle = 0, redness = 0, beatTime = 1 / 60, behind = 0, pace = { sum: 0, count: 0, trial: null, fine: 0 }, planAge = 1, rescue = 0, gentle = null, reveal = null, flash = 0, view = null, hint = null, frames = 0;
  const coneData = new Float32Array(6 * 128), lift = new Float32Array(128), glow = new Float32Array(128), known = new Float32Array(128).fill(1);

  // The solved line at walking-lap pace, for when the planner has nothing to go on.
  const calm = () => { gentle = { ...result.path, v: result.path.v.map((v) => Math.min(v, 5.5)), ax: new Float64Array(result.path.n) }; };
  const exploring = () => EXPLORE.has(step);
  // The hint really moves a cone, so ending it early has to put that cone back.
  const endHint = (keep) => {
    if (!hint) return;
    const c = cones[hint.id];
    if (c && c.id !== keep && (c.x !== c.homeX || c.y !== c.homeY)) { c.x = c.homeX; c.y = c.homeY; resolve(false); dirty = false; }
    hint = null;
  };
  const say = (text) => { if (text !== message) { message = text; onStatus(text); } };

  function load(kind) {
    const again = shape !== null;
    shape = kind; reveal = null; hint = null; dirty = false; settle = 0;
    cones = placeCones(TRACKS[kind]);
    outfield = placeOutfield(cones, 26);
    result = solve(cones);
    calm();
    car = createCar(result.path, 0);
    trail = []; skids = []; seen.clear(); travelled = 0; slam = createSlam(car); plan = null; camera = null; changed = false; drag = null; chosen = -1;
    range = [Math.min(...result.path.v) + 0.4, Math.max(...result.path.v) - 0.4];
    known.fill(exploring() ? 0 : 1);
    if (again) { status(); onChange({ changed }); }
  }

  function resolve(quick) {
    result = solve(cones, result, quick);
    calm();
    flash = 1;
    status();
  }

  function status() { say(!lidar ? "Without the LiDAR, its position estimate drifts away from the car." : !link ? "The pose is lost, so the car brakes to a stop." : !allowed ? "The car brakes to a stop and can't drive again until it's reset." : result.blocked && !exploring() ? MESSAGES[result.blocked.reason] : ""); }

  // ---------- simulation ----------
  const drawn = () => (step === "perception" ? [...cones, ...outfield] : cones);
  const inView = (c) => { const dx = c.x - car.x, dy = c.y - car.y; return dx * dx + dy * dy < SIGHT * SIGHT && Math.abs(wrap(Math.atan2(dy, dx) - car.yaw)) < HALF_VIEW; };
  const beam = () => HALF_VIEW * (1 - 2 * ((sweepAngle * 0.32) % 1)); // left to right, then again

  function look(all) {
    for (const c of drawn()) {
      const there = inView(c);
      if (step === "perception") {
        // A detection only lasts while the cone is in view, and needs the beam to pass over it.
        if (!there) seen.delete(c.id);
        else if (!seen.has(c.id) && (all || Math.abs(wrap(Math.atan2(c.y - car.y, c.x - car.x) - car.yaw) - beam()) < 0.09)) seen.set(c.id, clock);
      } else if (there && !seen.has(c.id)) seen.set(c.id, clock);
    }
  }

  // Start a fresh first lap: nothing on the map and nothing planned.
  function forget() { rescue = 0; planAge = 1; redness = 0; seen.clear(); travelled = 0; slam = createSlam(car); known.fill(0); }

  function advance(dt) {
    clock += dt;
    redness = slam.lost ? 1 : Math.max(0, redness - dt * 1.1);
    if (exploring()) {
      look();
      travelled += car.v * dt;
      if (travelled > result.path.length * (step === "mapping" ? 2 : 1.02) && lidar) { forget(); look(); }
      // Plan about eight times a second and drive the last plan in between.
      planAge += dt;
      const fresh = !plan?.path || planAge > 0.12, next = fresh ? planAhead(car, cones.filter((c) => seen.has(c.id))) : plan;
      if (fresh) planAge = 0;
      // With no way ahead in view, or a plan that has run out, follow the known line until there is one.
      const lost = !next.path || (link && allowed && car.v < 1);
      if (lost) { rescue = 0.8; }
      rescue -= dt;
      plan = next;
    }
    // Split the frame into equal steps that end exactly on it, so the car never sits ahead of or behind
    // the picture.
    const steps = Math.ceil(dt / STEP - 0.05), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (exploring()) { driveCar(car, rescue > 0 ? gentle : plan.path, h, link && allowed); if (step === "mapping") stepSlam(slam, car, cones.filter(inView), h, lidar); }
      else driveCar(car, result.path, h, link && allowed);
    }
    const tail = trail[trail.length - 1];
    if (!tail || Math.hypot(tail[0] - car.x, tail[1] - car.y) > 0.45) { trail.push([car.x - Math.cos(car.yaw) * 0.6, car.y - Math.sin(car.yaw) * 0.6, car.v]); if (trail.length > 26) trail.shift(); }
    if (car.accel < -5.5 && car.v > 3 && !exploring()) {
      const s = skids[skids.length - 1];
      if (!s || s.done) skids.push({ points: [], done: false });
      const p = skids[skids.length - 1].points, q = p[p.length - 1];
      if (!q || Math.hypot(q[0] - car.x, q[1] - car.y) > 0.4) p.push([car.x, car.y, car.yaw]);
      if (skids.length > 14) skids.shift();
    } else if (skids.length) skids[skids.length - 1].done = true;
    sweepAngle += dt * 5.2;
  }

  // ---------- camera ----------
  function wantCamera(dt) {
    const tall = shape === "portrait", ahead = (d) => [car.x + Math.cos(car.yaw) * d, car.y + Math.sin(car.yaw) * d];
    const whole = () => fit(tall ? 0.92 : 0.7, tall ? 0.05 : -0.05);
    const near = (distance, tilt, lead, z = 0.3) => {
      const [x, y] = ahead(lead), turn = car.yaw - Math.PI / 2;
      return { x, y, z, distance: distance * (tall ? 1.3 : 1.15), tilt, turn, fov: 0.62, follow: true };
    };
    if (step === "perception") return near(tall ? 35 : 34, tall ? 0.62 : 0.5, tall ? 13 : 12);
    if (step === "planner") return near(tall ? 19 : 24, 0.8, 4.5);
    if (step === "follower") return near(12.5, 0.52, 1.8);
    if (step === "actuation") { const c = near(8.6, 0.46, 0.5, 0.5); c.turn += 0.75; return c; }
    if (step === "firmware") { const c = near(tall ? 11.5 : 9.5, 0.34, 0.2, 0.5); c.turn -= 2.45; return c; }
    if (step === "around") { const c = near(tall ? 15 : 13, 0.24, 1.5, 0.4); c.turn += 0.55; return c; }
    return whole();
  }

  let fitted = null, fittedKey = "";
  function fit(tilt, turn) {
    const r = frameRect, key = [shape, width, height, tilt, r.left, r.right, r.top, r.bottom].join();
    if (key === fittedKey) return fitted;
    const pts = cones.map((c) => [c.homeX, c.homeY]), cx = (Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2, cy = (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2;
    let lo = 10, hi = 300, cam, box;
    for (let i = 0; i < 26; i++) {
      const distance = (lo + hi) / 2;
      cam = { x: cx, y: cy, z: 0, distance, tilt, turn, fov: 0.5 };
      const v = makeView({ ...cam, aspect: width / height }), q = pts.flatMap(([x, y]) => [v.project(x, y), v.project(x, y, 1)]);
      box = [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))];
      (box[1] - box[0]) / 2 > r.right - r.left || (box[3] - box[2]) / 2 > r.bottom - r.top ? (lo = distance) : (hi = distance);
    }
    cam.shiftX = r.left + r.right - 1 - (box[0] + box[1]) / 2;
    cam.shiftY = 1 - (r.top + r.bottom) - (box[2] + box[3]) / 2;
    fittedKey = key;
    return (fitted = cam);
  }

  function moveCamera(dt, snap) {
    const to = wantCamera(dt), r = frameRect;
    to.shiftX ??= r.left + r.right - 1;
    to.shiftY ??= 1 - (r.top + r.bottom);
    if (!camera || snap) { camera = { ...to, blend: 1, carX: car.x, carY: car.y }; return; }
    if (camera.mode !== step) { camera.mode = step; camera.blend = 0; }
    camera.blend = Math.min(1, camera.blend + dt / 1.6);
    // Ride along with the car first, then ease the framing around it, so the car holds still on screen.
    const ride = to.follow ? camera.blend ** 2 : 0;
    camera.x += (car.x - camera.carX) * ride; camera.y += (car.y - camera.carY) * ride;
    camera.carX = car.x; camera.carY = car.y;
    const k = ease(mix(1.6, to.follow ? 9 : 5, camera.blend ** 2), dt);
    for (const key of ["x", "y", "z", "distance", "tilt", "fov", "shiftX", "shiftY"]) camera[key] = mix(camera[key], to[key], k);
    camera.turn += wrap(to.turn - camera.turn) * ease(to.follow ? 2.3 : 3, dt);
    camera.follow = to.follow;
  }

  // ---------- drawing ----------
  const paint = (rgb, a) => [...rgb, a];

  function drawLine() {
    let path = result.path;
    if (reveal) {
      // The optimiser step starts from the centreline and shows the real sweeps closing in.
      for (let i = 0; i < reveal.rate; i++) sweep(reveal.corridor, reveal.offsets, 1, result.lengthCost);
      reveal.age++;
      for (let i = 0; i < reveal.offsets.length; i++) reveal.offsets[i] = mix(reveal.offsets[i], result.offsets[i], clamp((reveal.age - 70) / 50, 0, 1) * 0.2);
      path = setSpeeds(toPath(reveal.corridor, reveal.offsets));
      if (reveal.age > 150) reveal = null;
    }
    const n = path.n, points = [], stop = result.blocked ? result.blocked.station : -1;
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n, d = (i + 2) % n, col = speedColour(path.v[i], ...range), next = speedColour(path.v[b], ...range);
      let gap = i - car.index; if (gap < 0) gap += n;
      const near = Math.exp(-gap / 26), pulse = 0.72 + 0.5 * near + 0.5 * flash;
      const after = stop >= 0 ? ((stop - car.index + n) % n) : n, fade = gap > after ? 0.16 : 1;
      for (let k = 0; k < 2; k++) {
        const t = k / 2, t2 = t * t, t3 = t2 * t, f = (q) => 0.5 * (2 * q[i] + (q[b] - q[a]) * t + (2 * q[a] - 5 * q[i] + 4 * q[b] - q[d]) * t2 + (3 * q[i] - q[a] - 3 * q[b] + q[d]) * t3);
        points.push([f(path.x), f(path.y), mix(col[0], next[0], t), mix(col[1], next[1], t), mix(col[2], next[2], t), fade * pulse]);
      }
    }
    renderer.addRibbon(points.map((p) => [p[0], p[1], 0, 0, 0, 0.2 * night]), 3, { closed: true, soft: true, layer: -1 });
    renderer.addRibbon(points.map((p) => [p[0], p[1], p[2], p[3], p[4], p[5] * 0.42]), camera.follow ? 1.7 : 2.4, { closed: true, glow: true });
    renderer.addRibbon(points.map((p) => [p[0], p[1], p[2], p[3], p[4], Math.min(1, p[5] * 1.15)]), (camera.follow ? 0.17 : 0.3) * mix(1.45, 1, night), { closed: true });
  }

  function drawPlan() {
    const strong = step === "planner" ? 1 : 0.55;
    if (step === "planner") for (const [x, y, u, v] of plan.tried) renderer.addRibbon([[x, y, 0.85, 0.92, 1, shape === "portrait" ? 0.34 : 0.6], [u, v, 0.85, 0.92, 1, shape === "portrait" ? 0.34 : 0.6]], shape === "portrait" ? 0.03 : 0.06);
    if (step !== "perception") for (const g of plan.route) renderer.addRibbon([[g.l.x, g.l.y, 1, 1, 1, 0.5 * strong], [g.r.x, g.r.y, 1, 1, 1, 0.5 * strong]], 0.08);
    if (!plan.path || step === "perception") return;
    const p = [];
    for (let i = 2; i < plan.path.n; i++) p.push([plan.path.x[i], plan.path.y[i], 0.45, 1, 0.86, strong * clamp((plan.path.n - i) / 10, 0, 1)]);
    renderer.addRibbon(p.map((q) => [...q.slice(0, 5), q[5] * 0.4]), 1.7, { glow: true });
    renderer.addRibbon(p, 0.2);
  }

  function ringAt(x, y, radius, rgb, a, w = 0.07) {
    const p = [];
    const sides = Math.round(clamp(30 + radius * 9, 36, 110));
    for (let i = 0; i < sides; i++) { const t = (i / sides) * 2 * Math.PI; p.push([x + Math.cos(t) * radius, y + Math.sin(t) * radius, ...rgb, a]); }
    renderer.addRibbon(p, w, { closed: true });
  }

  function drawPursuit() {
    if (!car.target) return;
    const [tx, ty] = car.target, bend = car.bend, arc = [], len = Math.hypot(tx - car.x, ty - car.y);
    const total = Math.abs(bend) > 1e-3 ? (2 * Math.asin(clamp((len * bend) / 2, -0.99, 0.99))) / bend : len;
    for (let i = 0; i <= 14; i++) {
      const s = (total * i) / 14, a = car.yaw + bend * s, x = Math.abs(bend) > 1e-3 ? (Math.sin(a) - Math.sin(car.yaw)) / bend : Math.cos(car.yaw) * s, y = Math.abs(bend) > 1e-3 ? (Math.cos(car.yaw) - Math.cos(a)) / bend : Math.sin(car.yaw) * s;
      arc.push([car.x + x, car.y + y, 1, 1, 1, 0.95]);
    }
    renderer.addRibbon(arc, 0.07, { layer: 1 });
    ringAt(tx, ty, 0.42, [1, 1, 1], 0.95);
    ringAt(tx, ty, 0.12, [1, 1, 1], 1, 0.2);
  }

  const onCar = (px, py) => { const lx = px * CAR.scale, ly = py * CAR.scale; return [car.x + Math.cos(car.yaw) * lx - Math.sin(car.yaw) * ly, car.y + Math.sin(car.yaw) * lx + Math.cos(car.yaw) * ly]; };

  function drawTorque() {
    // Left and right rear.
    [[-0.6, 0.96], [-0.6, -0.96]].forEach(([lx, ly], i) => {
      const t = car.torque[i] * 1.6, rgb = t >= 0 ? [0.5, 1, 0.8] : [1, 0.24, 0.16], end = lx + t, [ax, ay] = onCar(lx, ly), [bx, by] = onCar(end, ly);
      const [cx, cy] = onCar(lx, ly - 0.14), [dx, dy] = onCar(lx, ly + 0.14);
      renderer.addRibbon([[cx, cy, 1, 1, 1, 0.8], [dx, dy, 1, 1, 1, 0.8]], 0.05, { z: 0.03 });
      if (Math.abs(t) < 0.03) return;
      renderer.addRibbon([[ax, ay, ...rgb, 1], [bx, by, ...rgb, 1]], 0.15, { z: 0.03 });
      renderer.addRibbon([[ax, ay, ...rgb, 0.5], [bx, by, ...rgb, 0.5]], 0.7, { z: 0.03, glow: true });
    });
  }

  // Returns land on the side of the cone facing the car, fewer the further it is. Then a box closes around it.
  function drawReturns() {
    const blue = [0.35, 1, 0.92], nose = [car.x + Math.cos(car.yaw) * 0.3, car.y + Math.sin(car.yaw) * 0.3];
    for (const c of drawn()) {
      const age = seen.has(c.id) ? clock - seen.get(c.id) : -1, d = Math.hypot(c.x - car.x, c.y - car.y);
      if (age < 0) continue;
      const toward = Math.atan2(nose[1] - c.y, nose[0] - c.x), fresh = Math.exp(-age * 6), far = 1 + d / 22;
      if (fresh > 0.03) renderer.addRibbon([[nose[0], nose[1], ...blue, 0.04, 1.3], [c.x, c.y, ...blue, 0.9 * fresh, 0.3]], 0.05 * far, { glow: true, layer: 1 });
      const count = clamp(Math.round(150 / (d + 6)), 3, 9);
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / 3), h = 0.08 + row * 0.13, a = toward + ((i % 3) - 1) * 0.75, w = 0.12 - row * 0.022, x = c.x + Math.cos(a) * w, y = c.y + Math.sin(a) * w, k = 0.026 * far, side = [-Math.sin(a) * k, Math.cos(a) * k];
        renderer.addRibbon([[x - side[0], y - side[1], ...blue, 1, h], [x + side[0], y + side[1], ...blue, 1, h]], 0.052 * far, { layer: 1 });
      }
      const close = clamp((age - 0.1) / 0.25, 0, 1);
      if (close <= 0) continue;
      const half = mix(1.5, 0.42 * (0.8 + d / 45), 1 - (1 - close) ** 3), rgb = c.left ? [0.4, 0.72, 1] : [1, 0.85, 0.25], cos = Math.cos(car.yaw), sin = Math.sin(car.yaw);
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        const p = (u, v) => [c.x + cos * u * half - sin * v * half, c.y + sin * u * half + cos * v * half, ...rgb, 0.95 * close];
        renderer.addRibbon([p(sx * 0.35, sy), p(sx, sy), p(sx, sy * 0.35)], mix(0.1, 0.06, night) * far);
      }
    }
  }

  // Green is the pose and path with the LiDAR on. Red appears only while it is off, and fades once
  // the car has found its place again. Rings settle onto the cones as scans agree.
  function drawSlam() {
    const mint = [0.42, 1, 0.8], red = [1, 0.27, 0.18], p = slam.shown, off = slam.lost, rgb = off ? red : mint;
    let run = [];
    const flush = (lost) => {
      if (run.length > 1) {
        const line = run.map(([x, y, i]) => [x, y, ...(lost ? red : mint), (lost ? redness : 1) * Math.min(1, (i / slam.path.length) * 2.5)]);
        renderer.addRibbon(line, mix(0.36, 0.24, night)); renderer.addRibbon(line.map((q) => [...q.slice(0, 5), q[5] * 0.45]), 1.9, { glow: true });
      }
      run = [];
    };
    slam.path.forEach(([x, y, lost], i) => {
      const before = i ? slam.path[i - 1][2] : lost;
      if (lost !== before) flush(before);
      if (!lost || redness > 0.01) run.push([x, y, i]);
    });
    if (slam.path.length) flush(slam.path[slam.path.length - 1][2]);

    for (const m of slam.map.values()) {
      const sure = 1 - Math.exp(-m.count / 7), ring = m.left ? [0.4, 0.72, 1] : [1, 0.85, 0.25];
      ringAt(m.x, m.y, mix(1.5, 0.52, sure), ring, 0.95, 0.11);
      if (sure < 0.85) ringAt(m.x, m.y, mix(1.5, 0.52, sure), ring, 0.2 * (1 - sure), 0.9);
    }
    for (const [x, y] of slam.scan) {
      renderer.addRibbon([[p.x, p.y, ...mint, 0.02], [x, y, ...mint, 0.4]], 0.07, { glow: true });
      renderer.addRibbon([[x - 0.15, y, ...mint, 1], [x + 0.15, y, ...mint, 1]], 0.3);
    }
    // Where it believes the car is, and how sure it is.
    const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), at = (u, v) => [p.x + cos * u - sin * v, p.y + sin * u + cos * v], f = CAR.length * 0.62 + 0.25, r = -CAR.length * 0.38 - 0.25, w = CAR.width / 2 + 0.25, box = [[f, w], [f, -w], [r, -w], [r, w]].map(([u, v]) => at(u, v));
    renderer.addRibbon(box.map((q) => [...q, ...rgb, 1]), off ? 0.2 : 0.13, { closed: true });
    renderer.addRibbon(box.map((q) => [...q, ...rgb, off ? 0.6 : 0.25]), 0.9, { closed: true, glow: true });
    const reach = 2.7 + slam.spread * 2.2, pop = slam.snap > 0 ? 1 - slam.snap / 0.6 : 1;
    ringAt(p.x, p.y, reach, rgb, 1, off ? 0.16 : 0.1); ringAt(p.x, p.y, reach, rgb, off ? 0.3 : 0.18, 0.9);
    if (pop < 1) { ringAt(p.x, p.y, 2.7 + pop * 5, mint, 1 - pop, 0.22); ringAt(p.x, p.y, 2.7 + pop * 5, mint, 0.5 * (1 - pop), 1.6); }
  }

  // Messages leave the computer behind the driver's head for the steering motor and the ECU.
  function drawBus() {
    const from = [-0.3, 0], routes = [[[1.1, 0], [0.45, 0.95, 0.9]], [[-0.85, 0], [1, 0.75, 0.2]]];
    for (const [to, rgb] of routes) {
      const at = (t) => { const [x, y] = onCar(mix(from[0], to[0], t), 0); return [x, y, (0.78 + 0.35 * Math.sin(Math.PI * t) - 0.2 * t) * CAR.scale]; }, wire = [];
      for (let i = 0; i <= 12; i++) { const [x, y, z] = at(i / 12); wire.push([x, y, ...rgb, link ? 0.55 : 0.15, z]); }
      renderer.addRibbon(wire, 0.035, { layer: 1 });
      if (link) for (let q = 0; q < 3; q++) {
        const t = (clock * 1.1 + q / 3) % 1, a = at(t), b = at(Math.min(1, t + 0.09)), k = Math.sin(Math.PI * t);
        renderer.addRibbon([[a[0], a[1], ...rgb, k, a[2]], [b[0], b[1], ...rgb, k, b[2]]], 0.1, { layer: 1 });
        renderer.addRibbon([[a[0], a[1], ...rgb, k * 0.7, a[2]], [b[0], b[1], ...rgb, k * 0.7, b[2]]], 0.42, { glow: true, layer: 1 });
      }
    }
  }

  function draw() {
    const ex = exploring();
    const shown = drawn();
    let i = 0;
    for (const c of shown) {
      const o = i * 6, is = ex ? (seen.has(c.id) ? 1 : 0) : 1;
      known[i] = mix(known[i], is, 0.16);
      const pop = ex && seen.has(c.id) ? Math.exp(-(clock - seen.get(c.id)) * 3.2) : 0;
      const held = drag?.id === c.id || chosen === c.id, wasHint = hint?.id === c.id ? hint.strength : 0;
      lift[i] = mix(lift[i], drag?.id === c.id ? 0.35 : 0, 0.22); glow[i] = mix(glow[i], held ? 0.5 : wasHint * 0.4, 0.2);
      coneData[o] = c.x; coneData[o + 1] = c.y;
      coneData[o + 2] = (camera.follow ? 0.56 : 0.86) * (1 + 0.45 * pop + (held ? 0.25 : 0));
      coneData[o + 3] = (c.left ? 1 : 2) + clamp(known[i], 0.004, 0.99); coneData[o + 4] = lift[i]; coneData[o + 5] = glow[i] + pop * 0.7;
      if (held || wasHint > 0.02) {
        const k = held ? 1 : wasHint, beat = held ? 0 : 0.12 * Math.sin(clock * 5);
        ringAt(c.x, c.y, 0.95 + beat, [1, 1, 1], 0.95 * k, 0.1);
        ringAt(c.x, c.y, 0.95 + beat, [1, 1, 1], 0.2 * k, 0.7);
      }
      i++;
    }
    for (const s of skids) for (const side of [-0.75, 0.75]) if (s.points.length > 2) renderer.addRibbon(s.points.map(([x, y, a], q) => [x - Math.sin(a) * side - Math.cos(a) * 0.75, y + Math.cos(a) * side - Math.sin(a) * 0.75, 0, 0, 0, 0.4 * Math.min(1, q / 3, (s.points.length - 1 - q) / 3)]), 0.17, { layer: -1 });
    if (ex && plan) drawPlan(); else if (!ex) drawLine();
    if (!ex && trail.length > 3) renderer.addRibbon(trail.map(([x, y, v], q) => [x, y, 1, 0.97, 0.88, 0.5 * night * (q / trail.length) ** 2 * clamp(v / 10, 0, 1)]), 1.3, { glow: true });
    if (result.blocked && !ex) {
      const s = result.blocked.station, x = result.path.x[s], y = result.path.y[s], beat = 0.5 + 0.5 * Math.sin(clock * 6);
      ringAt(x, y, 1.5 + 0.25 * beat, [1, 0.2, 0.12], 1, 0.14); ringAt(x, y, 1.5 + 0.25 * beat, [1, 0.2, 0.12], 0.3, 1.2);
    }
    if (step === "follower") { drawPursuit(); drawTorque(); }
    if (step === "actuation") drawBus();
    if (step === "perception") drawReturns();
    if (step === "mapping") drawSlam();
    const day = [-0.52, 0.36, 0.72], moon = [0.42, 0.5, 0.75], sun = day.map((v, q) => mix(v, moon[q], night)), l = Math.hypot(...sun);
    view = makeView({ ...camera, aspect: width / height });
    // Driving itself: the status light flashes yellow and the high-voltage light flashes red. Stopped by
    // the firmware: flashing blue, and steady green because the high voltage is off.
    const stopped = step === "firmware" && !allowed, beat = (t) => (!playing || clock % t < t / 2 ? 1 : 0);
    const lit = [beat(0.44), stopped ? 1 : beat(0.36), stopped ? 1 : 0];
    const go = link && allowed && !(result.blocked && car.v < 0.3 && !ex);
    renderer.draw({
      view, night, car, cones: coneData, coneCount: shown.length, sun: sun.map((v) => v / l),
      sweep: [car.x, car.y, beam(), step === "perception" ? 1 : step === "mapping" && lidar ? 0.3 : 0],
      lit,
      ring: step === "firmware" ? (go ? [0.3, 1, 0.62, 1] : [1, 0.16, 0.1, 1]) : [0, 0, 0, 0],
    });
  }

  // ---------- loop ----------
  // If frames keep running long, draw fewer pixels. If that doesn't make them any quicker, pixels
  // weren't the problem: phones saving power and some TVs simply run at 30 a second. Put them back.
  function keepUp(gap) {
    pace.sum += Math.min(gap, 0.5);
    if (++pace.count < 45 && pace.sum < 1.5) return;
    const mean = pace.sum / pace.count, least = mean > 0.08 ? 0.45 : 0.7;
    pace.sum = pace.count = 0;
    if (pace.trial) {
      const { before, was } = pace.trial;
      pace.trial = null;
      if (mean > before * 0.88) { pace.fine = before * 1.4; maxRatio = was; size(); draw(); return; }
    }
    if (mean > Math.max(1 / 45, pace.fine) && Math.min(maxRatio, ratio) > least) {
      pace.trial = { before: mean, was: maxRatio };
      maxRatio = Math.max(least, Math.min(maxRatio, ratio) - (mean > 0.08 ? 0.6 : 0.3));
      size(); draw();
    }
  }

  function frame(now) {
    raf = 0;
    if (dead || !visible) return;
    const gap = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    // Browsers round the frame clock, often to a whole millisecond. Run on the settled frame time and
    // feed the difference back slowly. A frame that is really late still counts in full.
    if (Math.abs(gap - beatTime) < 0.0025) { behind += gap - beatTime; beatTime += (gap - beatTime) * 0.04; } else { beatTime = gap; behind = 0; }
    const even = behind * 0.05, dt = clamp(beatTime + even, 0.001, 0.05);
    behind -= even;
    tick(playing ? dt : 0, dt);
    if (playing && gap < 2) keepUp(gap);
    const busy = playing || drag || dirty || settle > 0 || reveal || Math.abs(night - nightGoal) > 0.004 || (camera.blend ?? 1) < 1 || flash > 0.02;
    if (busy) request();
  }

  function tick(dt, real) {
    if (dirty) { resolve(true); dirty = false; settle = 0.14; }
    else if (settle > 0 && (settle -= real) <= 0) { resolve(false); flash = 0.6; onChange({ changed }); }
    if (hint) hint.run(real);
    if (dt > 0) advance(dt); else clock += real;
    flash *= Math.exp(-real * 3.4);
    night = mix(night, nightGoal, ease(3.2, real));
    moveCamera(real, false);
    draw();
    frames++;
    onFrame({ car, link, allowed, view });
  }

  const request = () => { if (!raf && !dead && visible) raf = requestAnimationFrame(frame); };

  function size() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width); height = Math.max(1, box.height);
    const screen = window.devicePixelRatio || 1;
    ratio = Math.min(screen < 1 ? screen : Math.max(screen, SMOOTH), maxRatio, Math.sqrt(MOST / (width * height)));
    renderer.resize(Math.round(width * ratio), Math.round(height * ratio));
    const kind = width / height < 0.85 ? "portrait" : "landscape";
    if (kind !== shape) load(kind);
    fittedKey = "";
  }

  // ---------- moving cones ----------
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const groundAt = ([px, py]) => view?.ground((px / width) * 2 - 1, 1 - (py / height) * 2);
  const canMove = () => step === "hero" || step === "optimiser";

  function coneNear([px, py], radius) {
    if (!view) return null;
    let best = radius, found = null;
    for (const c of cones) {
      const [x, y, w] = view.project(c.x, c.y, 0.25);
      if (w <= 0) continue;
      const d = Math.hypot(((x + 1) / 2) * width - px, ((1 - y) / 2) * height - py);
      if (d < best) { best = d; found = c; }
    }
    return found;
  }

  function place(c, x, y) {
    const dx = x - c.homeX, dy = y - c.homeY, d = Math.hypot(dx, dy), k = d > 7 ? 7 / d : 1;
    c.x = c.homeX + dx * k; c.y = c.homeY + dy * k;
    changed = dirty = true;
    request();
  }

  function grab(point) {
    const c = canMove() && coneNear(point, 34);
    if (!c) return false;
    endHint();
    const g = groundAt(point);
    drag = { id: c.id, cone: c, ox: g ? c.x - g[0] : 0, oy: g ? c.y - g[1] : 0 };
    chosen = -1; reveal = null;
    onDrag(true);
    request();
    return true;
  }
  function pull(point) {
    const g = drag && groundAt(point);
    if (!g) return;
    drag.ox *= 0.94; drag.oy *= 0.94;
    place(drag.cone, g[0] + drag.ox, g[1] + drag.oy);
  }
  function release() { if (!drag) return; drag = null; onDrag(false); onChange({ changed }); request(); }

  // Dragging isn't the only way: tap or click a cone to pick it up, then tap where it should go.
  const near = (a, b) => a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 8;
  function drop(point) {
    const g = chosen >= 0 && canMove() && groundAt(point);
    if (!g) return false;
    place(cones[chosen], g[0], g[1]);
    chosen = -1; onDrag(true); onDrag(false); onChange({ changed });
    return true;
  }

  let pressed = null;
  const mouse = {
    down(e) {
      if (e.pointerType === "touch" || e.button !== 0) return;
      const p = local(e), picked = chosen;
      if (grab(p)) { pressed = { p, id: drag.id, again: picked === drag.id }; canvas.setPointerCapture(e.pointerId); e.preventDefault(); } else drop(p);
    },
    move(e) { if (e.pointerType === "touch") return; if (drag) pull(local(e)); else canvas.style.cursor = canMove() && coneNear(local(e), 34) ? "grab" : ""; if (drag) canvas.style.cursor = "grabbing"; },
    up(e) {
      if (e.pointerType === "touch") return;
      release();
      if (pressed && !pressed.again && near(pressed.p, local(e))) { chosen = pressed.id; request(); }
      pressed = null;
    },
  };
  // A finger that starts on a cone and moves up or down straight away is scrolling. Moving sideways,
  // or resting on the cone for a moment first, picks it up.
  let touch = null;
  const finger = {
    start(e) {
      if (e.touches.length > 1) { touch = null; release(); return; }
      const p = local(e.touches[0]), c = canMove() && coneNear(p, 30);
      touch = { p, at: e.timeStamp, live: false, id: c ? c.id : -1, before: chosen };
      if (c) { endHint(); chosen = c.id; request(); }
    },
    move(e) {
      if (!touch) return;
      const p = local(e.touches[0]);
      if (touch.id < 0) { if (!near(touch.p, p)) touch = null; return; }
      if (!touch.live) {
        if (near(touch.p, p)) return;
        const dx = Math.abs(p[0] - touch.p[0]), dy = Math.abs(p[1] - touch.p[1]), t = e.timeStamp - touch.at;
        if (!e.cancelable || (dy > dx && t < 260)) { touch = null; chosen = -1; request(); return; }
        touch.live = grab(touch.p);
      }
      if (touch.live) { e.preventDefault(); pull(p); }
    },
    end(e) {
      const t = touch;
      touch = null;
      if (t && !t.live && e.type === "touchend" && canMove()) {
        if (t.id < 0) drop(t.p); else chosen = t.before === t.id ? -1 : t.id;
      } else chosen = -1;
      release(); request();
    },
  };
  canvas.addEventListener("pointerdown", mouse.down);
  canvas.addEventListener("pointermove", mouse.move);
  canvas.addEventListener("pointerup", mouse.up);
  canvas.addEventListener("pointercancel", mouse.up);
  canvas.addEventListener("touchstart", finger.start, { passive: true });
  canvas.addEventListener("touchmove", finger.move, { passive: false });
  canvas.addEventListener("touchend", finger.end);
  canvas.addEventListener("touchcancel", finger.end);
  const lost = (e) => { e.preventDefault(); dead = true; onStatus("lost"); };
  canvas.addEventListener("webglcontextlost", lost);

  size();

  const api = {
    // For tests and stills: run the scene for a time without waiting for it.
    run(seconds) { for (let t = 0; t < seconds; t += 1 / 60) { if (dirty) { resolve(true); dirty = false; } advance(1 / 60); moveCamera(1 / 60, false); if (reveal) reveal.age = 151; } reveal = null; if (settle > 0) { settle = 0; resolve(false); } draw(); },
    loadCar: (files) => renderer.loadCar(files).then(request, () => {}),
    // Resizing clears the canvas, so draw at once rather than show a blank frame.
    resize() {
      const was = shape;
      size(); moveCamera(0, true);
      if (was !== shape && !playing) { api.run(4); moveCamera(0, true); }
      draw(); request();
    },
    dragging: () => !!drag,
    frame(rect) { frameRect = rect; fittedKey = ""; request(); },
    setStep(next) {
      if (next === step) return;
      const was = exploring();
      release();
      if (result.blocked || dirty) { cones.forEach((c) => { c.x = c.homeX; c.y = c.homeY; }); changed = dirty = false; settle = 0; resolve(false); onChange({ changed }); }
      step = next;
      if (exploring() && !was) { forget(); car.v = Math.min(car.v, 6); release(); look(); plan = planAhead(car, cones.filter((c) => seen.has(c.id))); }
      if (exploring() && was && next !== "planner") { forget(); look(); }
      if (next !== "mapping") lidar = true;
      if (next === "optimiser" && was) { const corridor = buildCorridor(cones); reveal = { corridor, offsets: new Float64Array(corridor.n).fill(0.5), age: 0, rate: 2 }; }
      if (next !== "actuation") link = true;
      if (next !== "firmware") allowed = true;
      endHint(); chosen = -1;
      if (dirty) { resolve(false); dirty = false; }
      status(); request();
    },
    setNight(on, now) { nightGoal = on ? 1 : 0; if (now) night = nightGoal; request(); },
    setPlaying(on) { playing = on; last = 0; request(); },
    endInvite() { endHint(); request(); },
    setVisible(on) { if (!on) endHint(); visible = on; last = 0; if (on) request(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
    // With motion paused, jump to how things end up, so the picture always matches the words.
    setLink(on) { link = on; status(); if (!playing) api.run(on ? 2 : 4); request(); },
    setLidar(on) { lidar = on; status(); if (!playing) api.run(on ? 1.5 : 4); request(); },
    setAllowed(on) { allowed = on; status(); if (!playing) api.run(on ? 2 : 4); request(); },
    reset() { cones.forEach((c) => { c.x = c.homeX; c.y = c.homeY; }); changed = false; dirty = true; chosen = -1; request(); onChange({ changed }); },
    // Keyboard control: step through cones, then nudge the chosen one relative to the screen.
    choose(delta) { chosen = chosen < 0 ? 0 : (chosen + delta + cones.length) % cones.length; endHint(chosen); request(); return { number: Math.floor(chosen / 2) + 1, left: chosen % 2 === 0, total: cones.length / 2 }; },
    nudge(rx, ry) { if (chosen < 0) api.choose(1); const c = cones[chosen]; place(c, c.x + rx, c.y + ry); return message; },
    chosen: () => chosen,
    drive: () => ({ accel: car.accel, lat: car.v * car.yawRate, left: car.torque[0], right: car.torque[1] }), // for checks
    unchoose() { chosen = -1; request(); },
    // Shows what the cones are for by really moving one, once.
    invite(quietly) {
      if (hint || changed || drag || exploring()) return null;
      const id = shape === "portrait" ? 36 : 14, c = cones[id], mate = cones[id ^ 1], dx = (mate.x - c.x) * 0.16, dy = (mate.y - c.y) * 0.16; // small enough never to block the track
      if (quietly) { hint = { id, strength: 1, run() {} }; request(); return id; }
      hint = { id, strength: 0, age: 0, run(dt) {
        this.age += dt;
        this.strength = clamp(this.age / 0.4, 0, 1);
        const wave = this.age < 0.5 ? 0 : this.age < 3.7 ? Math.sin(((this.age - 0.5) / 3.2) * Math.PI) ** 2 : 0;
        if (this.age < 3.9) { c.x = c.homeX + dx * wave; c.y = c.homeY + dy * wave; dirty = true; }
      } };
      request();
      return id;
    },
    // Where the 30 m mark sits on screen, for its label.
    rangePoint() { if (!view || step !== "perception") return null; const a = car.yaw, [x, y, w] = view.project(car.x + Math.cos(a) * 30, car.y + Math.sin(a) * 30); return w > 0 ? [((x + 1) / 2) * width, ((1 - y) / 2) * height] : null; },
    carPoint() { if (!view) return null; const [x, y] = view.project(car.x, car.y, 0.4); return [((x + 1) / 2) * width, ((1 - y) / 2) * height]; },
    conePoint(id) { if (!view) return null; const [x, y] = view.project(cones[id].x, cones[id].y, 0.45); return [((x + 1) / 2) * width, ((1 - y) / 2) * height]; },
    state: () => ({ slam: slam && { off: Math.hypot(slam.estimate.x - car.x, slam.estimate.y - car.y), map: Math.max(0, ...[...slam.map].map(([id, m]) => Math.hypot(m.x - cones[id].x, m.y - cones[id].y))), size: slam.map.size }, step, blocked: result.blocked, kind: result.kind, car: { x: car.x, y: car.y, v: car.v, off: car.off }, changed, chosen, hinting: !!hint, astray: Math.max(...cones.map((c) => Math.hypot(c.x - c.homeX, c.y - c.homeY))), seen: seen.size, cones: cones.length, shape, ratio, frames, playing, visible, dragging: !!drag, gap: Math.min(...cones.map((c) => gapTo(car, c))) }),
    destroy() {
      dead = true; if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", mouse.down); canvas.removeEventListener("pointermove", mouse.move); canvas.removeEventListener("pointerup", mouse.up); canvas.removeEventListener("pointercancel", mouse.up);
      canvas.removeEventListener("touchstart", finger.start); canvas.removeEventListener("touchmove", finger.move); canvas.removeEventListener("touchend", finger.end); canvas.removeEventListener("touchcancel", finger.end);
      canvas.removeEventListener("webglcontextlost", lost);
      renderer.destroy(); // hands the graphics memory back now, not whenever the browser gets to it
    },
  };
  request();
  return api;
}
