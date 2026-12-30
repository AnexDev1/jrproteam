// The working half of the bike: crankset, chain, cassette and derailleurs.
// The chain is solved every frame from real tooth counts. It meshes with every sprocket,
// and the derailleur cage swings to keep all 114 links tight, exactly as on a real bike.
import * as THREE from 'three';
import { RING, INNER, COGS, LINKS } from './gears.js';
import { paint, PITCH, pitchR, plate, windows, sprocketShape, slab, aim, bolt, tube, chainPath, loft, merge, lathe, cyl, mirrorZ } from './geo.js';

const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
export { RING, COGS };
const RING_Z = 0.0435, PULLEY = 12, LOWER = 17, CAGE = 0.083, HANGER = [-0.4085, 0.3185, 0.0665];
const cogZ = (g) => 0.0255 + g * 0.00245;
const lerpCog = (g) => { const i = Math.min(Math.floor(g), COGS.length - 2), f = g - i; return COGS[i] + (COGS[i + 1] - COGS[i]) * f; };

/** Turned metal: fine rings around the axle, plus anything engraved on top. Flat faces map x and y straight on to it. */
export function machined(size, px, base, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, px, px); c.translate(px / 2, px / 2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 2; r < px * 0.72; r += 1) { c.strokeStyle = rnd() > 0.5 ? `rgba(255,255,255,${rnd() * 0.09})` : `rgba(0,8,12,${rnd() * 0.12})`; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  draw?.(c, px / size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / size, 1 / size); t.offset.set(0.5, 0.5); return t;
}
/** Letters set around a circle, reading from outside. */
export function around(c, text, r, mid, px, font, fill) {
  c.save(); c.fillStyle = fill; c.font = `800 ${px}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = [...text].map((k) => c.measureText(k).width * 1.06), all = w.reduce((a, b) => a + b, 0); let a = mid - all / r / 2;
  [...text].forEach((k, i) => { a += w[i] / r / 2; c.save(); c.rotate(a); c.translate(0, -r); c.fillText(k, 0, 0); c.restore(); a += w[i] / r / 2; });
  c.restore();
}

/** A generator: it pauses between parts so the page stays smooth while the bike is being made. */
export function* buildDrivetrain({ hi, S, mat, G, font }) {
  const M = (g, m) => new THREE.Mesh(Array.isArray(g) ? merge(g) : g, m);
  const steel = (o) => new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.34, ...o });
  const tex = hi ? 2048 : 1024;
  const ringTex = machined(0.24, tex, '#1b1f21', (c, k) => {
    for (let i = 0; i < 4; i++) around(c, i % 2 ? 'X 110-12' : 'SPECIALITES T.A.', 0.0855 * k, 0.35 + (i * TAU) / 4, 0.0072 * k, font, '#e6ebeb');
  });
  yield; const cogTex = machined(0.16, tex / 2, '#c3cacd'); yield; const tiTex = machined(0.16, tex / 2, '#8d979b'); yield;
  const m = {
    ring: steel({ map: ringTex, roughness: 0.36, metalness: 0.55 }),
    cog: steel({ map: cogTex, roughness: 0.27 }),
    ti: steel({ map: tiTex, roughness: 0.42 }),
    link: steel({ color: '#d3d9db', roughness: 0.22 }), inner: steel({ color: '#8e989c', roughness: 0.3 }),
    arm: steel({ color: '#3a4145', roughness: 0.27, metalness: 0.7 }), anod: steel({ color: '#1a2226', roughness: 0.36, metalness: 0.85 }), pulley: steel({ color: '#a3aa9c', roughness: 0.4, metalness: 0.55 }),
    fd: steel({ color: '#3a4143', roughness: 0.3 }), grey: steel({ color: '#59656a', roughness: 0.34, metalness: 0.9 }),
  };

  /* ---------- crankset ---------- */
  const crank = new THREE.Group(); crank.position.set(G.bb[0], G.bb[1], 0);
  const big = plate(sprocketShape(RING, 0.0745, hi), 0.0021, RING_Z, 0.00035, hi ? 40 : 24);
  const small = plate(sprocketShape(INNER, 0.0585, hi), 0.0021, 0.0362, 0.00035, hi ? 32 : 20);
  yield;
  const ANG = [-0.62, 0.62, Math.PI - 0.72, Math.PI + 0.72].map((a) => a - Math.PI / 2), P = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  const spider = [], bolts = [], pins = [];
  for (const a of ANG) {
    spider.push(slab(P(0.012, a, 0.0525), P(0.058, a, 0.0495), 0.0165, 0.0125, 0.0065, { bev: 0.0016 }), slab(P(0.055, a, 0.0488), P(0.0885, a, 0.0466), 0.0125, 0.0085, 0.0042, { bev: 0.0011 }));
    spider.push(slab(P(0.05, a, 0.0388), P(0.064, a, 0.0388), 0.0072, 0.006, 0.003, { bev: 0.0004 })); // tabs that carry the inner ring
    bolts.push(bolt(P(0.0565, a, 0.0522), 0.0052, 0.0022, 1, hi ? 20 : 12));
    if (hi) bolts.push(bolt(P(0.0885, a, 0.0486), 0.0024, 0.0009, 1, 12));
  }
  // Shift pins and ramps on the inside of the big ring lift the chain up from the small one.
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.18, g = cyl(0.0019, 0.0034, 10); g.translate(...P(0.0968, a, RING_Z - 0.0004)); pins.push(g); }
  const arm = loft([[0, 0.0178, 0.0586, 0.0035, 0.004], [0, 0.0166, 0.0586, 0.0075, 0.0095], [0, 0.0125, 0.0586, 0.0094, 0.0152], [0, 0.0, 0.0588, 0.0098, 0.0195], [0, -0.03, 0.0595, 0.0088, 0.0182], [0, -0.08, 0.0632, 0.0075, 0.0155], [0, -0.135, 0.0672, 0.0072, 0.0142], [0, -0.1725, 0.0702, 0.0074, 0.0146], [0, -0.1865, 0.0708, 0.005, 0.0075]], { seg: S(26), rad: S(22), exp: 3.2 });
  const armL = mirrorZ(arm); armL.rotateZ(Math.PI);
  const eye = (s) => { const g = cyl(0.0088, 0.0162, S(22)); g.translate(0, -0.1725 * s, 0.0702 * s); return g; };
  const cap = lathe([[0.0125, 0], [0.0125, 0.0018], [0.0112, 0.0026], [0.0082, 0.0026], [0.0078, 0.001], [0.00001, 0.001]], S(28)); cap.translate(0, 0, 0.0678);
  const splines = []; for (let i = 0; i < 12; i++) { const g = cyl(0.0009, 0.0018, 6); g.translate(...P(0.0078, (i / 12) * TAU, 0.0694)); splines.push(g); }
  const pinch = [-0.018, -0.03].map((y) => { const g = bolt([0, 0, 0], 0.0034, 0.0025, 1, 12); g.rotateY(-Math.PI / 2); g.translate(-0.0165, -y, -0.0592); return g; });
  const print = (text, w, h, px, fill) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round((512 * h) / w); const c = cv.getContext('2d'); c.font = `800 ${px}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(text, 256, cv.height * 0.54, 500);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); };
  const armText = print('DURA-ACE', 0.08, 0.0135, 72, '#cfd6d8'); armText.geometry.rotateZ(-Math.PI / 2); armText.geometry.rotateX(-0.074); armText.geometry.translate(0, -0.085, 0.0714);
  crank.add(armText, M([big, ...pins], m.ring), M(small, m.ring), M([...spider, arm, armL, cyl(0.0148, 0.112, S(28))], m.arm), M([...bolts, ...pinch, eye(1), eye(-1)], m.link), M([cap, mirrorZ(cap)], m.anod), M(splines, m.anod));

  yield;
  /* ---------- pedals ---------- */
  const pedalGeo = merge([
    loft([[0.041, 0.0015, 0.107, 0.0205, 0.0042], [0.022, 0, 0.1095, 0.0295, 0.0068], [-0.012, -0.001, 0.1105, 0.0325, 0.0078], [-0.034, 0, 0.1095, 0.0285, 0.0072], [-0.046, 0.002, 0.108, 0.018, 0.0045]], { seg: S(18), rad: S(22), exp: 3.4 }),
    slab([-0.036, 0.0085, 0.11], [-0.05, 0.0105, 0.11], 0.004, 0.003, 0.034, { bev: 0.0006 }), slab([0.034, 0.0045, 0.108], [0.045, 0.0085, 0.108], 0.0035, 0.0022, 0.03, { bev: 0.0006 })]);
  const axle = merge([cyl(0.0062, 0.02, 16), (() => { const g = cyl(0.0078, 0.0045, 6); g.translate(0, 0, 0.0045); return g; })()]); axle.translate(0, 0, 0.0815);
  const plateTop = new THREE.BoxGeometry(0.036, 0.0009, 0.046); plateTop.translate(-0.002, 0.0074, 0.1105);
  const spring = []; for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(0.0036, 0.0008, 5, 12); g.rotateY(Math.PI / 2 - 0.0); g.rotateY(Math.PI / 2); g.translate(-0.041, 0.0035, 0.1 + i * 0.0048); spring.push(g); }
  const metalP = merge([axle, plateTop, ...spring]);
  const pedal = (f) => { const g = new THREE.Group(); g.add(M(f(pedalGeo.clone()), mat.carbon), M(f(metalP.clone()), m.link)); return g; };
  const pedR = pedal((g) => g), pedL = pedal(mirrorZ);

  yield;
  /* ---------- cassette ---------- */
  const cassette = new THREE.Group(); cassette.position.set(G.rear[0], G.rear[1], 0);
  const cog = (t, i) => { const s = sprocketShape(t, i < 5 ? 0.0225 : 0.0135, hi), r = pitchR(t);
    if (i < 5) windows(s, i < 3 ? 6 : 5, 0.0262, r - 0.0105, 0.0062, { twist: 0.42, turn: i * 0.13, seg: hi ? 8 : 4 }); else if (t > 14 && hi) windows(s, 8, r - 0.0125, r - 0.0082, 0.0035, { seg: 3 });
    return plate(s, 0.0016, cogZ(i), 0.0003, 18); };
  // Each sprocket darkens towards the smaller one in front of it, so the stack reads as twelve separate cogs.
  const shaded = (t, i) => { const tip = pitchR(t), root = i === COGS.length - 1 ? tip * 0.75 : pitchR(COGS[i + 1]) * 0.93, top = i % 2 ? 0.8 : 1; return paint(cog(t, i), (c, x, y) => { const k = Math.min(Math.max((Math.hypot(x, y) - root) / (tip - root), 0), 1); c.setScalar(0.07 + (top - 0.07) * k); }); };
  const cogG = [], carrier = []; for (let i = 0; i < COGS.length; i++) { cogG.push(shaded(COGS[i], i)); if (i % 2) yield; }
  const shade = (mt) => { const c = mt.clone(); c.vertexColors = true; return c; };
  for (let i = 0; i < 5; i++) { const s = new THREE.Shape(); s.absarc(0, 0, 0.0256, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, 0.017, 0, TAU, true); s.holes.push(h); carrier.push(plate(s, 0.0021, cogZ(i) + 0.0012, 0.0002, 20)); }
  const body = cyl(0.0168, 0.03, 28); body.translate(0, 0, 0.037);
  const lock = lathe([[0.0158, 0], [0.0158, 0.0012], [0.0146, 0.0024], [0.0112, 0.0024], [0.0108, 0.0006], [0.0074, 0.0006]], S(32)); lock.translate(0, 0, cogZ(11) + 0.0008);
  const notch = []; for (let i = 0; i < 12; i++) { const g = cyl(0.00085, 0.0018, 5); g.translate(...P(0.0109, (i / 12) * TAU, cogZ(11) + 0.0026)); notch.push(g); }
  cassette.add(M(cogG.slice(0, 5), shade(m.ti)), M(cogG.slice(5), shade(m.cog)), M([...carrier, body, ...notch], m.anod), M(lock, m.cog));

  yield;
  /* ---------- chain ---------- */
  const hp = PITCH / 2;
  const link = (r, waist, th, z, bev) => {
    const s = new THREE.Shape(); s.absarc(-hp, 0, r, 0.62, TAU - 0.62, false); s.quadraticCurveTo(0, -waist, hp + Math.cos(Math.PI + 0.62) * r, -Math.sin(0.62) * r); s.absarc(hp, 0, r, Math.PI + 0.62, Math.PI * 3 - 0.62, false); s.quadraticCurveTo(0, waist, -hp + Math.cos(0.62) * r, Math.sin(0.62) * r);
    return [z, -z].map((k) => plate(s, th, k, bev, hi ? 5 : 3));
  };
  const at = (g, x) => { g.translate(x, 0, 0); return g; };
  const pin = (x) => at(lathe([[0.0017, -0.0031], [0.0017, 0.0029], [0.0012, 0.0032], [0.00001, 0.0032]], hi ? 8 : 5), x);
  const outer = merge([...link(0.00425, 0.0026, 0.0009, 0.00245, hi ? 0.00022 : 0), pin(-hp), pin(hp)]);
  const inner = merge([...link(0.00405, 0.0029, 0.0009, 0.00148, 0), at(cyl(0.00385, 0.0021, hi ? 10 : 7), -hp), at(cyl(0.00385, 0.0021, hi ? 10 : 7), hp)]);
  const cO = new THREE.InstancedMesh(outer, m.link, LINKS / 2), cI = new THREE.InstancedMesh(inner, m.inner, LINKS / 2);
  cO.frustumCulled = cI.frustumCulled = false; cI.userData.quiet = true;

  yield;
  /* ---------- rear derailleur ---------- */
  const mech = new THREE.Group(), pulleyShape = (n) => windows(sprocketShape(n, 0.0042, hi), n > PULLEY ? 5 : 6, 0.0085, pitchR(n) - 0.0068, 0.0034, { twist: 0.5, seg: 5 });
  const pulley = (n) => { const g = new THREE.Group(); g.add(M(plate(pulleyShape(n), 0.0022, 0, 0.0003), m.pulley), M([cyl(0.0066, 0.0046, 20)], m.link)); return g; };
  const pu1 = pulley(PULLEY), pu2 = pulley(LOWER);
  const cage = new THREE.Group(); // built with the upper pulley at the origin and the lower one along +x
  const O = [0, 0, 0.0062], E = [CAGE, 0, 0.0058];
  cage.add(M([slab(O, E, 0.0098, 0.0115, 0.0017, { bev: 0.0005 })], mat.gloss),
    M([slab([0, 0, -0.0056], [CAGE, 0, -0.0052], 0.0112, 0.0106, 0.0015, { bev: 0.0004, holes: [[0.3, 0.7, 0.005]] })], m.anod),
    M([bolt([0, 0, 0.007], 0.0046, 0.0022, 1, 18), bolt([CAGE, 0, 0.0066], 0.0046, 0.0022, 1, 18), bolt([0, 0, -0.0064], 0.0038, 0.0014, -1), bolt([CAGE, 0, -0.006], 0.0038, 0.0014, -1)], m.link));
  const cageText = print('ceramicspeed', 0.062, 0.0115, 74, '#eef2f2'); cageText.geometry.rotateZ(Math.PI); cageText.geometry.translate(CAGE * 0.5, 0, 0.0078); cage.add(cageText);
  const knuckle = new THREE.Group();
  knuckle.add(M([lathe([[0.0115, 0], [0.0142, 0.0014], [0.0142, 0.0068], [0.0128, 0.0088], [0.0088, 0.0095], [0.00001, 0.0095]], S(28))], mat.gloss)); knuckle.children.forEach((k) => { k.position.z = 0.0078; });
  // Two moving bones: the body that hangs from the frame, and the parallelogram below it.
  const L1 = 0.03, L2 = 0.0585;
  const bone1 = new THREE.Group(), bone2 = new THREE.Group();
  bone1.add(M([slab([0, 0, 0], [L1, 0, 0], 0.0145, 0.0135, 0.0135, { bev: 0.0028, n: 12 }), slab([0.002, 0.0, 0.0075], [L1 - 0.002, 0, 0.0075], 0.0085, 0.0075, 0.004, { bev: 0.0014, n: 10 })], mat.gloss),
    M([bolt([0, 0, 0.009], 0.0056, 0.0024, 1, 20), bolt([L1, 0, 0.0085], 0.0036, 0.0018, 1, 14)], m.link));
  bone2.add(M([slab([0, 0, 0.0062], [L2, 0, 0.0062], 0.0138, 0.0118, 0.0052, { bev: 0.0018, n: 14 })], m.grey), M([slab([0, 0, -0.0052], [L2, 0, -0.0052], 0.0086, 0.0082, 0.003, { bev: 0.0009 }), slab([0.006, 0, 0], [0.026, 0, 0], 0.0078, 0.0068, 0.009, { bev: 0.002 })], m.anod),
    M([bolt([L2, 0, 0.0083], 0.0048, 0.002, 1, 18), ...[0.0075, -0.0075].map((y) => { const g = cyl(0.0016, 0.013, 8); g.translate(0.005, y * 0.7, 0); return g; })], m.link));
  const hanger = M([slab([G.rear[0], G.rear[1] - 0.004, 0.0655], HANGER, 0.0105, 0.0085, 0.0062, { bev: 0.0012 })], m.anod);
  const wire = M(tube([[-0.345, 0.3205, 0.062], [-0.356, 0.3135, 0.066], [-0.374, 0.309, 0.07], [-0.394, 0.3105, 0.0715], [-0.405, 0.3165, 0.071]], 0.0013, 18, 7), mat.rubber);
  mech.add(pu1, pu2, cage, knuckle, bone1, bone2, hanger, wire);

  yield;
  /* ---------- front derailleur ---------- */
  const R = pitchR(RING), cagePlate = (rc, a0, a1, tail, w) => {
    const n = 22, mid = [], arcLen = (a1 - a0) * rc, tot = arcLen + tail; // centre line: along the ring, then straight on
    for (let i = 0; i <= n; i++) { const u = (i / n) * tot; if (u <= arcLen) { const a = a0 + u / rc; mid.push([Math.cos(a) * rc, Math.sin(a) * rc, -Math.sin(a), Math.cos(a)]); } else { const k = u - arcLen, tx = -Math.sin(a1), ty = Math.cos(a1); mid.push([Math.cos(a1) * rc + tx * k, Math.sin(a1) * rc + ty * k, tx, ty]); } }
    const half = (i) => { const t = i / n; return (w[0] + (w[1] - w[0]) * Math.sin(Math.min(t * 1.5, 1) * Math.PI / 2) + (t > 0.66 ? (w[2] - w[1]) * ((t - 0.66) / 0.34) : 0)); }, pts = [];
    mid.forEach(([x, y, tx, ty], i) => pts.push([x + ty * half(i), y - tx * half(i)]));
    const cap = (m, h, dir) => { const [x, y, tx, ty] = m; for (let k = 1; k < 7; k++) { const a = (k / 7) * Math.PI; pts.push([x + dir * (ty * Math.cos(a) * h + tx * Math.sin(a) * h), y + dir * (-tx * Math.cos(a) * h + ty * Math.sin(a) * h)]); } };
    cap(mid[n], half(n), 1); for (let i = n; i >= 0; i--) { const [x, y, tx, ty] = mid[i]; pts.push([x - ty * half(i), y + tx * half(i)]); } cap(mid[0], half(0), -1);
    const sh = new THREE.Shape(); pts.forEach(([x, y], i) => sh[i ? 'lineTo' : 'moveTo'](x, y)); sh.closePath(); return sh;
  };
  const fd = merge([plate(cagePlate(R + 0.0095, 1.2, 1.74, 0.03, [0.0042, 0.0062, 0.0046]), 0.0014, 0.0505, 0.0005, 6, 2), plate(cagePlate(R + 0.0085, 1.24, 1.74, 0.03, [0.006, 0.0105, 0.006]), 0.0014, 0.0368, 0.0005, 6, 2)]); fd.translate(G.bb[0], G.bb[1], 0);
  const bridge = [slab([-0.056, 0.3795, 0.0436], [-0.044, 0.3835, 0.0436], 0.002, 0.002, 0.0136, { bev: 0.0005 }), slab([0.012, 0.3952, 0.0436], [0.022, 0.3948, 0.0436], 0.0016, 0.0016, 0.0136, { bev: 0.0004 })];
  const motor = [slab([-0.031, 0.401, 0.0315], [0.0, 0.4055, 0.0345], 0.0118, 0.0105, 0.0175, { bev: 0.0032, n: 12 }), slab([-0.026, 0.4, 0.0195], [-0.036, 0.438, 0.0185], 0.0098, 0.0075, 0.007, { bev: 0.0014 })];
  const mechF = [M([fd, ...bridge], m.fd), M(motor, mat.gloss), M([bolt([-0.031, 0.401, 0.0402], 0.0036, 0.0018), bolt([0.0, 0.4055, 0.0432], 0.003, 0.0016), bolt([-0.035, 0.4335, 0.022], 0.0042, 0.0026)], m.link), M(slab([-0.014, 0.4035, 0.0405], [-0.012, 0.3935, 0.0435], 0.0052, 0.0045, 0.0062, { bev: 0.001 }), m.grey),
    M(tube([[-0.038, 0.408, 0.026], [-0.046, 0.414, 0.021], [-0.048, 0.424, 0.012]], 0.0013, 12, 7), mat.rubber)];

  yield;
  /* ---------- motion ---------- */
  const a3 = [0, 0, 0], b3 = [0, 0, 0], D = V(0, 0, 0);
  const spin = { cas: 0, p1: 0, p2: 0 }; let path, phi = -1.78, solved = null, last = null;
  const route = (t, z, f) => { const x = -0.396, y = G.rear[1] - pitchR(t) - 0.009 - pitchR(PULLEY);
    return chainPath([[...G.bb, RING_Z, RING, 1], [...G.rear, z, t, 1], [x, y, z, PULLEY, -1], [x + CAGE * Math.cos(f), y + CAGE * Math.sin(f), z, LOWER, 1]]); };
  /** Finds the cage angle that leaves no slack, then hangs the derailleur from the frame to match. */
  function solve(gear) {
    if (gear === solved) return; solved = gear;
    const t = lerpCog(gear), z = cogZ(gear); let lo = -2.9, hi2 = -0.2;
    for (let i = 0; i < 26; i++) { const f = (lo + hi2) / 2; if (route(t, z, f).total > LINKS * PITCH) lo = f; else hi2 = f; }
    phi = (lo + hi2) / 2; path = route(t, z, phi);
    const x = -0.396, y = G.rear[1] - pitchR(t) - 0.009 - pitchR(PULLEY);
    pu1.position.set(x, y, z); pu2.position.set(x + CAGE * Math.cos(phi), y + CAGE * Math.sin(phi), z);
    cage.position.set(x, y, z); cage.rotation.z = phi; knuckle.position.set(x, y, z);
    // Elbow of a two-bone arm, bent back away from the wheel.
    const H = V(...HANGER).setZ(HANGER[2] + 0.0045), K = V(x, y, z + 0.0155); D.subVectors(K, H);
    const d = Math.min(D.length(), L1 + L2 - 1e-4), u = D.clone().normalize(), k = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - k * k)), back = V(-1, 0, 0.25).addScaledVector(u, u.x - 0.25 * u.z).normalize();
    const J = H.clone().addScaledVector(u, k).addScaledVector(back, h);
    bone1.matrixAutoUpdate = bone2.matrixAutoUpdate = false;
    bone1.matrix.copy(aim(H, D.subVectors(J, H))); bone2.matrix.copy(aim(J, D.subVectors(K, J), D.length() / L2)); bone1.matrixWorldNeedsUpdate = bone2.matrixWorldNeedsUpdate = true;
  }
  /** Turns a sprocket so its seats sit under the rollers, choosing the match closest to where it was heading. */
  const mesh = (i, teeth, d0, was, step) => { const a = path.arcs[i], pitchA = TAU / teeth, th = a.a0 + (a.s * (d0 - a.d)) / a.r, exp = was + step; return th + Math.round((exp - th) / pitchA) * pitchA; };
  let was = null;
  function drive(angle, gear) {
    if (angle === last && gear === was) return; was = gear; solve(gear); const t = lerpCog(gear), da = last === null ? 0 : angle - last; last = angle;
    crank.rotation.z = angle;
    // Rollers sit in the seats of the big ring, so the ring alone sets where the chain is.
    const d0 = (angle - path.arcs[0].a0) * pitchR(RING);
    spin.cas = mesh(1, Math.round(t), d0, spin.cas, (da * RING) / t); spin.p1 = mesh(2, PULLEY, d0, spin.p1, (-da * RING) / PULLEY); spin.p2 = mesh(3, LOWER, d0, spin.p2, (da * RING) / LOWER);
    cassette.rotation.z = spin.cas; pu1.rotation.z = spin.p1; pu2.rotation.z = spin.p2;
    path.at(d0, a3);
    for (let i = 0; i < LINKS; i++) {
      path.at(d0 + (i + 1) * PITCH, b3); let x = b3[0] - a3[0], y = b3[1] - a3[1], z = b3[2] - a3[2]; const l = Math.hypot(x, y, z), h = Math.hypot(x, y) / l; x /= l; y /= l; z /= l;
      // Columns: along the link, up through the plates, out along the pins.
      const e = (i % 2 ? cI : cO).instanceMatrix.array, o = (i >> 1) * 16;
      e[o] = x; e[o + 1] = y; e[o + 2] = z; e[o + 4] = -y / h; e[o + 5] = x / h; e[o + 6] = 0; e[o + 8] = (-z * x) / h; e[o + 9] = (-z * y) / h; e[o + 10] = h; e[o + 12] = (a3[0] + b3[0]) / 2; e[o + 13] = (a3[1] + b3[1]) / 2; e[o + 14] = (a3[2] + b3[2]) / 2; e[o + 15] = 1;
      a3[0] = b3[0]; a3[1] = b3[1]; a3[2] = b3[2];
    }
    cO.instanceMatrix.needsUpdate = cI.instanceMatrix.needsUpdate = true;
    const c = Math.cos(angle), s = Math.sin(angle), l = 0.1725;
    pedR.position.set(G.bb[0] + s * l, G.bb[1] - c * l, 0); pedL.position.set(G.bb[0] - s * l, G.bb[1] + c * l, 0);
  }
  return { crank, cassette, chain: [cO, cI], mech, mechF, pedals: [pedR, pedL], drive, m, chosen: () => ({ phi, total: path.total / PITCH }) };
}
