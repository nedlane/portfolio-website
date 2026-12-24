// Invented tracks for the demo. Units are metres, x to the right, y away from the viewer.
// Each is a closed centreline. The cones are placed along it in left and right pairs.
export const TRACKS = {
  landscape: {
    pairs: 36,
    width: 4.8,
    points: [
      [-8, -12], [3, -12.6], [14, -12], [22, -8.6], [23.4, -1.6], [18, 3], [11, 1.6], [5, -2.6], [-2, -4.6], [-7.4, -1], [-7, 4.2],
      [-1.6, 6.8], [5.4, 6.6], [12.6, 7], [16, 11.4], [11.6, 15.6], [3, 15.8], [-7, 14], [-14.4, 10], [-18.4, 5], [-23.4, 0.4], [-22.8, -6.4], [-16.6, -10.8],
    ],
  },
  portrait: {
    pairs: 23,
    width: 4.4,
    points: [
      [9.2, -7], [10.4, -1], [7.6, 3], [4.8, 6], [6.4, 10.4], [4.6, 15], [-1, 16.4], [-6.6, 14.4], [-9.4, 9.6],
      [-7.8, 4.6], [-7.4, 0], [-10.2, -4.4], [-8.6, -9.6], [-3, -11.8], [4.4, -11.4],
    ],
  },
};

const catmull = (a, b, c, d, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
};

export function smoothLoop(points, perSegment) {
  const n = points.length, out = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      out.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
    }
  }
  return out;
}

export function evenLoop(points, count) {
  const n = points.length, s = [0];
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    s.push(s[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const out = [];
  for (let k = 0, i = 0; k < count; k++) {
    const target = (k * s[n]) / count;
    while (s[i + 1] < target) i++;
    const t = (target - s[i]) / (s[i + 1] - s[i]), a = points[i], b = points[(i + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// Cones come back as pairs: cone 2i is on the left at gate i and cone 2i + 1 is on the right.
export function placeCones({ points, pairs, width }) {
  const centre = evenLoop(smoothLoop(points, 24), pairs), cones = [];
  centre.forEach((p, i) => {
    const a = centre[(i + pairs - 1) % pairs], b = centre[(i + 1) % pairs];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    cones.push({ x: p[0] + (nx * width) / 2, y: p[1] + (ny * width) / 2, left: true });
    cones.push({ x: p[0] - (nx * width) / 2, y: p[1] - (ny * width) / 2, left: false });
  });
  cones.forEach((c, id) => Object.assign(c, { id, homeX: c.x, homeY: c.y }));
  return cones;
}

// Another lane of cones further out. Only the perception step uses it, to show how far the sensor reaches.
export function placeOutfield(cones, pairs) {
  const xs = cones.map((c) => c.x), ys = cones.map((c) => c.y), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
  const out = [];
  for (let i = 0; i < pairs; i++) {
    const a = (i / pairs) * 2 * Math.PI, wave = 13 + 2.5 * Math.sin(a * 3);
    for (const side of [0, 4.6]) out.push({ id: 1000 + out.length, left: side === 0, x: (lo[0] + hi[0]) / 2 + Math.cos(a) * ((hi[0] - lo[0]) / 2 + wave + side), y: (lo[1] + hi[1]) / 2 + Math.sin(a) * ((hi[1] - lo[1]) / 2 + wave + side) });
  }
  return out;
}
