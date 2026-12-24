// Geometry for the cone and the car, as flat triangles: position, normal, material.
export const MATERIAL = { body: 0, carbon: 1, accent: 2, tyre: 3, metal: 4, hollow: 5, lamp: 6, tail: 7 };

const builder = () => {
  const out = [];
  const tri = (a, b, c, m, normals) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    [a, b, c].forEach((p, i) => out.push(...p, ...(normals ? normals[i] : n.map((q) => q / l)), m));
  };
  const quad = (a, b, c, d, m) => { tri(a, b, c, m); tri(a, c, d, m); };
  // A box between x0..x1, y0..y1, z0..z1. `rake` lifts the back edge to angle a wing.
  const box = (x0, x1, y0, y1, z0, z1, m, rake = 0) => {
    const p = (x, y, z) => [x, y, z + (x === x0 ? rake : 0)];
    quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), m);
    quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y0, z0), p(x0, y0, z0), m);
    quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), m);
    quad(p(x1, y1, z0), p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1), m);
    quad(p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1), m);
    quad(p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), m);
  };
  // A thin rod between two points.
  const rod = (a, b, r, m) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w = d.map((q) => q / l);
    const up = Math.abs(w[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    const s = [w[1] * up[2] - w[2] * up[1], w[2] * up[0] - w[0] * up[2], w[0] * up[1] - w[1] * up[0]], sl = Math.hypot(...s);
    const e = s.map((q) => (q / sl) * r), f = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]];
    const ring = (c) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => c.map((q, k) => q + e[k] * i + f[k] * j));
    const p = ring(a), q = ring(b);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(p[i], p[j], q[j], q[i], m); }
  };
  // A skin pulled over rounded cross-sections along x.
  const loft = (sections, m, centre = 0) => {
    const ring = ({ x, w, lo, hi }) => {
      const h = hi - lo;
      return [[-0.62, 0], [0.62, 0], [1, 0.22], [1, 0.6], [0.6, 0.94], [0.25, 1], [-0.25, 1], [-0.6, 0.94], [-1, 0.6], [-1, 0.22]].map(([y, z]) => [x, centre + y * w, lo + z * h]);
    };
    const rings = sections.map(ring);
    for (let s = 0; s < rings.length - 1; s++) for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      quad(rings[s][i], rings[s + 1][i], rings[s + 1][j], rings[s][j], m);
    }
    for (const [r, flip] of [[rings[0], false], [rings[rings.length - 1], true]]) for (let i = 1; i < 9; i++) flip ? tri(r[0], r[i + 1], r[i], m) : tri(r[0], r[i], r[i + 1], m);
  };
  return { out, tri, quad, box, rod, loft };
};

// Small Formula SAE cones: one solid colour, a wide square foot and an open, flat top.
// Proportions follow the rules (210 mm foot, 140 mm body, 50 mm top, 300 mm tall).
export function coneMesh() {
  const { out, tri, quad } = builder(), sides = 24, M = MATERIAL.body, foot = 0.21, cut = 0.045;
  const edge = [[foot, foot - cut], [foot - cut, foot], [cut - foot, foot], [-foot, foot - cut], [-foot, cut - foot], [cut - foot, -foot], [foot - cut, -foot], [foot, cut - foot]];
  edge.forEach(([x, y], i) => {
    const [u, v] = edge[(i + 1) % 8], k = 0.95;
    quad([x, y, 0], [u, v, 0], [u, v, 0.028], [x, y, 0.028], M);
    quad([x, y, 0.028], [u, v, 0.028], [u * k, v * k, 0.04], [x * k, y * k, 0.04], M);
    tri([0, 0, 0.04], [x * k, y * k, 0.04], [u * k, v * k, 0.04], M);
  });
  const p = (t, q, z) => [Math.cos(t) * q, Math.sin(t) * q, z], n = (t, up) => [Math.cos(t) * 0.97, Math.sin(t) * 0.97, up];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * 2 * Math.PI, b = ((i + 1) / sides) * 2 * Math.PI;
    for (const [r0, z0, r1, z1, u0, u1] of [[0.158, 0.04, 0.142, 0.062, 0.7, 0.24], [0.142, 0.062, 0.058, 0.55, 0.2, 0.2], [0.058, 0.55, 0.05, 0.56, 0.5, 0.9]]) {
      tri(p(a, r0, z0), p(b, r0, z0), p(b, r1, z1), M, [n(a, u0), n(b, u0), n(b, u1)]);
      tri(p(a, r0, z0), p(b, r1, z1), p(a, r1, z1), M, [n(a, u0), n(b, u1), n(a, u1)]);
    }
    tri(p(a, 0.05, 0.56), p(b, 0.05, 0.56), p(b, 0.04, 0.556), M);
    tri(p(a, 0.05, 0.56), p(b, 0.04, 0.556), p(a, 0.04, 0.556), M);
    tri([0, 0, 0.53], p(a, 0.04, 0.556), p(b, 0.04, 0.556), MATERIAL.hollow);
  }
  return new Float32Array(out);
}

export function carMesh() {
  const { out, box, rod, loft } = builder(), M = MATERIAL;
  loft([
    { x: 1.72, w: 0.07, lo: 0.13, hi: 0.2 }, { x: 1.58, w: 0.13, lo: 0.1, hi: 0.28 }, { x: 1.3, w: 0.19, lo: 0.09, hi: 0.38 },
    { x: 0.95, w: 0.235, lo: 0.08, hi: 0.47 }, { x: 0.55, w: 0.28, lo: 0.07, hi: 0.53 }, { x: 0.32, w: 0.3, lo: 0.07, hi: 0.5 },
  ], M.body);
  loft([{ x: 0.32, w: 0.3, lo: 0.07, hi: 0.5 }, { x: 0.05, w: 0.31, lo: 0.07, hi: 0.46 }, { x: -0.12, w: 0.31, lo: 0.07, hi: 0.5 }], M.body);
  loft([{ x: 0.36, w: 0.2, lo: 0.4, hi: 0.545 }, { x: 0.05, w: 0.22, lo: 0.35, hi: 0.5 }, { x: -0.1, w: 0.2, lo: 0.4, hi: 0.56 }], M.carbon);
  loft([{ x: -0.1, w: 0.27, lo: 0.07, hi: 0.72 }, { x: -0.35, w: 0.26, lo: 0.08, hi: 0.68 }, { x: -0.7, w: 0.2, lo: 0.1, hi: 0.52 }, { x: -0.98, w: 0.12, lo: 0.14, hi: 0.36 }], M.body);
  for (const y of [-0.41, 0.41]) loft([{ x: 0.42, w: 0.1, lo: 0.08, hi: 0.3 }, { x: 0.2, w: 0.155, lo: 0.06, hi: 0.35 }, { x: -0.25, w: 0.15, lo: 0.06, hi: 0.32 }, { x: -0.52, w: 0.07, lo: 0.08, hi: 0.22 }], M.body, y);
  for (const y of [-0.41, 0.41]) box(0.425, 0.445, y - 0.075, y + 0.075, 0.1, 0.27, M.carbon);
  box(0.3, 1.5, -0.035, 0.035, 0.43, 0.545, M.accent, 0.03);
  box(-0.62, 0.6, -0.56, 0.56, 0.035, 0.06, M.carbon);
  // wings
  box(1.52, 1.8, -0.72, 0.72, 0.06, 0.085, M.carbon, 0.03);
  box(1.42, 1.56, -0.72, -0.2, 0.13, 0.15, M.accent, 0.07);
  box(1.42, 1.56, 0.2, 0.72, 0.13, 0.15, M.accent, 0.07);
  for (const y of [-0.73, 0.71]) box(1.38, 1.8, y, y + 0.02, 0.04, 0.27, M.carbon);
  box(-1.02, -0.72, -0.5, 0.5, 0.78, 0.81, M.carbon, 0.05);
  box(-1.1, -0.95, -0.5, 0.5, 0.89, 0.91, M.accent, 0.1);
  for (const y of [-0.52, 0.5]) box(-1.12, -0.68, y, y + 0.02, 0.6, 1.02, M.carbon);
  for (const y of [-0.16, 0.16]) rod([-0.82, y, 0.4], [-0.86, y, 0.8], 0.018, M.carbon);
  // roll hoops and the sensor on top
  for (const y of [-1, 1]) { rod([-0.14, 0.25 * y, 0.4], [-0.16, 0.13 * y, 0.98], 0.022, M.carbon); rod([0.42, 0.2 * y, 0.45], [0.4, 0.12 * y, 0.68], 0.018, M.carbon); rod([-0.16, 0.13 * y, 0.95], [-0.62, 0.16 * y, 0.5], 0.016, M.carbon); }
  rod([-0.16, -0.14, 0.98], [-0.16, 0.14, 0.98], 0.022, M.carbon);
  rod([0.4, -0.13, 0.68], [0.4, 0.13, 0.68], 0.018, M.carbon);
  box(-0.24, -0.08, -0.075, 0.075, 1, 1.1, M.metal);
  box(-0.245, -0.075, -0.08, 0.08, 1.035, 1.065, M.accent);
  // suspension
  for (const y of [-1, 1]) for (const [x, w] of [[1.1, 0.2], [-0.6, 0.2]]) for (const z of [0.17, 0.35]) {
    rod([x + 0.2, w * y, z + 0.02], [x, 0.56 * y, z], 0.012, M.metal);
    rod([x - 0.2, w * y, z + 0.02], [x, 0.56 * y, z], 0.012, M.metal);
  }
  for (const y of [-0.11, 0.07]) box(1.57, 1.6, y, y + 0.04, 0.19, 0.225, M.lamp);
  box(-1.01, -0.98, -0.07, 0.07, 0.26, 0.31, M.tail);
  return new Float32Array(out);
}

export function wheelMesh() {
  const { out, tri, quad } = builder(), M = MATERIAL, n = 26, r = 0.262, w = 0.105;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI;
    const p = (t, q, y) => [Math.cos(t) * q, y, Math.sin(t) * q];
    quad(p(a, r, -w * 0.8), p(a, r, w * 0.8), p(b, r, w * 0.8), p(b, r, -w * 0.8), M.tyre);
    for (const s of [-1, 1]) {
      const y = w * s, f = s > 0;
      const ring = (q0, y0, q1, y1, m) => (f ? quad(p(a, q0, y0), p(a, q1, y1), p(b, q1, y1), p(b, q0, y0), m) : quad(p(b, q0, y0), p(b, q1, y1), p(a, q1, y1), p(a, q0, y0), m));
      ring(r, y * 0.8, r * 0.93, y, M.tyre);
      ring(r * 0.93, y, r * 0.64, y, M.tyre);
      ring(r * 0.64, y, r * 0.58, y * 0.9, M.accent);
      if (i % 5 < 2) ring(r * 0.58, y * 0.9, r * 0.12, y * 0.62, M.metal); else ring(r * 0.58, y * 0.5, r * 0.12, y * 0.5, M.carbon);
      f ? tri([0, y * 0.7, 0], p(b, r * 0.12, y * 0.7), p(a, r * 0.12, y * 0.7), M.metal) : tri([0, y * 0.7, 0], p(a, r * 0.12, y * 0.7), p(b, r * 0.12, y * 0.7), M.metal);
    }
  }
  return new Float32Array(out);
}
