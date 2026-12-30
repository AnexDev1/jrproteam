// Small geometry toolkit used to model the bike in code.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

const cr = (a, b, c, d, t) => {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
};

/** Interpolates rows of numbers with a Catmull-Rom spline. */
export function sampleRows(rows, t) {
  const n = rows.length - 1;
  const f = Math.min(Math.max(t, 0), 1) * n;
  const i = Math.min(Math.floor(f), n - 1), u = f - i;
  const at = (k) => rows[Math.min(Math.max(k, 0), n)];
  return rows[0].map((_, c) => cr(at(i - 1)[c], at(i)[c], at(i + 1)[c], at(i + 2)[c], u));
}

/**
 * Sweeps a superellipse along a spline. rows: [x, y, z, halfWidth, halfDepth].
 * side: the direction halfWidth points in at the start (carried along the curve).
 * exp: 2 is an ellipse, higher is boxier. tail > 0 flattens the back edge like an aero tube.
 * arc / range / offset cut out a patch of the surface, which is how decals follow the tubes.
 */
export function loft(rows, o = {}) {
  const { seg = 24, rad = 20, exp = 2, tail = 0, side = [0, 0, 1], cap = true,
    arc = [0, Math.PI * 2], range = [0, 1], offset = 0 } = o;
  const full = Math.abs(arc[1] - arc[0] - Math.PI * 2) < 1e-6;
  // Frames are always built over the whole curve, so a patch lines up with its parent tube.
  const N = 64, frames = [];
  let B = V(...side), prevT = null;
  for (let i = 0; i <= N; i++) {
    const t = i / N, e = 1e-3;
    const a = sampleRows(rows, t - e), b = sampleRows(rows, t + e);
    const T = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (prevT) {
      const axis = V(0, 0, 0).crossVectors(prevT, T), s = axis.length();
      if (s > 1e-7) B.applyAxisAngle(axis.divideScalar(s), Math.asin(Math.min(1, s)));
    }
    B.addScaledVector(T, -B.dot(T)).normalize();
    frames.push({ T, B: B.clone(), N: V(0, 0, 0).crossVectors(B, T).normalize() });
    prevT = T;
  }
  const pos = [], uv = [], idx = [];
  const sgnpow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
  for (let i = 0; i <= seg; i++) {
    const t = range[0] + (range[1] - range[0]) * (i / seg);
    const [x, y, z, w, d] = sampleRows(rows, t);
    const fr = frames[Math.round(t * N)];
    for (let j = 0; j <= rad; j++) {
      const a = arc[0] + (arc[1] - arc[0]) * (j / rad);
      let cw = sgnpow(Math.cos(a), 2 / exp), cd = sgnpow(Math.sin(a), 2 / exp);
      if (tail && cd < 0) cd = Math.max(cd, -1 + tail);
      const W = cw * (w + offset), D = cd * (d + offset);
      pos.push(x + fr.B.x * W + fr.N.x * D, y + fr.B.y * W + fr.N.y * D, z + fr.B.z * W + fr.N.z * D);
      uv.push(i / seg, j / rad);
    }
  }
  const R = rad + 1;
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * R + j, b = a + 1, c = a + R, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  if (cap && full) for (const i of [0, seg]) {
    const s = sampleRows(rows, i ? range[1] : range[0]), c = pos.length / 3, base = c + 1;
    pos.push(s[0], s[1], s[2]); uv.push(0.5, 0.5);
    for (let j = 0; j <= rad; j++) {
      const k = (i * R + j) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(0.5, 0.5);
    }
    for (let j = 0; j < rad; j++) i ? idx.push(c, base + j + 1, base + j) : idx.push(c, base + j, base + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (full) { // weld the shading across the seam
    const n = g.attributes.normal;
    for (let i = 0; i <= seg; i++) {
      const a = i * R, b = a + rad;
      const m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z);
    }
  }
  return g;
}

/** Mirrors a geometry to the other side of the bike, keeping faces the right way out. */
export function mirrorZ(g) {
  const m = g.clone();
  for (const k of ['position', 'normal']) {
    const a = m.attributes[k];
    for (let i = 0; i < a.count; i++) a.setZ(i, -a.getZ(i));
  }
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return m;
}
export const both = (g) => [g, mirrorZ(g)];

/** Merges geometries after reducing them to the same attributes. */
export function merge(list) {
  const all = list.flat(Infinity), keep = ['position', 'normal', 'uv', ...(all.every((g) => g.attributes.color) ? ['color'] : [])];
  const clean = all.map((g) => {
    const c = g.index ? g : (() => { const k = g.clone(); k.setIndex([...Array(k.attributes.position.count).keys()]); return k; })();
    for (const k of Object.keys(c.attributes)) if (!keep.includes(k)) c.deleteAttribute(k);
    c.morphAttributes = {}; c.clearGroups();
    return c;
  });
  return mergeGeometries(clean, false);
}

/** Revolves [radius, z] points around the z axis (a wheel axle). */
export function lathe(pts, seg = 48) {
  const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  g.rotateX(Math.PI / 2);
  return g;
}

export function cyl(r, len, seg = 20, r2 = r) {
  const g = new THREE.CylinderGeometry(r2, r, len, seg);
  g.rotateX(Math.PI / 2);
  return g;
}

/** A thin strut between two points. */
export function strut(a, b, r, seg = 6, flat = 1) {
  const A = V(...a), D = V(...b).sub(A), L = D.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1);
  g.scale(1, 1, flat);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D.normalize()));
  g.translate(A.x + D.x * L / 2, A.y + D.y * L / 2, A.z + D.z * L / 2);
  return g;
}

export const PITCH = 0.0127; // a bicycle chain, half an inch from pin to pin
const TAU = Math.PI * 2;
export const pitchR = (teeth) => (teeth * PITCH) / TAU;

/** Extrudes a flat shape into a plate with chamfered edges, centred on z. */
export function plate(shape, thick, z = 0, bev = 0.0003, curve = 10, round = 1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: round, curveSegments: curve });
  g.translate(0, 0, z - thick / 2 + bev); return g;
}
const poly = (S, pts) => { const h = new S(); pts.forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x, y)); h.closePath(); return h; };

/** Cuts n windows out of a disc, leaving straight arms of the given width between them. */
export function windows(shape, n, r0, r1, arm, { twist = 0, turn = 0, seg = 6 } = {}) {
  for (let i = 0; i < n; i++) {
    const c = turn + (i / n) * TAU, half = Math.PI / n, pts = [], edge = (r) => half - Math.asin(Math.min(0.99, arm / 2 / r));
    const tw = (r) => twist * ((r - r0) / (r1 - r0)), rs = [r0, (r0 + r1) / 2, r1];
    const e0 = edge(r0), e1 = edge(r1); if (e0 <= 0 || e1 <= 0) continue;
    for (let k = 0; k <= seg; k++) { const q = c + tw(r1) - e1 + (2 * e1 * k) / seg; pts.push([Math.cos(q) * r1, Math.sin(q) * r1]); }
    { const r = rs[1], q = c + tw(r) + edge(r); pts.push([Math.cos(q) * r, Math.sin(q) * r]); }
    for (let k = seg; k >= 0; k--) { const q = c - e0 + (2 * e0 * k) / seg; pts.push([Math.cos(q) * r0, Math.sin(q) * r0]); }
    { const r = rs[1], q = c + tw(r) - edge(r); pts.push([Math.cos(q) * r, Math.sin(q) * r]); }
    shape.holes.push(poly(THREE.Path, pts));
  }
  return shape;
}

/** The outline of a real sprocket: round seats where the rollers sit, with a tooth between each pair. A seat is centred on angle 0. */
export function sprocketShape(teeth, hole, fine = true) {
  const R = pitchR(teeth), rr = 0.00395, pts = [], seat = fine ? [-68, -36, 0, 36, 68] : [-66, 0, 66];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, c = Math.cos(a), n = Math.sin(a);
    const at = (rad, tan) => pts.push([c * (R + rad) - n * tan, n * (R + rad) + c * tan]);
    at(0.0031, -0.00545);
    for (const d of seat) { const f = (d * Math.PI) / 180; at(-rr * Math.cos(f), rr * Math.sin(f)); }
    at(0.0031, 0.00545);
  }
  const s = poly(THREE.Shape, pts);
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, TAU, true); s.holes.push(h); }
  return s;
}

/** A tapered bar with round ends from a to b, lying as flat to the wheel plane as it can. */
export function slab(a, b, ra, rb, thick, { bev = 0.0008, holes = [], n = 8 } = {}) {
  const A = V(...a), D = V(...b).sub(A), L = D.length(), q = Math.acos(Math.min(1, Math.max(-1, (ra - rb) / L))), pts = [];
  for (let i = 0; i <= n; i++) { const f = -q + (2 * q * i) / n; pts.push([L + Math.cos(f) * rb, Math.sin(f) * rb]); }
  for (let i = 0; i <= n; i++) { const f = q + ((TAU - 2 * q) * i) / n; pts.push([Math.cos(f) * ra, Math.sin(f) * ra]); }
  const s = poly(THREE.Shape, pts);
  for (const [x0, x1, r] of holes) { // slots, given as fractions of the length
    const h = new THREE.Path(); h.absarc(L * x1, 0, r, -Math.PI / 2, Math.PI / 2, false); h.absarc(L * x0, 0, r, Math.PI / 2, Math.PI * 1.5, false); h.closePath(); s.holes.push(h);
  }
  const g = plate(s, thick, 0, bev, 6, bev > 0.0009 ? 3 : 1);
  return toCreasedNormals(g, 0.75).applyMatrix4(aim(A, D));
}
/** A matrix whose x axis runs along D from A, with z kept as near to the axle as possible. */
export function aim(A, D, stretch = 1) {
  const X = D.clone().normalize(), Z = V(0, 0, 1).addScaledVector(X, -X.z).normalize(), Y = V(0, 0, 0).crossVectors(Z, X);
  return new THREE.Matrix4().makeBasis(X.multiplyScalar(stretch), Y, Z).setPosition(A);
}

/** A bolt head with a hex recess, facing out along +z (or -z when dir is -1). */
export function bolt([x, y, z], r = 0.004, h = 0.003, dir = 1, seg = 16) {
  let g = merge([lathe([[r, 0], [r, h * 0.75], [r * 0.86, h], [r * 0.52, h]], seg), (() => { const k = lathe([[r * 0.52, h], [r * 0.5, h * 0.3], [0.00001, h * 0.3]], 6); return k; })()]);
  if (dir < 0) g = mirrorZ(g);
  g.translate(x, y, z); return g;
}

/** A round tube through a list of points: hoses, wires and cages. */
export function tube(pts, r, seg = 24, rad = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(c, seg, r, rad, false);
}

/**
 * The line a chain follows around sprockets. c: [x, y, z, teeth, turn], turn +1 runs counter-clockwise.
 * Distance 0 is where the chain first touches the first sprocket.
 */
export function chainPath(c) {
  const n = c.length, tan = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay, , an, as] = c[i], [bx, by, , bn, bs] = c[(i + 1) % n], ar = pitchR(an), br = pitchR(bn);
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const k = Math.min(0.999, Math.max(-0.999, (as * ar - bs * br) / L)), q = Math.sqrt(1 - k * k);
    let best;
    for (const s of [1, -1]) { const nx = k * ux - s * q * uy, ny = k * uy + s * q * ux; if (-ny * dx + nx * dy > 0) best = [nx, ny]; }
    tan.push({ p: [ax + as * ar * best[0], ay + as * ar * best[1]], q: [bx + bs * br * best[0], by + bs * br * best[1]] });
  }
  const segs = [], arcs = []; let d = 0;
  for (let i = 0; i < n; i++) {
    const [cx, cy, z, t, s] = c[i], r = pitchR(t), from = tan[(i + n - 1) % n].q, to = tan[i].p;
    const a0 = Math.atan2(from[1] - cy, from[0] - cx); let da = Math.atan2(to[1] - cy, to[0] - cx) - a0;
    while (da * s < 0) da += s * TAU; while (da * s >= TAU) da -= s * TAU;
    arcs.push({ d, a0, r, s, wrap: da });
    segs.push({ d, len: Math.abs(da) * r, cx, cy, r, a0, s, z }); d += Math.abs(da) * r;
    const q = tan[i].q, l = Math.hypot(q[0] - to[0], q[1] - to[1]), z1 = c[(i + 1) % n][2];
    segs.push({ d, len: l, p: to, q, z, z1 }); d += l;
  }
  const total = d;
  return { total, arcs, at(x, out) {
    x = ((x % total) + total) % total; let i = segs.length - 1; while (i && segs[i].d > x) i--;
    const g = segs[i], f = x - g.d;
    if (g.r) { const a = g.a0 + (g.s * f) / g.r; out[0] = g.cx + Math.cos(a) * g.r; out[1] = g.cy + Math.sin(a) * g.r; out[2] = g.z; } else { const k = f / g.len; out[0] = g.p[0] + (g.q[0] - g.p[0]) * k; out[1] = g.p[1] + (g.q[1] - g.p[1]) * k; out[2] = g.z + (g.z1 - g.z) * k; }
    return out;
  } };
}

/** Paints vertices from a function of position. */
export function paint(g, fn) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i), p.getZ(i)); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
