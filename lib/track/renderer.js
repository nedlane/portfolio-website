// A small WebGL2 renderer: ground, instanced cones, a car, flat cast shadows and
// glowing ribbons. World axes: x right, y away, z up. Distances in metres.
import { carMesh, coneMesh, wheelMesh } from "./meshes.js";
import { CAR } from "./car.js";

const mul = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};

// Camera from a point on the ground, a distance, a tilt and a turn. `shift` moves the picture in clip space.
export function makeView({ x, y, z = 0, distance, tilt, turn, fov, aspect, shiftX = 0, shiftY = 0 }) {
  const cp = Math.cos(tilt), sp = Math.sin(tilt), f = [Math.sin(turn) * -cp, Math.cos(turn) * cp, -sp];
  const eye = [x - f[0] * distance, y - f[1] * distance, z - f[2] * distance];
  const r = [Math.cos(turn), Math.sin(turn), 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r), -dot(u), dot(f), 1]);
  const t = 1 / Math.tan(fov / 2), near = 2, far = 320;
  const proj = new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, -shiftX, -shiftY, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
  const matrix = mul(proj, view);
  return {
    eye, matrix, f, r, u,
    project(px, py, pz = 0) {
      const m = matrix, w = m[3] * px + m[7] * py + m[11] * pz + m[15];
      return [(m[0] * px + m[4] * py + m[8] * pz + m[12]) / w, (m[1] * px + m[5] * py + m[9] * pz + m[13]) / w, w];
    },
    ground(nx, ny) {
      const a = ((nx - shiftX) * aspect) / t, b = (ny - shiftY) / t;
      const d = [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b);
      if (d[2] > -0.02) return null;
      const k = -eye[2] / d[2];
      return [eye[0] + d[0] * k, eye[1] + d[1] * k];
    },
  };
}

const LIGHT = `
uniform vec3 uSun; uniform float uNight; uniform vec3 uEye; uniform vec4 uCar; uniform float uBeam;
const vec3 DAY = vec3(1.0, 0.66, 0.34); const vec3 MOON = vec3(0.62, 0.78, 1.0);
float pool(vec2 p, vec2 c, float r) { float d = length(p - c) / r; return 1.0 / (1.0 + d * d * d * d); }
float floods(vec2 p) { return pool(p, vec2(-15.0, 9.0), 15.0) + pool(p, vec2(16.0, 7.0), 14.0) + pool(p, vec2(1.0, -12.0), 16.0); }
float beam(vec2 p) {
  vec2 d = p - uCar.xy - uCar.zw * 1.7; float a = dot(d, uCar.zw), s = dot(d, vec2(-uCar.w, uCar.z));
  float spread = 0.45 + a * 0.3; return uBeam * smoothstep(0.0, 0.8, a) * exp(-(s * s) / (spread * spread)) * exp(-a * 0.13) * 1.5;
}
vec3 tone(vec3 c) { c = max(c, 0.0); return pow(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), vec3(0.4545)); }
`;

const SHADERS = {
  ground: [`
in vec2 aPos; uniform mat4 uView; out vec2 vPos;
void main() { vPos = aPos; gl_Position = uView * vec4(aPos, 0.0, 1.0); }`, `
in vec2 vPos; uniform sampler2D uNoise; uniform vec4 uSweep; uniform vec4 uRing; uniform float uFade; out vec4 o; ${LIGHT}
void main() {
  vec3 grit = texture(uNoise, vPos * 0.31).rgb, wide = texture(uNoise, vPos * 0.021 + 0.37).rgb, mid = texture(uNoise, vPos * 0.083).rgb;
  vec2 slab = abs(fract(vPos / vec2(17.0, 1000.0) + vec2(0.31, 0.3)) - 0.5) * vec2(17.0, 1000.0);
  float seam = 0.55 * smoothstep(0.05, 0.0, 8.5 - slab.x - 0.01 + (grit.g - 0.5) * 0.09);
  float stone = smoothstep(0.62, 0.86, grit.r);
  float albedo = 0.052 + 0.036 * (wide.b - 0.5) + 0.03 * (mid.g - 0.5) + 0.034 * (grit.r - 0.5) + 0.03 * stone;
  albedo *= 1.0 - 0.55 * seam;
  vec3 n = normalize(vec3((grit.r - 0.5) * 0.5 + (mid.g - 0.5) * 0.14, (grit.g - 0.5) * 0.5 + (mid.r - 0.5) * 0.14, 1.0));
  vec3 v = normalize(uEye - vec3(vPos, 0.0)); vec3 h = normalize(v + uSun);
  float facing = max(dot(n, uSun), 0.0), shine = pow(max(dot(n, h), 0.0), 22.0);
  float across = dot(vPos, normalize(vec2(-uSun.y, uSun.x))) + (texture(uNoise, vPos * 0.009 + 0.2).b - 0.5) * 5.0;
  float sunlit = smoothstep(-0.45, 0.6, sin(across * 0.21 + 0.6) + 0.55 * sin(across * 0.47 + 2.1));
  float glare = exp(-pow(length((vPos - vec2(-30.0, 14.0)) / vec2(44.0, 34.0)), 2.0));
  vec3 day = albedo * (DAY * facing * (3.2 + 10.0 * glare) * sunlit + vec3(0.24, 0.42, 0.86) * 1.15) + DAY * shine * (0.05 + 0.16 * glare) * (0.3 + 1.8 * stone) * sunlit;
  float f = floods(vPos);
  vec3 night = albedo * (MOON * f * 1.35 * (0.55 + facing) + vec3(0.05, 0.075, 0.13)) + MOON * shine * 0.035 * f;
  vec3 c = mix(day, night, uNight);
  float b = beam(vPos); c += (albedo * 5.5 + stone * 0.05) * vec3(1.0, 0.9, 0.7) * b * mix(0.12, 1.0, uNight);
  if (uSweep.w > 0.0) {
    vec2 d = vPos - uSweep.xy; float r = length(d), a = atan(dot(d, vec2(-uCar.w, uCar.z)), dot(d, uCar.zw)), lag = mod(uSweep.z - a, 2.0944);
    float fan = smoothstep(1.0472, 1.03, abs(a)) * smoothstep(1.0, 2.2, r), reach = fan * smoothstep(34.0, 33.0, r);
    c += vec3(0.16, 0.85, 0.8) * uSweep.w * reach * (0.15 * exp(-lag * 5.0) + 0.03) * (0.6 + 0.8 * grit.r);
    c += vec3(0.16, 0.85, 0.8) * uSweep.w * fan * (0.9 * smoothstep(0.14, 0.0, abs(r - 34.0)) + 0.4 * (smoothstep(0.09, 0.0, abs(r - 10.0)) + smoothstep(0.09, 0.0, abs(r - 20.0)) + smoothstep(0.11, 0.0, abs(r - 30.0))));
    c += vec3(0.16, 0.85, 0.8) * uSweep.w * 0.35 * smoothstep(0.07, 0.0, abs(abs(a) - 1.0472) * r) * step(1.5, r) * step(r, 34.0);
  }
  if (uRing.w > 0.0) { float r = length(vPos - uCar.xy - uCar.zw * 0.45); c += uRing.rgb * uRing.w * (smoothstep(0.1, 0.0, abs(r - 2.8)) * 0.9 + 0.1 * smoothstep(2.8, 0.8, r)); }
  float far = smoothstep(26.0, 74.0, length(vPos * vec2(0.92, 1.0)));
  c = mix(c, mix(vec3(0.022, 0.026, 0.042), vec3(0.006, 0.01, 0.018), uNight), far);
  o = vec4(tone(c) + (grit.b - 0.5) * 0.012, 1.0);
}`],
  solid: [`
in vec3 aPos; in vec3 aNormal; in float aMaterial; in vec4 aCone; in vec2 aLook;
uniform mat4 uView; uniform mat4 uModel; uniform vec3 uSun; uniform float uShadow; uniform float uCones;
out vec3 vNormal; out vec3 vWorld; flat out float vMaterial; out vec2 vLook; out float vSide;
void main() {
  vec4 w = uCones > 0.5 ? vec4(aPos * aCone.z * vec3(1.35, 1.35, 1.35) + vec3(aCone.xy, aLook.x), 1.0) : uModel * vec4(aPos, 1.0);
  if (uShadow > 0.5) w = vec4(w.xy - uSun.xy / uSun.z * w.z, 0.004, 1.0);
  vNormal = uCones > 0.5 ? aNormal : mat3(uModel) * aNormal; vWorld = w.xyz; vMaterial = aMaterial; vLook = vec2(aCone.w, aLook.y); vSide = 0.0;
  gl_Position = uView * w;
}`, `
in vec3 vNormal; in vec3 vWorld; flat in float vMaterial; in vec2 vLook; in float vSide;
uniform float uShadow; uniform float uCones; uniform float uBrake; out vec4 o; ${LIGHT}
void main() {
  if (uShadow > 0.5) { o = vec4(mix(vec3(0.03, 0.025, 0.05), vec3(0.0, 0.004, 0.012), uNight), mix(0.72, 0.5, uNight)); return; }
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), h = normalize(v + uSun); vec3 a; float gloss = 0.25, glow = 0.0;
  if (uCones > 0.5) {
    vec3 hue = vLook.x >= 2.0 ? vec3(1.0, 0.62, 0.012) : vec3(0.012, 0.13, 0.72);
    float seen = clamp(fract(vLook.x) * 1.0101, 0.0, 1.0); a = vMaterial > 4.5 ? hue * 0.12 : hue; gloss = 0.4;
    a = mix(vec3(0.05, 0.055, 0.06), a, seen); glow = vLook.y;
  } else if (vMaterial < 0.5) { a = vec3(0.8, 0.8, 0.78); gloss = 0.9; }
  else if (vMaterial < 1.5) { a = vec3(0.022); gloss = 0.7; }
  else if (vMaterial < 2.5) { a = vec3(1.0, 0.56, 0.015); gloss = 0.6; }
  else if (vMaterial < 3.5) { a = vec3(0.014); gloss = 0.12; }
  else if (vMaterial < 4.5) { a = vec3(0.32); gloss = 0.8; }
  else if (vMaterial < 6.5) { o = vec4(1.0, 0.96, 0.86, 1.0); return; }
  else { o = vec4(mix(vec3(0.25, 0.01, 0.01), vec3(1.0, 0.16, 0.1), uBrake), 1.0); return; }
  float d = max(dot(n, uSun), 0.0), up = 0.5 + 0.5 * n.z, rim = pow(1.0 - max(dot(n, v), 0.0), 3.0), s = pow(max(dot(n, h), 0.0), 48.0) * gloss;
  vec3 day = a * (DAY * d * 3.1 + mix(vec3(0.2, 0.14, 0.11), vec3(0.5, 0.62, 0.9), up) * 0.72) + DAY * s * 1.6 + vec3(0.5, 0.6, 0.85) * rim * 0.16 * gloss;
  float f = 0.35 + 0.75 * floods(vWorld.xy);
  vec3 night = a * (MOON * f * (0.3 + 1.25 * d) * 1.15 + mix(vec3(0.02, 0.025, 0.04), vec3(0.09, 0.13, 0.2), up)) + MOON * (s * 1.1 + rim * 0.12 * gloss) * f;
  vec3 c = mix(day, night, uNight);
  if (uCones > 0.5) c += a * vec3(1.0, 0.92, 0.75) * beam(vWorld.xy) * 2.4 * mix(0.15, 1.0, uNight);
  c += (a * 1.2 + 0.12) * glow;
  o = vec4(tone(c), 1.0);
}`],
  // A detailed car, when one is supplied: packed vertices, a small palette and one paint texture.
  detailed: [`
in vec3 aPos; in float aMaterial; in vec3 aNormal; in vec2 aUv; uniform mat4 uView; uniform mat4 uModel; out vec3 vNormal; out vec3 vWorld; out vec2 vUv; flat out int vMaterial;
void main() { vec4 w = uModel * vec4(aPos, 1.0); vNormal = mat3(uModel) * aNormal; vWorld = w.xyz; vUv = aUv; vMaterial = int(aMaterial + 0.5); gl_Position = uView * w; }`, `
in vec3 vNormal; in vec3 vWorld; in vec2 vUv; flat in int vMaterial; uniform vec4 uPalette[48]; uniform int uPainted; uniform ivec3 uLamps; uniform vec4 uLit; uniform sampler2D uPaint; out vec4 o; ${LIGHT}
void main() {
  vec3 v = normalize(uEye - vWorld), n = normalize(vNormal);
  // Faces seen from behind mirror their light smoothly instead of flipping, so edges don't flash.
  float side = dot(n, v); if (side < 0.0) n = normalize(n - 2.0 * side * v);
  // The autonomous status light, the tractive system light and the brake light.
  if (vMaterial == uLamps.x) { o = vec4(mix(mix(vec3(0.24, 0.15, 0.02), vec3(0.02, 0.05, 0.2), uLit.w), mix(vec3(1.0, 0.82, 0.12), vec3(0.2, 0.45, 1.0), uLit.w), uLit.x), 1.0); return; }
  if (vMaterial == uLamps.y) { o = vec4(mix(vec3(0.2, 0.02, 0.02), mix(vec3(1.0, 0.12, 0.08), vec3(0.15, 1.0, 0.35), uLit.w), uLit.y), 1.0); return; }
  if (vMaterial == uLamps.z) { o = vec4(mix(vec3(0.22, 0.015, 0.015), vec3(1.0, 0.1, 0.07), uLit.z), 1.0); return; }
  vec3 h = normalize(v + uSun), a = uPalette[vMaterial].rgb; float gloss = 1.0 - uPalette[vMaterial].a;
  if (vMaterial == uPainted) { a = pow(texture(uPaint, vUv).rgb, vec3(2.2)) * 0.86; gloss = 0.75; }
  // Where the surface curves within a pixel, spread its highlight out rather than let it sparkle.
  vec3 curve = fwidth(n); float calm = 1.0 / (1.0 + 6.0 * dot(curve, curve));
  gloss *= calm;
  float d = max(dot(n, uSun), 0.0), up = 0.5 + 0.5 * n.z, rim = pow(1.0 - max(dot(n, v), 0.0), 4.0), s = pow(max(dot(n, h), 0.0), mix(10.0, 34.0, gloss)) * gloss;
  vec3 r = reflect(-v, n); float sky = smoothstep(-0.05, 0.75, r.z);
  vec3 day = a * (DAY * d * 3.3 + mix(vec3(0.22, 0.16, 0.13), vec3(0.55, 0.66, 0.92), up) * 0.85) + DAY * s * 1.5 + mix(vec3(0.16, 0.12, 0.1), vec3(0.5, 0.62, 0.86), sky) * (0.045 + 0.5 * rim) * gloss;
  float f = 0.35 + 0.75 * floods(vWorld.xy);
  vec3 night = a * (MOON * f * (0.4 + 1.5 * d) * 1.2 + mix(vec3(0.03, 0.035, 0.05), vec3(0.12, 0.17, 0.26), up)) + MOON * (s * 1.2 + (0.03 + 0.42 * rim) * sky * gloss) * f;
  o = vec4(tone(mix(day, night, uNight)), 1.0);
}`],
  ribbon: [`
in vec3 aPos; in float aSide; in vec4 aColour; uniform mat4 uView; out float vSide; out vec4 vColour;
void main() { vSide = aSide; vColour = aColour; gl_Position = uView * vec4(aPos, 1.0); }`, `
in float vSide; in vec4 vColour; uniform float uSoft; out vec4 o;
void main() {
  float e = abs(vSide), w = fwidth(vSide) * 1.2;
  float edge = uSoft > 1.5 ? 1.0 - smoothstep(0.1, 1.0, e) : uSoft > 0.5 ? pow(1.0 - e, 2.4) : smoothstep(1.0, 1.0 - max(w, 0.02), e);
  o = vec4(vColour.rgb * vColour.a * edge, uSoft > 0.5 && uSoft < 1.5 ? 0.0 : vColour.a * edge);
}`],
};

function program(gl, [vs, fs], attributes) {
  const p = gl.createProgram();
  for (const [type, body] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${body}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    gl.attachShader(p, s);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(p, i, name));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

function noiseTexture(gl) {
  const size = 256, data = new Uint8Array(size * size * 4);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Smooth noise at several scales. Each row works out its two lines of random values once.
  const layer = (cells) => ({ cells, g: Float32Array.from({ length: cells * cells }, random) });
  const channels = [[[256, 0.6], [128, 0.4]], [[128, 0.45], [64, 0.35], [16, 0.2]], [[8, 0.5], [16, 0.3], [64, 0.2]]].map((c) => c.map(([n, w]) => [layer(n), w]));
  channels.forEach((layers, k) => {
    const sum = new Float64Array(size * size);
    for (const [{ cells, g }, w] of layers) {
      const step = size / cells, soft = Float64Array.from({ length: step }, (_, q) => { const a = q / step; return a * a * (3 - 2 * a); });
      for (let y = 0; y < size; y++) {
        const j = Math.floor(y / step), t = soft[y % step], top = j * cells, low = ((j + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const i = Math.floor(x / step), n = (i + 1) % cells, r = soft[x % step];
          sum[y * size + x] += ((g[top + i] * (1 - r) + g[top + n] * r) * (1 - t) + (g[low + i] * (1 - r) + g[low + n] * r) * t) * w;
        }
      }
    }
    for (let q = 0; q < sum.length; q++) data[q * 4 + k] = sum[q] * 255;
  });
  for (let q = 3; q < data.length; q += 4) data[q] = 255;
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return t;
}

// A mesh may be stored gzipped, and some servers unzip it on the way, so check first.
async function unpack(data) {
  const [a, b] = new Uint8Array(data, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

const HANDWHEEL = Math.PI / 2 / CAR.maxSteer; // a quarter turn either way is full lock

// The steering wheel: carried by the body, turning about its own tilted column.
function onColumn(body, at, [ax, ay, az], angle, size) {
  const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
  const turn = [[c + ax * ax * k, ay * ax * k + az * s, az * ax * k - ay * s], [ax * ay * k - az * s, c + ay * ay * k, az * ay * k + ax * s], [ax * az * k + ay * s, ay * az * k - ax * s, c + az * az * k]];
  const m = new Float32Array(16);
  for (let r = 0; r < 4; r++) {
    for (let q = 0; q < 3; q++) m[q * 4 + r] = (body[r] * turn[q][0] + body[4 + r] * turn[q][1] + body[8 + r] * turn[q][2]) * size;
    m[12 + r] = body[r] * at[0] + body[4 + r] * at[1] + body[8 + r] * at[2] + body[12 + r];
  }
  return m;
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: true, stencil: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const solidNames = ["aPos", "aNormal", "aMaterial", "aCone", "aLook"];
  const ground = program(gl, SHADERS.ground, ["aPos"]), solid = program(gl, SHADERS.solid, solidNames), ribbon = program(gl, SHADERS.ribbon, ["aPos", "aSide", "aColour"]);
  const noise = noiseTexture(gl);
  let detail = null;

  const buffer = (data, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage); return b; };
  const vao = (setup) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); setup(); gl.bindVertexArray(null); return v; };
  const attribute = (i, size, stride, offset, divisor = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4); if (divisor) gl.vertexAttribDivisor(i, divisor); };

  const plane = vao(() => { buffer(new Float32Array([-160, -160, 160, -160, 160, 160, -160, -160, 160, 160, -160, 160])); attribute(0, 2, 2, 0); });
  const mesh = (data) => ({ count: data.length / 7, vao: vao(() => { buffer(data); attribute(0, 3, 7, 0); attribute(1, 3, 7, 3); attribute(2, 1, 7, 6); }) });
  const car = mesh(carMesh()), wheel = mesh(wheelMesh()), cone = mesh(coneMesh());
  const coneData = buffer(new Float32Array(6 * 128), gl.DYNAMIC_DRAW);
  gl.bindVertexArray(cone.vao); gl.bindBuffer(gl.ARRAY_BUFFER, coneData); attribute(3, 4, 6, 0, 1); attribute(4, 2, 6, 4, 1); gl.bindVertexArray(null);
  let ribbonData = new Float32Array(8 * 24000), ribbonCount = 0;
  const ribbonBuffer = buffer(ribbonData, gl.DYNAMIC_DRAW);
  const ribbonVao = vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer); attribute(0, 3, 8, 0); attribute(1, 1, 8, 3); attribute(2, 4, 8, 4); });
  let batches = [];

  // Queue a ribbon through points [x, y, r, g, b, a]. `glow` adds light instead of covering what is below.
  const addRibbon = (points, width, { closed = false, z = 0.02, glow = false, soft = false, layer = 0 } = {}) => {
    const n = points.length;
    if (n < 2) return;
    let batch = batches[batches.length - 1];
    if (!batch || batch.glow !== glow || batch.soft !== soft || batch.layer !== layer) batches.push((batch = { glow, soft, layer, start: ribbonCount, count: 0 }));
    const vertex = (p, nx, ny, s) => {
      const o = ribbonCount * 8;
      if (o + 8 > ribbonData.length) return;
      ribbonData[o] = p[0] + nx * s * width / 2; ribbonData[o + 1] = p[1] + ny * s * width / 2; ribbonData[o + 2] = p[6] ?? z; ribbonData[o + 3] = s;
      ribbonData[o + 4] = p[2]; ribbonData[o + 5] = p[3]; ribbonData[o + 6] = p[4]; ribbonData[o + 7] = p[5];
      ribbonCount++; batch.count++;
    };
    const normal = (i) => {
      const a = closed ? points[(i + n - 1) % n] : points[Math.max(0, i - 1)], b = closed ? points[(i + 1) % n] : points[Math.min(n - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      return [-dy / l, dx / l];
    };
    let last = normal(0);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const j = (i + 1) % n, p = points[i], q = points[j], m = normal(j);
      vertex(p, last[0], last[1], -1); vertex(p, last[0], last[1], 1); vertex(q, m[0], m[1], 1);
      vertex(p, last[0], last[1], -1); vertex(q, m[0], m[1], 1); vertex(q, m[0], m[1], -1);
      last = m;
    }
  };

  let grow = 1;
  const model = (c, lx = 0, ly = 0, lz = 0, steer = 0, roll = 0, spin = 0, size = 1) => {
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), a = c.yaw + steer, ca = Math.cos(a), sa = Math.sin(a), cs = Math.cos(spin), ss = Math.sin(spin), k = Math.sin(roll);
    const t = grow, g = grow * size;
    return new Float32Array([ca * cs * g, sa * cs * g, -ss * g, 0, -sa * g, ca * g, k * g, 0, ca * ss * g, sa * ss * g, cs * g, 0, c.x + (cy * lx - sy * ly) * t, c.y + (sy * lx + cy * ly) * t, lz * t, 1]);
  };

  // Loads the detailed car. Until it arrives, or if it never does, the simple one is drawn.
  async function loadCar({ mesh: url, paint }) {
    const [data, picture] = await Promise.all([
      fetch(url).then((q) => (q.ok ? q.arrayBuffer() : Promise.reject(new Error("car")))).then(unpack),
      fetch(paint).then((q) => (q.ok ? q.blob() : Promise.reject(new Error("paint")))).then((q) => createImageBitmap(q)),
    ]);
    if (gl.isContextLost()) return;
    const size = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), start = 4 + size, middle = start + head.vertices * 16;
    const p = program(gl, SHADERS.detailed, ["aPos", "aNormal", "aMaterial", "aUv"]), texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    const v = vao(() => {
      buffer(new Uint8Array(data, start, head.vertices * 16));
      for (const [i, n, type, normal, offset] of [[0, 3, gl.SHORT, true, 0], [1, 3, gl.BYTE, true, 8], [2, 1, gl.UNSIGNED_BYTE, false, 6], [3, 2, gl.UNSIGNED_SHORT, true, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, normal, 16, offset); }
      const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, middle), gl.STATIC_DRAW);
    });
    const palette = new Float32Array(192); head.materials.forEach((m, i) => palette.set(m, i * 4));
    detail = { ...head, program: p, texture, vao: v, palette, type: head.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, bytes: head.wide ? 4 : 2 };
  }
  const SIZE = 0.88, SHIFT = -0.48; // fits the supplied car to the outline the solver checks

  return {
    loadCar,
    addRibbon,
    resize(width, height) { if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; } },
    draw({ view, sun, night, car: c, cones, coneCount, sweep, ring, lit = [1, 1, 0] }) {
      grow = CAR.scale;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(night > 0.5 ? 0.045 : 0.13, night > 0.5 ? 0.065 : 0.14, night > 0.5 ? 0.095 : 0.18, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      const cosYaw = Math.cos(c.yaw), sinYaw = Math.sin(c.yaw);
      const common = ({ p, u }) => {
        gl.useProgram(p); gl.uniformMatrix4fv(u.uView, false, view.matrix);
        if (u.uSun) gl.uniform3fv(u.uSun, sun);
        if (u.uNight) gl.uniform1f(u.uNight, night);
        if (u.uEye) gl.uniform3fv(u.uEye, view.eye);
        if (u.uCar) gl.uniform4f(u.uCar, c.x, c.y, cosYaw, sinYaw);
        if (u.uBeam) gl.uniform1f(u.uBeam, 1);
      };
      common(ground);
      gl.bindTexture(gl.TEXTURE_2D, noise);
      gl.uniform4fv(ground.u.uSweep, sweep); gl.uniform4fv(ground.u.uRing, ring);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.bindVertexArray(plane); gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.bindBuffer(gl.ARRAY_BUFFER, ribbonBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ribbonData, 0, ribbonCount * 8);
      gl.bindBuffer(gl.ARRAY_BUFFER, coneData); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cones, 0, coneCount * 6);

      const ribbons = (layer) => {
        common(ribbon); gl.bindVertexArray(ribbonVao); gl.enable(gl.BLEND);
        for (const b of batches) if (b.layer === layer) { gl.blendFunc(gl.ONE, b.glow ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(ribbon.u.uSoft, b.glow ? 1 : b.soft ? 2 : 0); gl.drawArrays(gl.TRIANGLES, b.start, b.count); }
        gl.disable(gl.BLEND);
      };
      ribbons(-1);

      const lift = 0.014 * Math.max(-1, Math.min(1, c.accel / 10)), lean = -0.03 * Math.max(-1, Math.min(1, (c.v * c.yawRate) / 12));
      const body = model(c, 0, 0, 0.02, 0, lean, -lift);
      const wheels = [[1.1, 0.62, c.steer], [1.1, -0.62, c.steer], [-0.6, 0.62, 0], [-0.6, -0.62, 0]].map(([x, y, s]) => model(c, x, y, 0.262, s, 0, c.wheel));
      const parts = detail && detail.groups.map(([from, count], i) => {
        const [x, y, z] = detail.centre[i], s = SIZE * detail.half;
        if (i === 7) return [from, count, onColumn(model(c, SHIFT, 0, 0.01, 0, lean, -lift), [x * SIZE, y * SIZE, z * SIZE], detail.column, c.steer * HANDWHEEL, s)];
        return [from, count, i ? model(c, x * SIZE + SHIFT, y * SIZE, z * SIZE, i < 3 || i > 4 ? c.steer : 0, 0, i < 5 ? c.wheel : 0, s) : model(c, SHIFT, 0, 0.01, 0, lean, -lift, s)];
      });
      const drawParts = (u) => { gl.bindVertexArray(detail.vao); for (const [from, count, m] of parts) { gl.uniformMatrix4fv(u.uModel, false, m); gl.drawElements(gl.TRIANGLES, count, detail.type, from * detail.bytes); } };
      const objects = (shadow) => {
        gl.uniform1f(solid.u.uCones, 0);
        if (detail) { if (shadow) drawParts(solid.u); gl.uniform1f(solid.u.uCones, 1); gl.bindVertexArray(cone.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.count, coneCount); return; }
        gl.bindVertexArray(car.vao); gl.uniformMatrix4fv(solid.u.uModel, false, body); gl.drawArrays(gl.TRIANGLES, 0, car.count);
        gl.bindVertexArray(wheel.vao); for (const w of wheels) { gl.uniformMatrix4fv(solid.u.uModel, false, w); gl.drawArrays(gl.TRIANGLES, 0, wheel.count); }
        gl.uniform1f(solid.u.uCones, 1);
        gl.bindVertexArray(cone.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, cone.count, coneCount);
      };
      common(solid);
      gl.uniform1f(solid.u.uBrake, c.accel < -1 ? 1 : 0);
      // Shadows: each pixel is darkened once, however many shapes overlap there.
      gl.uniform1f(solid.u.uShadow, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      objects(true);
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);

      ribbons(0);
      common(solid); gl.uniform1f(solid.u.uShadow, 0);
      gl.enable(gl.DEPTH_TEST);
      objects(false);
      if (detail) {
        common(detail.program);
        gl.uniform4fv(detail.program.u["uPalette[0]"], detail.palette); gl.uniform1i(detail.program.u.uPainted, detail.painted);
        gl.uniform3iv(detail.program.u.uLamps, detail.lamps); gl.uniform4f(detail.program.u.uLit, lit[0], lit[1], c.accel < -1 ? 1 : 0, lit[2]);
        gl.bindTexture(gl.TEXTURE_2D, detail.texture);
        drawParts(detail.program.u);
      }
      gl.disable(gl.DEPTH_TEST);
      ribbons(1);
      gl.bindVertexArray(null);
      ribbonCount = 0; batches = [];
    },
    lost: () => gl.isContextLost(),
    destroy() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
