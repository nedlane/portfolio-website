// A small car model and the controller that drives it. All values are generic.
// The solver, the driving and the picture all use these sizes, so what you see is what was checked.
export const CAR = { length: 3.66, width: 1.86, wheelbase: 2.1, maxSteer: 0.76, coneRadius: 0.3, clearance: 0.52, scale: 1.25 };
export const LIMITS = { grip: 10, drive: 6, brake: 5, top: 17 };
const STOP = 6.3; // the brakes proper, for when the car is told to stop

const UNDERSTEER = 0.011; // what the car really does. The follower starts at zero and learns it.
const FINE = 5; // points drawn between each pair of stations for the car to follow

// Gap between the car's outline and the edge of a cone. Negative means they touch.
export function gapTo(car, cone) {
  const x = cone.x - car.x, y = cone.y - car.y, cos = Math.cos(car.yaw), sin = Math.sin(car.yaw);
  const along = x * cos + y * sin, across = Math.abs(-x * sin + y * cos);
  const a = Math.max(along - CAR.length * 0.62, -CAR.length * 0.38 - along), b = across - CAR.width / 2;
  return (a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b)) - CAR.coneRadius;
}

export const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createCar(path, at = 0) {
  return { x: path.x[at], y: path.y[at], yaw: path.heading[at], v: path.v[at] * 0.8, pace: path.v[at] * 0.8, yawRate: 0, steer: 0, accel: 0, index: at, on: null, at: 0, learned: 0, wheel: 0, torque: [0, 0], assist: 0, target: null, off: 0, bend: 0 };
}

// A finer copy of the path with no corners in it, so what the follower aims at moves smoothly.
function smoothPath(path) {
  if (path.fine) return path.fine;
  const { n, closed } = path, m = closed ? n * FINE : (n - 1) * FINE + 1, f = { m, closed, x: new Float64Array(m), y: new Float64Array(m), v: new Float64Array(m), s: new Float64Array(m + 1), ax: new Float64Array(m) };
  const pick = (i) => (closed ? (i + n) % n : clamp(i, 0, n - 1));
  for (let q = 0; q < m; q++) {
    const i = Math.floor(q / FINE), t = (q % FINE) / FINE, k = [pick(i - 1), pick(i), pick(i + 1), pick(i + 2)];
    const w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    for (let j = 0; j < 4; j++) { f.x[q] += w[j] * path.x[k[j]]; f.y[q] += w[j] * path.y[k[j]]; }
    f.v[q] = Math.sqrt(path.v[k[1]] ** 2 * (1 - t) + path.v[k[2]] ** 2 * t);
  }
  for (let q = 0; q < m; q++) { const r = closed ? (q + 1) % m : Math.min(q + 1, m - 1); f.s[q + 1] = f.s[q] + Math.hypot(f.x[r] - f.x[q], f.y[r] - f.y[q]); }
  f.length = f.s[closed ? m : m - 1];
  // Ease the speed over a couple of metres, never above what the plan allows, so drive and brakes blend.
  const reach = 9, eased = Float64Array.from(f.v);
  for (let q = 0; q < m; q++) { let sum = 0, total = 0; for (let j = -reach; j <= reach; j++) { const r = closed ? (q + j + m) % m : clamp(q + j, 0, m - 1), w = 1 + Math.cos((Math.PI * j) / (reach + 1)); sum += w * f.v[r]; total += w; } eased[q] = Math.min(sum / total, f.v[q]); }
  f.v = eased;
  for (let q = 0; q < m; q++) { const a = closed ? (q + m - 4) % m : Math.max(0, q - 4), b = closed ? (q + 4) % m : Math.min(m - 1, q + 4); let ds = f.s[b] - f.s[a]; if (ds <= 0) ds += f.length; f.ax[q] = (f.v[b] ** 2 - f.v[a] ** 2) / (2 * Math.max(ds, 0.05)); }
  return (path.fine = f);
}

// Where the car is along the path, between points as well as on them.
function project(f, x, y, near) {
  let best = 1e9, at = 0;
  const full = near < 0, from = full ? 0 : near - 8, to = full ? f.m - 1 : near + 26;
  for (let q = from; q <= to; q++) {
    const i = f.closed ? (q + f.m) % f.m : clamp(q, 0, f.m - 2), j = f.closed ? (i + 1) % f.m : i + 1;
    const dx = f.x[j] - f.x[i], dy = f.y[j] - f.y[i], t = clamp(((x - f.x[i]) * dx + (y - f.y[i]) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1), d = (f.x[i] + dx * t - x) ** 2 + (f.y[i] + dy * t - y) ** 2;
    if (d < best) { best = d; at = i + t; }
  }
  return { at, distance: Math.sqrt(best) };
}

function along(f, at, ahead) {
  const i0 = Math.floor(at) % f.m;
  let s = f.s[i0] + (at - Math.floor(at)) * (f.s[i0 + 1] - f.s[i0]) + ahead;
  if (f.closed) s = ((s % f.length) + f.length) % f.length; else s = clamp(s, 0, f.length - 1e-6);
  let lo = 0, hi = f.closed ? f.m : f.m - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f.s[mid] <= s) lo = mid; else hi = mid; }
  const j = f.closed ? (lo + 1) % f.m : lo + 1, t = (s - f.s[lo]) / (f.s[lo + 1] - f.s[lo] + 1e-9), mix = (a) => a[lo] + (a[j] - a[lo]) * t;
  return { x: mix(f.x), y: mix(f.y), v: mix(f.v), ax: mix(f.ax) };
}

// Pure pursuit: aim at a point ahead on the path and steer the arc that reaches it.
export function driveCar(car, path, dt, allowed = true) {
  const f = smoothPath(path);
  let found = project(f, car.x, car.y, car.on === path ? Math.floor(car.at) : -1);
  if (found.distance > 2.5) found = project(f, car.x, car.y, -1);
  car.on = path; car.at = found.at; car.off = found.distance;
  car.index = Math.min(path.n - 1, Math.floor(found.at / FINE));

  // Look further ahead the faster it goes, using a settled speed so the aim point never jumps.
  car.pace += (car.v - car.pace) * Math.min(1, dt / 0.25);
  const aim = along(f, car.at, 1.9 + 0.2 * car.pace);
  const angle = wrap(Math.atan2(aim.y - car.y, aim.x - car.x) - car.yaw);
  car.target = [aim.x, aim.y];
  car.bend = (2 * Math.sin(angle)) / Math.max(Math.hypot(aim.x - car.x, aim.y - car.y), 1.2);
  const wanted = clamp(Math.atan(car.bend * (CAR.wheelbase + car.learned * car.v * car.v)), -CAR.maxSteer, CAR.maxSteer);
  car.steer += clamp((wanted - car.steer) * Math.min(1, dt / 0.06), -2.6 * dt, 2.6 * dt);

  // Drive and brakes only get the grip that cornering leaves over, and come on smoothly.
  const now = along(f, car.at, 0), soon = along(f, car.at, car.v * 0.12);
  const spare = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(car.v * car.yawRate) / LIMITS.grip) ** 2));
  let push = soon.ax + 2.4 * (now.v - car.v);
  push = clamp(push, -LIMITS.brake * Math.max(spare, 0.15), LIMITS.drive * spare);
  if (Math.abs(push) < 0.25) push = 0;
  if (!allowed) push = -STOP;
  if (now.v < 0.05 && car.v < 0.6) push = -6;
  car.accel += clamp(push - car.accel, -(allowed ? 60 : 90) * dt, 26 * dt);
  car.v = Math.max(0, car.v + car.accel * dt);
  if (car.v === 0) car.accel = Math.max(0, car.accel);

  // The car turns a little less than asked as it goes faster, and never more than grip allows.
  let rate = (car.v * Math.tan(car.steer)) / (CAR.wheelbase + UNDERSTEER * car.v * car.v);
  const most = (LIMITS.grip * 1.3) / Math.max(car.v, 1);
  rate = clamp(rate, -most, most);
  car.yawRate += (rate - car.yawRate) * Math.min(1, dt / 0.06);
  if (car.v > 5 && Math.abs(car.yawRate) > 0.35 && Math.abs(rate) < most) {
    const seen = ((car.v * Math.tan(car.steer)) / car.yawRate - CAR.wheelbase) / (car.v * car.v);
    car.learned = clamp(car.learned + (seen - car.learned) * 0.3 * dt, 0, 0.03);
  }
  car.yaw = wrap(car.yaw + car.yawRate * dt);
  car.x += Math.cos(car.yaw) * car.v * dt;
  car.y += Math.sin(car.yaw) * car.v * dt;
  car.wheel += (car.v * dt) / (0.26 * CAR.scale);

  // Only the rear wheels drive, and they slow the car too. Both sides get the same limit. In a corner
  // the outside wheel is asked to turn faster than the inside one, and a little more so while the car
  // is turning less than asked. So on the way in the inside wheel does more of the slowing, on the way
  // out the outside wheel does more of the driving, and both help the car round.
  const asked = clamp((car.v * Math.tan(car.steer)) / CAR.wheelbase, -LIMITS.grip / Math.max(car.v, 1), LIMITS.grip / Math.max(car.v, 1));
  const short = asked - car.yawRate, help = Math.sign(short) * Math.max(0, Math.abs(short) - 0.02);
  car.assist += (help - car.assist) * Math.min(1, dt / 0.1);
  const effort = car.accel >= 0 ? car.accel / LIMITS.drive : car.accel / LIMITS.brake;
  const shift = clamp(car.assist * 0.9, -0.35, 0.35) * Math.min(1, Math.abs(effort) * 1.5);
  car.torque = [effort - shift, effort + shift].map((t, i) => {
    const kept = effort >= 0 ? clamp(t, 0, 1.2) : clamp(t, -1, 0);
    return car.torque[i] + (kept - car.torque[i]) * Math.min(1, dt / 0.05);
  });
  return car;
}
