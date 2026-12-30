// Tailors the team jersey: shapes a torso, cuts an open garment around it, lets the cloth settle
// into real folds, and saves the result as public/jersey.bin. Run: node scripts/bake-jersey.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// height, half width, half depth, how far forward (metres; the hem is at 0)
const T = [[-0.08, 0.168, 0.112, 0.002], [0, 0.167, 0.11, 0.004], [0.1, 0.159, 0.106, 0.006], [0.2, 0.164, 0.111, 0.009], [0.3, 0.176, 0.118, 0.011], [0.38, 0.18, 0.118, 0.008], [0.42, 0.175, 0.113, 0.004], [0.46, 0.158, 0.103, -0.002], [0.5, 0.128, 0.09, -0.008], [0.53, 0.099, 0.079, -0.011], [0.555, 0.079, 0.071, -0.012], [0.575, 0.068, 0.067, -0.011], [0.6, 0.062, 0.064, -0.009], [0.7, 0.059, 0.063, 0]];
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const row = (y) => { y = clamp(y, T[0][0], T.at(-1)[0]); let i = 0; while (i < T.length - 2 && T[i + 1][0] < y) i++; const g = (k) => T[clamp(k, 0, T.length - 1)], t = (y - T[i][0]) / (T[i + 1][0] - T[i][0]); return [1, 2, 3].map((c) => cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], t)); };
const LUT = Array.from({ length: 900 }, (_, i) => row(-0.08 + i * 0.001)), rowAt = (y) => { const f = clamp((y + 0.08) * 1000, 0, 898.99), i = f | 0, u = f - i; return LUT[i].map((v, k) => v + (LUT[i + 1][k] - v) * u); };
const ANG = 36 * Math.PI / 180, A = [Math.sin(ANG), -Math.cos(ANG)], S0 = [0.165, 0.472, -0.006], SLEEVE = 0.25;
export const sleeveS = (x, y) => (Math.abs(x) - S0[0]) * A[0] + (y - S0[1]) * A[1];
const round = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function sdf(x, y, z) {
  const ax = Math.abs(x), [w, d, c] = rowAt(y), p = 2.25, q = Math.pow(Math.pow(ax / w, p) + Math.pow(Math.abs(z - c) / d, p), 1 / p), torso = (q - 1) * Math.min(w, d) * 0.95;
  const s = sleeveS(x, y), sc = Math.max(s, 0), r = 0.0645 - 0.0095 * sm(0.02, 0.25, s), arm = Math.hypot(ax - S0[0] - A[0] * sc, y - S0[1] - A[1] * sc, z - S0[2]) - r;
  const B = [0.02, 0.503], dx = S0[0] - B[0], dy = S0[1] - B[1], u = clamp(((ax - B[0]) * dx + (y - B[1]) * dy) / (dx * dx + dy * dy)), yoke = Math.hypot(ax - B[0] - dx * u, y - B[1] - dy * u, z - S0[2]) - 0.0635;
  return round(torso, round(arm, yoke, 0.02), 0.032);
}
const grad = (x, y, z) => { const e = 1e-3, g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)], l = Math.hypot(...g); return [g[0] / l, g[1] / l, g[2] / l, l / (2 * e)]; };

/* ---------- a skin around the shape (surface nets) ---------- */
const H = +(process.argv[2] || 0.0064), O = [-0.42, -0.04, -0.17], N = [Math.ceil(0.84 / H), Math.ceil(0.72 / H), Math.ceil(0.34 / H)], id = (i, j, k) => i + N[0] * (j + N[1] * k);
const F = new Float32Array(N[0] * N[1] * N[2]); for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[id(i, j, k)] = sdf(O[0] + i * H, O[1] + j * H, O[2] + k * H);
/** The same distance read from the grid, with its slope: far quicker while the cloth is moving. */
const field = (x, y, z) => {
  const u = clamp((x - O[0]) / H, 0, N[0] - 1.001), v = clamp((y - O[1]) / H, 0, N[1] - 1.001), w = clamp((z - O[2]) / H, 0, N[2] - 1.001), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, o = id(i, j, k), X1 = 1, Y1 = N[0], Z1 = N[0] * N[1];
  const p00 = F[o] + (F[o + X1] - F[o]) * a, p10 = F[o + Y1] + (F[o + Y1 + X1] - F[o + Y1]) * a, p01 = F[o + Z1] + (F[o + Z1 + X1] - F[o + Z1]) * a, p11 = F[o + Z1 + Y1] + (F[o + Z1 + Y1 + X1] - F[o + Z1 + Y1]) * a;
  const gx = ((F[o + X1] - F[o]) * (1 - b) + (F[o + Y1 + X1] - F[o + Y1]) * b) * (1 - c) + ((F[o + Z1 + X1] - F[o + Z1]) * (1 - b) + (F[o + Z1 + Y1 + X1] - F[o + Z1 + Y1]) * b) * c, gy = (p10 - p00) * (1 - c) + (p11 - p01) * c, q0 = p00 + (p10 - p00) * b, q1 = p01 + (p11 - p01) * b, gz = q1 - q0, l = Math.hypot(gx, gy, gz) || 1;
  return [q0 + gz * c, gx / l, gy / l, gz / l, l / H];
};
let P = [], F3 = []; const cell = new Int32Array(F.length).fill(-1);
for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
  let n = 0, c = [0, 0, 0]; const v = (a) => F[id(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b); if (p < 0 !== q < 0) { const t = p / (p - q); n++; for (let x = 0; x < 3; x++) c[x] += ((a >> x) & 1) + (b === 1 << x ? t : 0); } }
  if (n) { let q = c.map((e, x) => O[x] + ([i, j, k][x] + e / n) * H); for (let r = 0; r < 3; r++) { const g = grad(...q), f = sdf(...q) / g[3]; q = q.map((e, x) => e - g[x] * f); } cell[id(i, j, k)] = P.length; P.push(q); }
}
for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
  const a = F[id(i, j, k)] < 0; [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, x) => {
    if (a === F[id(i + d[0], j + d[1], k + d[2])] < 0) return; const u = [[0, 1, 0], [0, 0, 1], [1, 0, 0]][x], w = [[0, 0, 1], [1, 0, 0], [0, 1, 0]][x];
    const g = (p, q) => cell[id(i - u[0] * p - w[0] * q, j - u[1] * p - w[1] * q, k - u[2] * p - w[2] * q)], q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (!a) q.reverse();
    const D = (m, n) => Math.hypot(...P[m].map((e, y) => e - P[n][y])); D(q[0], q[2]) < D(q[1], q[3]) ? F3.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]) : F3.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
  });
}
/* ---------- cut the neck, hem and cuffs ---------- */
const neck = (p) => p[1] - (0.573 - 0.3 * (p[2] + 0.012)), cuff = (g) => (p) => { const x = p[0] * g, up = (x - S0[0]) * -A[1] + (p[1] - S0[1]) * A[0]; return x > 0.1 && up > -0.1 ? sleeveS(x, p[1]) - SLEEVE : -1; }, cuts = [(p) => neck(p), (p) => -p[1], cuff(1), cuff(-1)];
const which = new Map();
cuts.forEach((cut, c) => {
  P.forEach((p) => { const v = cut(p); if (Math.abs(v) < H * 0.3) { const e = 1e-4, g = [0, 1, 2].map((x) => { const q = [...p]; q[x] += e; return (cut(q) - v) / e; }), l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2; for (let x = 0; x < 3; x++) p[x] -= (g[x] * v) / l; } });
  const val = P.map((p) => { const v = cut(p); return Math.abs(v) < 1e-6 ? 0 : v; }), mid = new Map(), out = [];
  const at = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!mid.has(k)) { const t = val[a] / (val[a] - val[b]); mid.set(k, P.length); P.push(P[a].map((e, x) => e + (P[b][x] - e) * t)); val.push(0); } return mid.get(k); };
  for (const f of F3) { if (f.every((i) => val[i] <= 0)) { out.push(f); continue; } if (f.every((i) => val[i] >= 0)) continue; const poly = []; for (let i = 0; i < 3; i++) { const a = f[i], b = f[(i + 1) % 3]; if (val[a] <= 0) poly.push(a); if ((val[a] < 0 && val[b] > 0) || (val[a] > 0 && val[b] < 0)) poly.push(at(a, b)); } for (let i = 1; i < poly.length - 1; i++) out.push([poly[0], poly[i], poly[i + 1]]); }
  F3 = out; val.forEach((v, i) => { if (v === 0) which.set(i, c); });
});
{ const m = new Map(), Q = []; F3 = F3.map((f) => f.map((i) => { if (!m.has(i)) { m.set(i, Q.length); Q.push(P[i]); } return m.get(i); })).filter((f) => new Set(f).size === 3); P = Q; const w2 = new Map(); for (const [i, c] of which) if (m.has(i)) w2.set(m.get(i), c); which.clear(); for (const e of w2) which.set(...e); }
const n = P.length, X = new Float64Array(n * 3); P.forEach((p, i) => X.set(p, i * 3)); const X0 = X.slice();
const edges = new Map(); for (const f of F3) for (let i = 0; i < 3; i++) { const a = f[i], b = f[(i + 1) % 3], k = Math.min(a, b) * n + Math.max(a, b); (edges.get(k) || edges.set(k, []).get(k)).push([a, b, f[(i + 2) % 3]]); }
const nb = Array.from({ length: n }, () => []); for (const e of edges.values()) { const [a, b] = e[0]; nb[a].push(b); nb[b].push(a); }

/* ---------- let the cloth settle ---------- */
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const waves = Array.from({ length: 26 }, () => ({ k: [0, 1, 2].map((x) => (rnd() - 0.5) * [36, 170, 36][x]), f: rnd() * 6.28 })), noise = (x, y, z) => waves.reduce((s, w) => s + Math.sin(w.k[0] * x + w.k[1] * y + w.k[2] * z + w.f), 0) / 26;
const C = []; // a, b, rest length, stiffness
for (const e of edges.values()) {
  const [a, b, c1] = e[0], pa = P[a], pb = P[b], d = pb.map((v, x) => v - pa[x]), L = Math.hypot(...d), m = pa.map((v, x) => (v + pb[x]) / 2), s = sleeveS(m[0], m[1]), arm = sm(0.0, 0.05, s) * sm(0.15, 0.185, Math.abs(m[0]));
  const vy = (d[1] / L) ** 2, va = ((Math.sign(m[0]) * d[0] * A[0] + d[1] * A[1]) / L) ** 2;
  // Spare length: a little on the chest, plenty at the waist and under the arms, some along the sleeves.
  const pit = Math.exp(-(((Math.abs(m[0]) - 0.175) / 0.05) ** 2 + ((m[1] - 0.37) / 0.06) ** 2)), waist = sm(0.33, 0.14, m[1]) * sm(0.01, 0.06, m[1]), back = m[2] < 0 ? sm(0.24, 0.3, m[1]) * 0.018 : 0;
  const spare = (1 - arm) * vy * sm(0.015, 0.07, m[1]) * (0.02 + 0.05 * waist + 0.05 * pit + back) + arm * va * sm(0.24, 0.17, s) * (0.04 + 0.03 * sm(0.12, 0.03, s)) + (1 - vy) * 0.006 * pit;
  C.push([a, b, L * (1 + spare), 1]);
  if (e[1]) { const c = c1, g = e[1][2], D = Math.hypot(...P[c].map((v, x) => v - P[g][x])); C.push([c, g, D * (1 + spare * 0.6), 0.3]); }
}
const pin = new Uint8Array(n); for (const i of which.keys()) pin[i] = 1;
for (let i = 0; i < n; i++) if (!pin[i]) { const g = grad(...P[i]), k = noise(...P[i]) * 0.005 + 0.0014; for (let x = 0; x < 3; x++) X[i * 3 + x] += g[x] * k; }
const V = new Float64Array(n * 3), ord = C.map((_, i) => i); for (let i = ord.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [ord[i], ord[j]] = [ord[j], ord[i]]; }
const nc = C.length, ca = new Int32Array(nc), cb = new Int32Array(nc), cl = new Float64Array(nc), ck = new Float64Array(nc); ord.forEach((o, i) => { [ca[i], cb[i], cl[i], ck[i]] = C[o]; ca[i] *= 3; cb[i] *= 3; });
const dt = 1 / 90, steps = +(process.argv[3] || 150), old = new Float64Array(n * 3);
for (let st = 0; st < steps; st++) {
  old.set(X); for (let i = 0; i < n; i++) if (!pin[i]) { V[i * 3 + 1] -= 0.12 * dt; for (let x = 0; x < 3; x++) X[i * 3 + x] += V[i * 3 + x] * dt; }
  for (let it = 0; it < 14; it++) for (let c = 0; c < nc; c++) {
    const a = ca[c], b = cb[c], wa = pin[a / 3] ? 0 : 1, wb = pin[b / 3] ? 0 : 1; if (!(wa + wb)) continue;
    const dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, q = (ck[c] * (l - cl[c])) / l / (wa + wb), p = q * wa, r = q * wb;
    X[a] += dx * p; X[a + 1] += dy * p; X[a + 2] += dz * p; X[b] -= dx * r; X[b + 1] -= dy * r; X[b + 2] -= dz * r;
  }
  for (let i = 0; i < n; i++) if (!pin[i]) {
    const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], q = field(x, y, z), far = 0.0012 + 0.0095 * Math.min(sm(0.012, 0.075, y), sm(0.01, 0.06, SLEEVE - sleeveS(x, y)) + (Math.abs(x) < 0.2 ? 1 : 0), 1);
    if (q[0] < -0.0005 || q[0] > far) { const m = (q[0] < 0 ? q[0] + 0.0005 : q[0] - far) / q[4]; for (let c = 0; c < 3; c++) X[i * 3 + c] -= q[c + 1] * m; }
    if (X[i * 3 + 1] < 0.0015) X[i * 3 + 1] = 0.0015; const over = sleeveS(X[i * 3], X[i * 3 + 1]) - SLEEVE + 0.0015; // nothing hangs past the hem or the cuffs
    if (over > 0 && Math.abs(X[i * 3]) > 0.22) { X[i * 3] -= Math.sign(X[i * 3]) * A[0] * over; X[i * 3 + 1] -= A[1] * over; }
  }
  for (let i = 0; i < n * 3; i++) V[i] = ((X[i] - old[i]) / dt) * 0.965;
}
for (let r = 0; r < 1; r++) { const Y = X.slice(); for (let i = 0; i < n; i++) if (!pin[i]) for (let x = 0; x < 3; x++) { let s = 0; for (const b of nb[i]) s += Y[b * 3 + x]; X[i * 3 + x] = Y[i * 3 + x] * 0.55 + (s / nb[i].length) * 0.45; } }
/* pockets: a second layer across the lower back */
const pocketTop = (x) => 0.213 - 0.35 * x * x;
for (let i = 0; i < n; i++) { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2], [w] = rowAt(y); if (z > 0 || pin[i]) continue; const on = sm(pocketTop(x) + 0.003, pocketTop(x) - 0.004, y) * sm(0.86, 0.74, Math.abs(x) / w) * sm(0.0, 0.02, y), lip = Math.exp(-(((y - pocketTop(x) + 0.012) / 0.012) ** 2)) * 0.0022, g = grad(x, y, z); for (let c = 0; c < 3; c++) X[i * 3 + c] += g[c] * on * (0.0032 + lip); }

/* ---------- soft shade in the folds and under the arms ---------- */
const nrm = new Float64Array(n * 3); for (const [a, b, c] of F3) { const u = [0, 1, 2].map((x) => X[b * 3 + x] - X[a * 3 + x]), v = [0, 1, 2].map((x) => X[c * 3 + x] - X[a * 3 + x]), k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let x = 0; x < 3; x++) nrm[i * 3 + x] += k[x]; }
const g0 = grad(...P[0]); let flip = 0; for (let i = 0; i < n; i++) { const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1; for (let x = 0; x < 3; x++) nrm[i * 3 + x] /= l; const g = grad(X0[i * 3], X0[i * 3 + 1], X0[i * 3 + 2]); flip += Math.sign(g[0] * nrm[i * 3] + g[1] * nrm[i * 3 + 1] + g[2] * nrm[i * 3 + 2]); }
if (flip < 0) { F3 = F3.map(([a, b, c]) => [a, c, b]); for (let i = 0; i < n * 3; i++) nrm[i] *= -1; }
const h2 = 0.006, vox = new Set(), key = (x, y, z) => ((x / h2 + 100) | 0) + 256 * (((y / h2 + 20) | 0) + 256 * ((z / h2 + 60) | 0)); for (let i = 0; i < n; i++) vox.add(key(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]));
const dirs = Array.from({ length: 64 }, (_, i) => { const z = 1 - (2 * i + 1) / 64, a = i * 2.39996, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, z, Math.sin(a) * r]; });
let ao = new Float64Array(n); for (let i = 0; i < n; i++) { let open = 0, all = 0; for (const d of dirs) { const c = d[0] * nrm[i * 3] + d[1] * nrm[i * 3 + 1] + d[2] * nrm[i * 3 + 2]; if (c < 0.12) continue; all += c; let hit = false; for (let t = 0.022; t < 0.17; t += 0.0055) if (vox.has(key(X[i * 3] + d[0] * t, X[i * 3 + 1] + d[1] * t, X[i * 3 + 2] + d[2] * t))) { hit = true; break; } if (!hit) open += c; } let bow = 0; for (const b of nb[i]) for (let x = 0; x < 3; x++) bow += (X[b * 3 + x] - X[i * 3 + x]) * nrm[i * 3 + x]; ao[i] = (0.25 + (0.75 * open) / all) * clamp(1 - (bow / nb[i].length) * 260, 0.72, 1.06); }
for (let r = 0; r < 2; r++) ao = ao.map((v, i) => v * 0.5 + (0.5 * nb[i].reduce((s, b) => s + ao[b], 0)) / nb[i].length);

/* ---------- edges of the openings, in order ---------- */
const next = new Map(); { const seen = new Set(); for (const [a, b, c] of F3) for (const [u, v] of [[a, b], [b, c], [c, a]]) seen.add(u * n + v); for (const [a, b, c] of F3) for (const [u, v] of [[a, b], [b, c], [c, a]]) if (!seen.has(v * n + u)) next.set(u, v); }
const loops = []; while (next.size) { const s = next.keys().next().value, l = []; let c = s; while (next.has(c)) { l.push(c); const d = next.get(c); next.delete(c); c = d; } loops.push(l); }

/* ---------- save ---------- */
const order = new Map(), tri = F3.map((f) => [f, f.reduce((s, i) => s + X[i * 3 + 1], 0) / 3, Math.atan2(X[f[0] * 3], X[f[0] * 3 + 2])]).sort((a, b) => Math.floor(a[1] / 0.02) - Math.floor(b[1] / 0.02) || a[2] - b[2]).map((t) => t[0]); for (const f of tri) for (const i of f) if (!order.has(i)) order.set(i, order.size);
const lo = [-0.42, -0.02, -0.2], span = [0.84, 0.7, 0.4], put = [], u16 = (v) => v & 65535, m = order.size, plane = (arr) => { for (const sft of [8, 0]) for (const v of arr) put.push((v >> sft) & 255); }, ids = [...order.keys()];
const head = Buffer.alloc(16); head.writeUInt32LE(m, 0); head.writeUInt32LE(tri.length, 4); head.writeUInt32LE(loops.length, 8);
for (let x = 0; x < 3; x++) { let p = 0; plane(ids.map((i) => { const v = Math.round(((X[i * 3 + x] - lo[x]) / span[x]) * 65535), d = u16(v - p); p = v; return d; })); }
for (const i of ids) put.push(Math.round(clamp(ao[i]) * 255));
{ let p = 0; plane(tri.flat().map((i) => { const v = order.get(i), d = v - p; p = v; return u16((d << 1) ^ (d >> 31)); })); }
for (const l of loops) { put.push(l.length >> 8, l.length & 255); for (const i of l) { const v = order.get(i); put.push(v >> 8, v & 255); } }
const z = zlib.gzipSync(Buffer.concat([head, Buffer.from(put)]), { level: 9 }); fs.writeFileSync(new URL('../public/jersey.bin', import.meta.url), z);
console.log('points', m, 'triangles', tri.length, 'openings', loops.map((l) => l.length + '@' + X[l[0] * 3].toFixed(2) + ',' + X[l[0] * 3 + 1].toFixed(2)).join(' '), 'file', (z.length / 1024).toFixed(0) + ' KB', 'shade', Math.min(...ao).toFixed(2), Math.max(...ao).toFixed(2));
