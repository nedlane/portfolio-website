// A small car model and the controller that drives it. All values are generic.
// The solver, the driving and the picture all use these sizes, so what you see is what was checked.
export const CAR = { length: 3.66, width: 1.86, wheelbase: 2.1, maxSteer: 0.76, coneRadius: 0.24, clearance: 0.46, scale: 1.25 };
export const LIMITS = { grip: 12, drive: 7.5, brake: 12, top: 21 };

const UNDERSTEER = 0.011; // what the car really does. The controller starts at zero and learns it.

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
  return { x: path.x[at], y: path.y[at], yaw: path.heading[at], v: path.v[at] * 0.8, yawRate: 0, steer: 0, accel: 0, index: at, learned: 0, wheel: 0, torque: [0, 0, 0, 0], target: null, off: 0 };
}

export function locate(path, x, y, near = -1) {
  let best = 1e9, at = 0;
  const n = path.n, from = near < 0 ? 0 : -6, to = near < 0 ? n : 22;
  for (let q = from; q < to; q++) {
    const i = path.closed ? (((near < 0 ? 0 : near) + q) % n + n) % n : clamp((near < 0 ? 0 : near) + q, 0, n - 1);
    const d = (path.x[i] - x) ** 2 + (path.y[i] - y) ** 2;
    if (d < best) { best = d; at = i; }
  }
  return { index: at, distance: Math.sqrt(best) };
}

function pointAhead(path, index, distance) {
  let i = index, left = distance;
  const last = path.closed ? Infinity : path.n - 1;
  for (let guard = 0; guard < path.n; guard++) {
    if (i >= last) return [path.x[path.n - 1], path.y[path.n - 1]];
    const a = i % path.n, b = (i + 1) % path.n, ds = path.s[a + 1] - path.s[a];
    if (ds >= left) { const t = left / ds; return [path.x[a] + (path.x[b] - path.x[a]) * t, path.y[a] + (path.y[b] - path.y[a]) * t]; }
    left -= ds; i++;
  }
  return [path.x[index], path.y[index]];
}

// Pure pursuit: aim at a point ahead on the path and steer the arc that reaches it.
export function driveCar(car, path, dt, allowed = true) {
  let found = locate(path, car.x, car.y, car.index);
  if (found.distance > 2.5) found = locate(path, car.x, car.y);
  car.index = found.index;
  car.off = found.distance;
  const reach = 1.5 + 0.15 * car.v;
  const [tx, ty] = pointAhead(path, car.index, reach);
  const angle = wrap(Math.atan2(ty - car.y, tx - car.x) - car.yaw);
  const bend = (2 * Math.sin(angle)) / Math.max(Math.hypot(tx - car.x, ty - car.y), 0.8);
  car.target = [tx, ty];
  car.bend = bend;
  const wanted = clamp(Math.atan(bend * (CAR.wheelbase + car.learned * car.v * car.v)), -CAR.maxSteer, CAR.maxSteer);
  car.steer += clamp(wanted - car.steer, -9 * dt, 9 * dt);

  const i = car.index, next = path.closed ? (i + 1) % path.n : Math.min(i + 1, path.n - 1), goal = path.v[next];
  let accel = path.ax[i] + 5 * (goal - car.v);
  if (!allowed) accel = -LIMITS.brake * 0.7;
  if (goal < 0.05 && car.v < 0.6) accel = -6;
  car.accel = clamp(accel, -LIMITS.brake, LIMITS.drive);
  car.v = Math.max(0, car.v + car.accel * dt);
  if (car.v === 0) car.accel = 0;

  // The car turns a little less than asked as it goes faster, and never more than grip allows.
  let rate = (car.v * Math.tan(car.steer)) / (CAR.wheelbase + UNDERSTEER * car.v * car.v);
  const most = (LIMITS.grip * 1.3) / Math.max(car.v, 1);
  rate = clamp(rate, -most, most);
  car.yawRate += (rate - car.yawRate) * Math.min(1, dt / 0.035);
  if (car.v > 5 && Math.abs(car.yawRate) > 0.35 && Math.abs(rate) < most) {
    const seen = ((car.v * Math.tan(car.steer)) / car.yawRate - CAR.wheelbase) / (car.v * car.v);
    car.learned = clamp(car.learned + (seen - car.learned) * 0.6 * dt, 0, 0.03);
  }
  car.yaw = wrap(car.yaw + car.yawRate * dt);
  car.x += Math.cos(car.yaw) * car.v * dt;
  car.y += Math.sin(car.yaw) * car.v * dt;
  car.wheel += (car.v * dt) / (0.26 * CAR.scale);

  // Drive is shared across four wheels, with more on the outside to help the car turn.
  const push = car.accel / LIMITS.drive, lean = clamp((car.v * car.yawRate) / LIMITS.grip, -1, 1) * 0.35;
  car.torque = [push * (0.8 - lean), push * (0.8 + lean), push * (1.1 - lean), push * (1.1 + lean)];
  return car;
}
