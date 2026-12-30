// The team's Guerciotti, modelled in code and measured from photos of the real bike.
// Units are metres. The origin is on the ground under the bottom bracket,
// +x is forward, +y is up and +z is the drive side.
import * as THREE from 'three';
import { loft, both, merge, lathe, cyl, strut, paint, mirrorZ, slab, plate, windows, bolt, tube } from './geo.js';
import { WORDS, drawWord } from './marks.js';
import { buildDrivetrain, machined, COGS, RING } from './drivetrain.js';

export const G = {
  R: 0.339, bb: [0, 0.267], rear: [-0.4036, 0.339], front: [0.5864, 0.339],
  htTop: [0.39, 0.827], htBot: [0.4339, 0.6836], seat: [-0.225, 1.028],
};
const TAU = Math.PI * 2;
const BLACK = new THREE.Color('#050708'), GREEN = new THREE.Color('#1fb592');
const smooth = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

// Two tones, split as on the real bike: colour on the front of the frame, gloss black behind it.
// The edge runs from the foot of the down tube to just ahead of the seat tube.
const livery = (main = GREEN) => (c, x, y) => { const edge = 0.056 - 0.1 * smooth(0.42, 0.7, y); c.copy(BLACK).lerp(main, smooth(edge - 0.004, edge + 0.004, x)); };
const forkLivery = (main = GREEN) => (c) => { c.copy(main); };

/** Draws text or artwork to a texture that wraps on to a tube. */
export function decal(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const redraw = (fn) => { ctx.clearRect(0, 0, w, h); ctx.save(); fn(ctx, w, h); ctx.restore(); tex.needsUpdate = true; };
  redraw(draw);
  return { tex, redraw };
}

const LOGO = new Path2D();
/** Traced from the team logo, see src/data/logo.js. */
export function setLogo(paths) { for (const p of paths) LOGO.addPath(new Path2D(p)); }
export function drawLogo(ctx, x, y, h, fill, box = [344, 329]) {
  const s = h / box[1]; ctx.save(); ctx.translate(x - (box[0] * s) / 2, y - h / 2); ctx.scale(s, s);
  ctx.fillStyle = fill; ctx.fill(LOGO, 'evenodd'); ctx.restore();
}
const FONT = '"Anybody Variable", "Arial Black", sans-serif';
export function drawName(ctx, w, h, text, fill, size = 0.74) {
  ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let px = h * size;
  const set = () => { ctx.font = `900 ${px}px ${FONT}`; };
  set();
  const m = ctx.measureText(text).width; if (m > w * 0.94) { px *= (w * 0.94) / m; set(); }
  ctx.fillText(text, w / 2, h / 2 + px * 0.04);
}

/** Builds the whole bike at once. The site uses bikeSteps, which pauses between parts. */
export function buildBike(o) { const g = bikeSteps(o); for (;;) { const r = g.next(); if (r.done) return r.value; } }

export function* bikeSteps({ quality = 1 } = {}) {
  const hi = quality >= 1, S = (n) => Math.max(8, Math.round(n * (hi ? 1 : 0.65)));
  const Phys = hi ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const mat = {
    paint: new Phys({ vertexColors: true, roughness: 0.3, metalness: 0.05, ...(hi && { clearcoat: 1, clearcoatRoughness: 0.08 }) }),
    carbon: new THREE.MeshStandardMaterial({ color: '#11191d', roughness: 0.38, metalness: 0.25 }),
    gloss: new THREE.MeshStandardMaterial({ color: '#131b20', roughness: 0.2, metalness: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#15191b', roughness: 0.86 }),
    tape: new THREE.MeshStandardMaterial({ color: '#12181b', roughness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: '#8f9a9e', roughness: 0.3, metalness: 1 }),
    dark: new THREE.MeshStandardMaterial({ color: '#30393d', roughness: 0.32, metalness: 0.9 }),
    cap: new THREE.MeshStandardMaterial({ color: GREEN, roughness: 0.4, metalness: 0.1 }),
    bottle: new THREE.MeshStandardMaterial({ color: '#e9f6f6', roughness: 0.45 }),
    spoke: new THREE.MeshStandardMaterial({ color: '#1b2327', roughness: 0.4, metalness: 0.7 }),
  };
  // Surface grain: overlapping turns of bar tape, and the pimpled rubber of the hoods.
  const grain = (w, h, rx, ry, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); draw(c, w, h); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  const wrap = grain(64, 64, 17, 1, (c, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (((x + y) % w) + w) % w, v = k < 7 ? 30 + k * 14 : 128 + (k / w) * 70; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, y, 1, 1); } });
  const dots = grain(32, 32, 26, 22, (c) => { for (const [x, y] of [[8, 8], [24, 24]]) { const g = c.createRadialGradient(x, y, 0, x, y, 8); g.addColorStop(0, '#fff'); g.addColorStop(1, '#808080'); c.fillStyle = g; c.fillRect(x - 8, y - 8, 16, 16); } });
  mat.wrap = new THREE.MeshStandardMaterial({ color: '#171d20', roughness: 0.78, bumpMap: wrap, bumpScale: 2.2 });
  mat.hood = new THREE.MeshStandardMaterial({ color: '#13191c', roughness: 0.74, bumpMap: dots, bumpScale: 0.7 });
  mat.alloy = new THREE.MeshStandardMaterial({ color: '#cfd6d9', roughness: 0.24, metalness: 1 });
  const root = new THREE.Group(), parts = {};
  const part = (name, ...kids) => {
    const g = new THREE.Group(); g.name = name; kids.flat().forEach((k) => k && g.add(k)); root.add(g); parts[name] = g; return g;
  };
  const M = (g, m) => new THREE.Mesh(Array.isArray(g) ? merge(g) : g, m);

  /* ---------- frame ---------- */
  const DT = [[0.424, 0.722, 0, 0.021, 0.04], [0.33, 0.622, 0, 0.022, 0.0285], [0.2, 0.484, 0, 0.0235, 0.0275], [0.075, 0.352, 0, 0.027, 0.029], [-0.004, 0.272, 0, 0.032, 0.031]];
  const HT = [[0.388, 0.8325, 0, 0.0225, 0.028], [0.399, 0.796, 0, 0.0205, 0.032], [0.413, 0.752, 0, 0.0205, 0.033], [0.426, 0.71, 0, 0.0225, 0.031], [0.4345, 0.682, 0, 0.0245, 0.028]];
  const TT = [[0.405, 0.778, 0, 0.0195, 0.049], [0.362, 0.782, 0, 0.0188, 0.0305], [0.315, 0.7855, 0, 0.0182, 0.0195], [0.22, 0.7805, 0, 0.0175, 0.0145], [0.08, 0.7695, 0, 0.0165, 0.0125], [-0.05, 0.759, 0, 0.0155, 0.0118], [-0.146, 0.7505, 0, 0.0145, 0.0155]];
  const ST = [[0.002, 0.262, 0, 0.026, 0.03], [-0.026, 0.355, 0, 0.0185, 0.027], [-0.066, 0.49, 0, 0.0165, 0.0245], [-0.108, 0.63, 0, 0.0155, 0.0235], [-0.146, 0.758, 0, 0.0155, 0.0225]];
  const SS = [[-0.112, 0.642, 0.008, 0.0075, 0.012], [-0.17, 0.594, 0.026, 0.0062, 0.0105], [-0.28, 0.474, 0.047, 0.0055, 0.0085], [-0.372, 0.37, 0.06, 0.0055, 0.009], [-0.4, 0.343, 0.064, 0.0055, 0.014]];
  const CS = [[-0.006, 0.266, 0.03, 0.013, 0.022], [-0.075, 0.274, 0.034, 0.0085, 0.02], [-0.2, 0.299, 0.05, 0.0075, 0.014], [-0.34, 0.327, 0.0615, 0.006, 0.012], [-0.404, 0.339, 0.0645, 0.0055, 0.015]];
  const frameGeo = merge([
    loft(DT, { seg: S(36), rad: S(28), exp: 2.5, tail: 0.18 }), loft(HT, { seg: S(20), rad: S(28), exp: 2.2 }),
    loft(TT, { seg: S(72), rad: S(24), exp: 2.6 }), loft(ST, { seg: S(28), rad: S(24), exp: 2.4, tail: 0.15 }),
    both(loft(SS, { seg: S(24), rad: S(14), exp: 2.3 })), both(loft(CS, { seg: S(24), rad: S(16), exp: 2.6 })),
    (() => { const g = cyl(0.0265, 0.084, S(32)); g.translate(0, 0.267, 0); return g; })(),
    both((() => { const g = cyl(0.0142, 0.0126, S(24)); g.translate(-0.4036, 0.339, 0.0642); return g; })()),
  ]);
  yield; paint(frameGeo, livery());
  const lettering = (ink) => (c, w, h) => drawWord(c, WORDS.GUERCIOTTI, w * 0.03, h * 0.2, w * 0.94, h * 0.66, ink);
  const name = decal(2048, 256, lettering('#0d1214')), small = decal(512, 64, (c, w, h) => drawWord(c, WORDS.GUERCIOTTI, 8, h * 0.2, w - 16, h * 0.62, '#eef3f3'));
  const nameR = { range: [0.73, 0.09], arc: [Math.PI * 0.3, -Math.PI * 0.26], seg: 40, rad: 12, exp: 2.5 };
  const nameL = { range: [0.09, 0.73], arc: [Math.PI * 0.7, Math.PI * 1.26], seg: 40, rad: 12, exp: 2.5 };
  const decalMat = (d) => new THREE.MeshStandardMaterial({ map: d.tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, side: THREE.DoubleSide });
  const stick = (rows, o, m) => new THREE.Mesh(loft(rows, { cap: false, offset: 0.0006, ...o }), m);
  const nameMat = decalMat(name), smallMat = decalMat(small);
  part('frame', M(frameGeo, mat.paint), stick(DT, nameR, nameMat), stick(DT, nameL, nameMat),
    stick(CS, { range: [0.775, 0.6], arc: [Math.PI * 0.2, -Math.PI * 0.2], seg: 10, rad: 10, exp: 2.6 }, smallMat), stick(CS.map(([x, y, z, w, d]) => [x, y, -z, w, d]), { range: [0.6, 0.775], arc: [Math.PI * 0.8, Math.PI * 1.2], seg: 10, rad: 10, exp: 2.6 }, smallMat),
    M([(() => { const g = cyl(0.0225, 0.092, S(28)); g.translate(0, 0.267, 0); return g; })(),
      loft([[0.3868, 0.8372, 0, 0.0215, 0.027], [0.3885, 0.8318, 0, 0.022, 0.0275]], { seg: 2, rad: S(24) }),
      loft([[-0.2, 0.3135, 0.0502, 0.0062, 0.0022], [-0.3, 0.3335, 0.0588, 0.0055, 0.0022]], { seg: 6, rad: 10, exp: 4 })], mat.carbon),
    M([...both(bolt([-0.4036, 0.339, 0.0706], 0.0092, 0.0024, 1, S(22))),
      (() => { const g = bolt([0, 0, 0], 0.0034, 0.0018, 1, 12); g.rotateX(-Math.PI / 2); g.translate(-0.118, 0.7555, 0); return g; })()], mat.alloy));

  yield;
  /* ---------- fork ---------- */
  const FK = [[0.4355, 0.679, 0.012, 0.016, 0.029], [0.449, 0.648, 0.034, 0.0105, 0.027], [0.476, 0.57, 0.0475, 0.0075, 0.0225], [0.52, 0.452, 0.0525, 0.0065, 0.0175], [0.568, 0.365, 0.0555, 0.006, 0.013], [0.588, 0.337, 0.056, 0.006, 0.013]];
  const forkGeo = merge([both(loft(FK, { seg: S(32), rad: S(18), exp: 2.3 })),
    loft([[0.4345, 0.6825, 0, 0.024, 0.0275], [0.4392, 0.6685, 0, 0.0285, 0.0285], [0.4418, 0.6615, 0, 0.024, 0.021]], { seg: 6, rad: S(24) }),
    ...both((() => { const g = cyl(0.0138, 0.0125, S(24)); g.translate(G.front[0], G.front[1], 0.056); return g; })())]);
  paint(forkGeo, forkLivery());
  // The black band on one blade is the strap of the race timing chip.
  part('fork', M(forkGeo, mat.paint), M(loft(FK, { range: [0.4, 0.47], seg: 6, rad: S(22), exp: 2.3, offset: 0.0016 }), mat.rubber), M(both(bolt([G.front[0], G.front[1], 0.0618], 0.0088, 0.0022, 1, S(22))), mat.alloy));

  yield;
  /* ---------- cockpit ---------- */
  const BAR = [[0.494, 0.858, 0, 0.0158, 0.0158], [0.494, 0.858, 0.03, 0.0158, 0.0155], [0.494, 0.86, 0.06, 0.02, 0.0095], [0.497, 0.861, 0.125, 0.0205, 0.0092], [0.503, 0.86, 0.168, 0.017, 0.0125], [0.522, 0.857, 0.191, 0.0155, 0.0155], [0.552, 0.851, 0.2, 0.0155, 0.0155], [0.577, 0.829, 0.203, 0.0155, 0.0155], [0.583, 0.794, 0.206, 0.0155, 0.0155], [0.566, 0.758, 0.209, 0.0155, 0.0155], [0.532, 0.738, 0.211, 0.0155, 0.0155], [0.468, 0.73, 0.214, 0.0155, 0.0155]];
  const HOOD = [[0.536, 0.8525, 0.2, 0.0135, 0.0165], [0.556, 0.8585, 0.2012, 0.0155, 0.0188], [0.585, 0.862, 0.202, 0.0154, 0.0182], [0.61, 0.8665, 0.202, 0.0157, 0.0198], [0.6285, 0.88, 0.2012, 0.0154, 0.0205], [0.6385, 0.905, 0.2, 0.0138, 0.0172], [0.6455, 0.9245, 0.1992, 0.0112, 0.0138], [0.6485, 0.932, 0.199, 0.0045, 0.0062]];
  const LEVER = [[0.618, 0.876, 0.2, 0.0095, 0.0095], [0.634, 0.856, 0.2, 0.0108, 0.0068], [0.6425, 0.834, 0.201, 0.0106, 0.0038], [0.642, 0.806, 0.2032, 0.0102, 0.003], [0.6345, 0.779, 0.2068, 0.0092, 0.0028], [0.622, 0.756, 0.2102, 0.0078, 0.0026], [0.612, 0.7435, 0.2122, 0.0058, 0.0022], [0.6085, 0.7385, 0.213, 0.003, 0.0016]];
  // Two shift buttons on the outside of each lever: the top one is ribbed so a gloved thumb can tell them apart.
  const SHIFT = [[[0.6275, 0.847, 0.2104, 0.001, 0.002], [0.6292, 0.8425, 0.2112, 0.0024, 0.0056], [0.6338, 0.827, 0.2124, 0.0029, 0.0068], [0.6343, 0.8155, 0.2131, 0.0025, 0.0062], [0.6342, 0.8115, 0.2133, 0.001, 0.0024]],
    [[0.6341, 0.8075, 0.2135, 0.001, 0.0024], [0.6334, 0.8035, 0.2139, 0.0025, 0.006], [0.6294, 0.789, 0.2149, 0.0027, 0.0058], [0.624, 0.7765, 0.2158, 0.002, 0.0042], [0.6225, 0.7738, 0.216, 0.0008, 0.0016]]];
  // One-piece bar and stem: a deep column on the head tube that sweeps forward into the bar.
  const COLUMN = [[0.3885, 0.8315, 0, 0.0216, 0.0274], [0.3845, 0.848, 0, 0.0207, 0.0272], [0.3805, 0.868, 0, 0.019, 0.0272], [0.377, 0.8865, 0, 0.0172, 0.0252], [0.3758, 0.894, 0, 0.0135, 0.019]];
  const STEM = [[0.366, 0.877, 0, 0.0175, 0.0145], [0.395, 0.879, 0, 0.0188, 0.0165], [0.43, 0.8845, 0, 0.0182, 0.0145], [0.485, 0.8905, 0, 0.0195, 0.0125], [0.5235, 0.892, 0, 0.027, 0.0112]];
  const pod = new THREE.Shape(), pw = 0.041, ph = 0.0255, pr = 0.0075;
  pod.moveTo(-pw + pr, -ph); pod.lineTo(pw - pr, -ph); pod.quadraticCurveTo(pw, -ph, pw, -ph + pr); pod.lineTo(pw, ph - pr); pod.quadraticCurveTo(pw, ph, pw - pr, ph); pod.lineTo(-pw + pr, ph); pod.quadraticCurveTo(-pw, ph, -pw, ph - pr); pod.lineTo(-pw, -ph + pr); pod.quadraticCurveTo(-pw, -ph, -pw + pr, -ph);
  const flat = (g) => { g.rotateX(-Math.PI / 2); g.rotateZ(0.12); g.translate(0.568, 0.8795, 0); return g; };
  const computer = flat(plate(pod, 0.0125, 0, 0.0022, 6, 3)), keys = [-0.018, 0, 0.018].map((x) => { const g = new THREE.BoxGeometry(0.009, 0.002, 0.004); g.translate(x, -0.0262, 0); return flat(g); });
  const screen = new THREE.PlaneGeometry(0.066, 0.041); screen.translate(-0.002, 0, 0.0064); flat(screen);
  // The bike computer. The rider reads it from behind, so everything is drawn turned a quarter.
  const face = (c, w, h, big, small, rows = []) => {
    c.fillStyle = '#eef7f3'; c.fillRect(0, 0, w, h); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#0a1418'; c.textAlign = 'center';
    c.fillRect(-h / 2, -w / 2, h, 62); c.fillStyle = '#fcdd09'; c.font = `800 34px ${FONT}`; c.fillText(small, 0, -w / 2 + 43); c.fillStyle = '#0a1418';
    let px = 124; c.font = `900 ${px}px ${FONT}`; const m = c.measureText(big).width; if (m > h * 0.9) { px *= (h * 0.9) / m; c.font = `900 ${px}px ${FONT}`; } c.fillText(big, 0, -w / 2 + 178);
    ['#078930', '#fcdd09', '#da121a'].forEach((f, i) => { c.fillStyle = f; c.fillRect(-h / 2 + (h / 3) * i, -w / 2 + 208, h / 3 + 1, 14); }); c.fillStyle = '#0a1418';
    rows.forEach(([a, b], i) => { const y = -w / 2 + 300 + i * 96; c.font = `700 28px ${FONT}`; c.fillText(a, 0, y - 40); c.font = `900 52px ${FONT}`; c.fillText(b, 0, y + 10); });
  };
  const scr = decal(528, 328, (c, w, h) => {
    face(c, w, h, '26:00', 'HARLA');
  });
  const plug = lathe([[0.0176, -0.0055], [0.0181, 0.0012], [0.0155, 0.0042], [0.00001, 0.005]], S(22)); plug.rotateY(-Math.PI / 2); plug.rotateZ(-0.12); plug.scale(1, 1.05, 1.05); plug.translate(0.4668, 0.7298, 0.214);
  const ribs = [0, 1, 2, 3, 4].map((i) => strut([0.6282 + i * 0.0006, 0.8345 - i * 0.0036, 0.2149], [0.6378 + i * 0.0004, 0.8318 - i * 0.0036, 0.2149], 0.0006, 6));
  const mount = strut([0.62, 0.862, 0.2055], [0.6305, 0.838, 0.2102], 0.0036, 10), pivot = [bolt([0.6215, 0.8655, 0.2162], 0.0036, 0.0016, 1, 16), bolt([0.6215, 0.8655, 0.1838], 0.0036, 0.0016, -1, 16)];
  part('cockpit', M(both(loft(BAR, { range: [0, 0.4], seg: S(44), rad: S(18), side: [-1, 0, 0] })), mat.gloss),
    M(both(loft(BAR, { range: [0.365, 1], seg: S(80), rad: S(20), side: [-1, 0, 0], offset: 0.0014 })), mat.wrap), M(both(plug), mat.gloss),
    M(both(loft(HOOD, { seg: S(34), rad: S(26), exp: 2.35 })), mat.hood),
    M([both(loft(LEVER, { seg: S(36), rad: S(18), exp: 3.2 })), strut([0.503, 0.866, 0], [0.54, 0.871, 0], 0.006, 10)], mat.carbon),
    M([computer, both(mount)], mat.gloss), M([...SHIFT.map((r) => both(loft(r, { seg: S(12), rad: S(14), exp: 3 }))), ...ribs.map(both)].flat(), mat.dark), M(keys, mat.steel), M(pivot.map(both).flat(), mat.alloy),
    M([loft(COLUMN, { seg: S(16), rad: S(28), exp: 2.5 }), loft(STEM, { seg: S(20), rad: S(24), exp: 2.6 })], mat.gloss), M([(() => { const g = bolt([0, 0, 0], 0.0072, 0.002, 1, 20); g.rotateX(-Math.PI / 2); g.rotateZ(0.05); g.translate(0.3755, 0.8945, 0); return g; })()], mat.alloy),
    new THREE.Mesh(screen, new THREE.MeshBasicMaterial({ map: scr.tex })));
  // The bar sits high and long, as in the photos. The column and stem are already drawn in their final place.
  { const k = parts.cockpit.children, fixed = new Set(k.slice(-3, -1)); for (const m of k) if (!fixed.has(m)) m.geometry.translate(0.028, 0.034, 0); }

  yield;
  /* ---------- saddle and post ---------- */
  const POST = [[-0.13, 0.705, 0, 0.0118, 0.0195], [-0.164, 0.82, 0, 0.0115, 0.0195], [-0.2085, 0.97, 0, 0.0115, 0.019], [-0.215, 0.988, 0, 0.0125, 0.0165]];
  const SAD = [[-0.0485, 0.9655, 0, 0.002, 0.002], [-0.0515, 0.967, 0, 0.0085, 0.007], [-0.066, 0.972, 0, 0.018, 0.0115], [-0.115, 0.975, 0, 0.022, 0.0135], [-0.18, 0.973, 0, 0.0345, 0.013], [-0.24, 0.978, 0, 0.0625, 0.0125], [-0.288, 0.9895, 0, 0.066, 0.0095], [-0.314, 0.9965, 0, 0.042, 0.0045]];
  const RAIL = [[-0.075, 0.966, 0.012, 0.0035, 0.0035], [-0.115, 0.95, 0.02, 0.0035, 0.0035], [-0.165, 0.943, 0.022, 0.0035, 0.0035], [-0.232, 0.945, 0.024, 0.0035, 0.0035], [-0.28, 0.974, 0.032, 0.0035, 0.0035]];
  // A short race saddle with a pressure channel pressed into the top.
  const top = loft(SAD, { seg: S(44), rad: S(48), exp: 2.3 });
  { const p = top.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), mid = 0.974 + smooth(-0.2, -0.29, x) * 0.01;
    if (y > mid) p.setY(i, y - 0.0125 * smooth(0.0135, 0.006, Math.abs(z)) * smooth(-0.292, -0.262, x) * smooth(-0.082, -0.112, x)); } top.computeVertexNormals(); }
  const shell = loft(SAD.map(([x, y, z, w, d]) => [x, y - 0.0052, z, w * 0.965, d * 0.72]), { seg: S(32), rad: S(24), exp: 2.6 });
  const yoke = [slab([-0.214, 0.9385, 0], [-0.186, 0.9385, 0], 0.0088, 0.0088, 0.05, { bev: 0.0016, n: 10 }), slab([-0.216, 0.9495, 0], [-0.184, 0.9495, 0], 0.0038, 0.0038, 0.058, { bev: 0.001 })];
  const clampBolts = [-0.02, 0.02].map((z) => { const g = bolt([0, 0, 0], 0.0038, 0.003, 1, 12); g.rotateX(-Math.PI / 2); g.translate(-0.2, 0.9528, z); return g; });
  const up = (g) => { (Array.isArray(g) ? g : [g]).forEach((q) => q.translate(-0.015, 0.05, 0)); return g; };
  // The race number, clipped behind the seat post.
  const plateTex = decal(512, 256, (c, w, h) => { c.fillStyle = '#eef1f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#101416'; c.textAlign = 'center'; c.font = `800 150px ${FONT}`; c.fillText('2', w / 2, 158); c.fillStyle = '#9aa5a9'; c.fillRect(40, 194, 432, 4); c.fillRect(70, 212, 240, 7); c.fillRect(340, 212, 90, 7); c.fillStyle = '#1b2327'; for (const x of [26, w - 26]) { c.beginPath(); c.arc(x, 28, 7, 0, TAU); c.fill(); } });
  const number = [0, Math.PI].map((a) => { const g = new THREE.PlaneGeometry(0.142, 0.071); g.translate(0, 0, 0.0008); g.rotateY(a); g.rotateZ(0.24); g.translate(-0.2465, 0.793, 0); return g; });
  part('saddle', M([loft(POST, { seg: S(20), rad: S(20), exp: 2.3, tail: 0.2 }), up(shell), slab([-0.186, 0.808, 0], [-0.172, 0.812, 0], 0.0085, 0.0085, 0.007, { bev: 0.001 })], mat.gloss), M(up(both(loft(RAIL, { seg: S(28), rad: 10 }))), mat.carbon),
    M(up(top), mat.tape), M(up(yoke), mat.dark), M(up(clampBolts), mat.alloy), M(number, new THREE.MeshStandardMaterial({ map: plateTex.tex, roughness: 0.5 })));

  yield;
  /* ---------- wheels ---------- */
  const rimTex = decal(hi ? 4096 : 2048, 160, (c, w, h) => { for (let i = 0; i < 2; i++) drawWord(c, WORDS.DRIVE, w * (0.05 + i / 2), h * 0.18, w * 0.158, h * 0.55, '#e9edec'); });
  rimTex.tex.wrapS = THREE.RepeatWrapping; yield;
  const wheelGeo = (rear) => {
    const seg = hi ? 96 : 60, out = {};
    out.tyre = [new THREE.TorusGeometry(0.3252, 0.0139, hi ? 20 : 10, seg)];
    const half = [[0.3135, 0.0122], [0.309, 0.0142], [0.293, 0.0149], [0.279, 0.0146], [0.265, 0.0132], [0.251, 0.0093], [0.2442, 0.0042], [0.243, 0]];
    out.rim = [lathe([...half, ...half.slice(0, -1).reverse().map(([r, z]) => [r, -z])], seg)];
    const spk = [], nip = [], n = 24;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1, a = (i / n) * TAU, lead = (Math.floor(i / 2) % 2 ? 1 : -1) * 1.15, fl = rear && s > 0 ? 0.02 : 0.031;
      spk.push(strut([Math.cos(a + lead) * 0.022, Math.sin(a + lead) * 0.022, s * fl], [Math.cos(a) * 0.247, Math.sin(a) * 0.247, s * 0.002], 0.0015, 6, 0.5));
      nip.push(strut([Math.cos(a) * 0.2435, Math.sin(a) * 0.2435, s * 0.002], [Math.cos(a) * 0.2325, Math.sin(a) * 0.2325, s * 0.0035], 0.0021, 6));
    }
    out.spokes = spk; const va = TAU / 48 + 0.02, v = (r) => [Math.cos(va) * r, Math.sin(va) * r, 0];
    out.nip = [...nip, strut(v(0.244), v(0.217), 0.0028, 10), strut(v(0.2395), v(0.236), 0.0058, 6), strut(v(0.219), v(0.205), 0.0021, 8)];
    const drive = rear ? 0.0195 : 0.036, nd = rear ? -0.0335 : -0.0305;
    out.hub = [lathe([[0.0075, -0.0485], [0.0125, -0.048], [0.0135, nd - 0.0052], [0.0235, nd - 0.0032], [0.0252, nd - 0.0016], [0.0252, nd + 0.0016], [0.0235, nd + 0.0028], [0.0158, nd + 0.008], [0.0118, nd + 0.018], [0.0112, 0], [0.0118, drive - 0.018], [0.0158, drive - 0.008], [0.0235, drive - 0.0028], [0.0252, drive - 0.0012], [0.0252, drive + 0.0014], [0.0235, drive + 0.0028], [0.0142, drive + 0.0046], [0.0125, Math.max(0.048, drive + 0.006)], [0.0075, 0.0505]], S(40))];
    out.caps = [lathe([[0.0098, -0.0535], [0.0098, -0.0475]], S(22)), lathe([[0.0098, 0.0475], [0.0098, 0.0535]], S(22)), lathe([[0.01215, -0.004], [0.01235, -0.002], [0.01235, 0.002], [0.01215, 0.004]], S(28))];
    return out;
  };
  // A vented rotor: a drilled steel track on a black alloy carrier.
  const rotor = () => {
    const s = new THREE.Shape(), n = hi ? 96 : 60; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, r = 0.0797 + Math.cos(a * 12) * 0.0006; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const inner = new THREE.Path(); for (let i = n; i >= 0; i--) { const a = (i / n) * TAU, r = 0.0648 + Math.cos(a * 6) * 0.0009; inner[i < n ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.holes.push(inner);
    for (let i = 0; i < 12; i++) for (let k = 0; k < (hi ? 3 : 2); k++) { const r = 0.0686 + k * (hi ? 0.0038 : 0.0055), a = (i / 12) * TAU + k * 0.085, h = new THREE.Path(); h.absarc(Math.cos(a) * r, Math.sin(a) * r, 0.00165, 0, TAU, true); s.holes.push(h); }
    const track = plate(s, 0.0018, -0.044, 0.0002, hi ? 5 : 4), c = new THREE.Shape(); c.absarc(0, 0, 0.0668, 0, TAU, false); const eye = new THREE.Path(); eye.absarc(0, 0, 0.0165, 0, TAU, true); c.holes.push(eye);
    windows(c, 6, 0.0265, 0.0625, 0.0088, { twist: 0.55, seg: 8 });
    const lock = lathe([[0.0118, 0.0006], [0.0118, -0.0012], [0.0182, -0.0012], [0.0196, 0], [0.0196, 0.0022]].reverse(), S(30)); lock.scale(1, 1, 1); lock.translate(0, 0, -0.0476);
    const g = new THREE.Group(); g.add(M(track, rotMat), M([plate(c, 0.0021, -0.0426, 0.0004, 20), lock], mat.dark), M(Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU + 0.55; return bolt([Math.cos(a) * 0.0655, Math.sin(a) * 0.0655, -0.0446], 0.0021, 0.0008, -1, 10); }), mat.alloy)); return g;
  };
  const rimBand = () => {
    const g = lathe([[0.307, 0.0148], [0.293, 0.0154], [0.279, 0.0151], [0.265, 0.0137], [0.251, 0.0098]], hi ? 96 : 60);
    const back = mirrorZ(g), u = back.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); // so the names read correctly from both sides
    return [g, back];
  };
  const rimMat = decalMat(rimTex), rotMat = new THREE.MeshStandardMaterial({ map: machined(0.17, hi ? 1024 : 512, '#bcc5c8'), metalness: 1, roughness: 0.28 });
  yield;
  // Tyre: black tread, tan cotton walls and the maker's name printed on them.
  const tyreTex = decal(hi ? 2048 : 1024, 256, (c, w, h) => {
    c.fillStyle = '#dfa95c'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,76,24,.35)'; c.fillRect(0, 100, w, 56); c.fillStyle = '#1b1e1f'; for (const y of [0, h - 45]) c.fillRect(0, y, w, 45);
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 1.2; for (let x = -30; x < w; x += 7) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 14, 12); c.moveTo(x, h - 40); c.lineTo(x + 14, h - 12); c.stroke(); }
    c.font = `800 ${w / 108}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    for (const [y, fl] of [[70, 1], [186, -1]]) for (const [x, t, k] of [[0.2, 'vittoria', '#1c1712'], [0.262, 'CORSA PRO', '#1c1712'], [0.318, '28-622', '#a8481f'], [0.72, 'vittoria', '#1c1712']]) { c.save(); c.fillStyle = k; c.translate(w * x, y); c.scale(1, -fl * 1.25); c.fillText(t, 0, 0); c.restore(); }
  }); tyreTex.tex.wrapS = THREE.RepeatWrapping; tyreTex.tex.repeat.set(2, 1);
  mat.tyre = new THREE.MeshStandardMaterial({ map: tyreTex.tex, roughness: 0.82 });
  const wheel = (rear) => {
    const w = wheelGeo(rear), g = new THREE.Group();
    g.add(M(w.tyre, mat.tyre), M(w.rim, mat.gloss), M(w.spokes, mat.spoke), M(w.hub, mat.gloss), M([...w.nip, ...w.caps], mat.alloy));
    const [a, b] = rimBand(); g.add(new THREE.Mesh(a, rimMat), new THREE.Mesh(b, rimMat));
    return g;
  };
  yield;
  const place = (o, [x, y]) => { o.position.set(x, y, 0); return o; };
  const fw = place(wheel(false), G.front); yield; const rw = place(wheel(true), G.rear); yield;
  part('wheelF', fw); part('wheelR', rw);
  const rotF = place(rotor(), G.front); yield; const rotR = place(rotor(), G.rear);
  part('rotorF', rotF); part('rotorR', rotR);

  yield;
  /* ---------- drivetrain ---------- */
  const dt = yield* buildDrivetrain({ hi, S, mat, G, font: FONT });
  part('cassette', dt.cassette); part('crank', dt.crank); part('pedals', dt.pedals); part('chain', dt.chain); part('derailleur', dt.mech, dt.mechF);

  yield;
  /* ---------- brakes, bottles ---------- */
  // Flat-mount calipers: two bolted halves straddling the rotor, finned pads and a hose into the frame.
  const caliper = (x, y, r, hose) => {
    const Z = -0.044, half = (z, t) => { const s = new THREE.Shape(); s.moveTo(-0.034, -0.0135); s.lineTo(0.034, -0.0135); s.quadraticCurveTo(0.037, -0.0135, 0.037, -0.0095); s.lineTo(0.0335, 0.0005); s.quadraticCurveTo(0.0215, 0.0035, 0.0205, 0.0115); s.quadraticCurveTo(0.02, 0.0145, 0.016, 0.0145); s.lineTo(-0.016, 0.0145); s.quadraticCurveTo(-0.02, 0.0145, -0.0205, 0.0115); s.quadraticCurveTo(-0.0215, 0.0035, -0.0335, 0.0005); s.lineTo(-0.037, -0.0095); s.quadraticCurveTo(-0.037, -0.0135, -0.034, -0.0135); return plate(s, t, z, 0.0016, 8, 3); };
    const bodyG = [half(Z + 0.0082, 0.0125), half(Z - 0.0082, 0.0125)], fins = [], metal = [];
    for (let i = 0; i < 6; i++) { const g = new THREE.BoxGeometry(0.0012, 0.0085, 0.0125); g.translate(-0.0085 + i * 0.0034, 0.0165, Z); fins.push(g); }
    { const g = new THREE.BoxGeometry(0.023, 0.0016, 0.013); g.translate(0, 0.0148, Z); fins.push(g); }
    for (const k of [-1, 1]) { metal.push(bolt([k * 0.0145, 0.0072, Z - 0.0144], 0.0036, 0.0014, -1, 14), bolt([k * 0.0145, 0.0072, Z + 0.0144], 0.0036, 0.0014, 1, 14)); const g = bolt([0, 0, 0], 0.0042, 0.003, 1, 14); g.rotateX(-Math.PI / 2); g.translate(k * 0.0285, 0.0012, Z); metal.push(g); }
    const cup = [1, -1].map((d) => { const g = lathe([[0.0092, 0], [0.0092, 0.0009], [0.008, 0.0014], [0.00001, 0.0014]], S(24)); if (d < 0) g.scale(1, 1, 1); const q = d < 0 ? mirrorZ(g) : g; q.translate(0, -0.0015, Z + d * 0.0144); return q; });
    const pose = (g) => { g.rotateZ(r); g.translate(x, y, 0); return g; };
    return [M(bodyG.map(pose), mat.gloss), M([...fins, ...metal].map(pose), mat.alloy), M(cup.map(pose), mat.dark), M(tube(hose, 0.0024, 26, 8), mat.rubber)];
  };
  part('brakes', caliper(0.5285, 0.3785, 2.08, [[0.512, 0.411, -0.046], [0.503, 0.43, -0.0475], [0.504, 0.449, -0.05], [0.513, 0.462, -0.0525]]),
    caliper(-0.334, 0.3525, -0.19, [[-0.3, 0.3475, -0.046], [-0.279, 0.344, -0.049], [-0.258, 0.331, -0.052], [-0.245, 0.314, -0.052]]));

  mat.cage = mat.gloss.clone(); mat.cage.side = THREE.DoubleSide;
  // Each bottle stands in a cage that is bolted to its tube. from: where the tube starts, d: up the tube,
  // off: how far the bottle's middle is from the tube's, s: how far up its base sits.
  const BR = 0.0358;
  const bottleAt = ([ax, ay], dx, dy, turn, off, s, len) => {
    const d = new THREE.Vector3(dx, dy, 0).normalize(), n = new THREE.Vector3(-d.y * turn, d.x * turn, 0), p = new THREE.Vector3(ax, ay, 0).addScaledVector(d, s).addScaledVector(n, off);
    const q = (u, r) => [p.x + d.x * u, p.y + d.y * u, 0, r, r];
    const body = [q(0, 0.0332), q(0.006, BR), q(len * 0.45, BR), q(len * 0.55, 0.0328), q(len * 0.66, BR), q(len * 0.92, 0.035), q(len, 0.0295)];
    const cap = [q(len - 0.001, 0.0308), q(len + 0.012, 0.0296), q(len + 0.0165, 0.0135), q(len + 0.033, 0.0105), q(len + 0.0355, 0.007)];
    // On the bottle's skin: u along it, a around it, with a = 0 facing the tube.
    const on = (u, a, r = BR + 0.0029) => { const v = p.clone().addScaledVector(d, u).addScaledVector(n, -Math.cos(a) * r); return [v.x, v.y, Math.sin(a) * r]; };
    const arm = (k) => tube([on(0.112, 0.16 * k), on(0.106, 0.62 * k), on(0.092, 1.2 * k), on(0.08, 1.8 * k, BR + 0.0015), on(0.075, 2.35 * k, BR + 0.0008), on(0.066, 2.7 * k, BR + 0.0015), on(0.052, 2.72 * k), on(0.04, 2.35 * k), on(0.03, 1.8 * k), on(0.019, 1.15 * k), on(0.009, 0.6 * k), on(0.004, 0.16 * k)], 0.0029, S(70), S(10));
    const shelf = tube([on(0.014, 0.2), on(0.001, 0.24, BR + 0.002), on(-0.0045, 0.4, 0.026), on(-0.005, 1.6, 0.012), on(-0.005, Math.PI, 0.016), on(-0.005, -1.6, 0.012), on(-0.0045, -0.4, 0.026), on(0.001, -0.24, BR + 0.002), on(0.014, -0.2)], 0.0026, S(40), 8);
    const lay = (g, u, r) => { g.applyMatrix4(new THREE.Matrix4().makeBasis(d, n, new THREE.Vector3(0, 0, 1).multiplyScalar(turn))); const v = p.clone().addScaledVector(d, u).addScaledVector(n, -r); g.translate(v.x, v.y, 0); return g; };
    const spine = lay(new THREE.BoxGeometry(0.116, 0.0034, 0.0155), 0.058, BR + 0.0024);
    const boss = [0.026, 0.09].map((u) => { const g = new THREE.CylinderGeometry(0.0058, 0.0066, 0.008, 16); return lay(g, u, BR + 0.0066); });
    return { d, body, cap, cage: [arm(1), arm(-1), shelf, spine], boss };
  };
  const b1 = bottleAt([-0.004, 0.272], 0.428, 0.45, 1, 0.0715, 0.2, 0.155), b2 = bottleAt([0.002, 0.262], -0.148, 0.496, -1, 0.0675, 0.155, 0.145);
  const bLogo = decalMat(decal(256, 256, (c, w, h) => { c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); drawLogo(c, 0, 0, h * 0.94, '#0a1418'); }));
  const slide = [b1, b2].map((b) => { const g = new THREE.Group(); g.userData.d = b.d; g.add(M(loft(b.body, { seg: S(30), rad: S(32) }), mat.bottle), M(loft(b.cap, { seg: 14, rad: S(24) }), mat.cap),
    ...[0, Math.PI].map((a) => stick(b.body, { range: [0.63, 0.93], arc: [a - 0.66, a + 0.66], seg: 6, rad: 12 }, bLogo))); return g; });
  part('bottles', ...slide);
  parts.frame.add(M([...b1.cage, ...b2.cage], mat.cage), M([...b1.boss, ...b2.boss], mat.alloy)); // the cages stay on the frame when the bottles come out

  yield;
  /* ---------- exploding and riding ---------- */
  const DRIVE = [-0.02, -0.17, 0.42]; // chain, rings, cassette and derailleurs come off together, or the chain would leave its teeth
  const away = {
    frame: [0, 0, 0], fork: [0.13, -0.02, 0], cockpit: [0.17, 0.2, 0], saddle: [-0.05, 0.175, 0], wheelF: [0.56, -0.02, 0], rotorF: [0.56, -0.02, -0.17],
    wheelR: [-0.46, -0.02, 0], rotorR: [-0.46, -0.02, -0.17], cassette: DRIVE, chain: DRIVE, crank: DRIVE, pedals: DRIVE, derailleur: DRIVE, brakes: [0.02, -0.1, -0.24], bottles: [0, 0, 0],
  };
  const order = { wheelF: 0, wheelR: 0, rotorF: 0.05, rotorR: 0.05, bottles: 0.02, cassette: 0.12, crank: 0.12, pedals: 0.12, chain: 0.12, cockpit: 0.16, saddle: 0.18, fork: 0.24, derailleur: 0.12, brakes: 0.14 };
  let open = -1, gear = 6, spray = null, ink = '#0d1214';
  const api = {
    root, parts, mat, away,
    /** 0 is a built bike, 1 is every part hanging in space. */
    explode(v) {
      if (Math.abs(v - open) < 1e-4) return; open = v;
      for (const k in away) { const d = order[k] || 0, t = smooth(d, d + 0.74, v); parts[k].position.set(away[k][0] * t, away[k][1] * t, away[k][2] * t); }
      const t = smooth(order.bottles, order.bottles + 0.6, v); for (const g of slide) g.position.copy(g.userData.d).multiplyScalar(0.135 * t);
    },
    /** Turns the wheels and the cranks separately, so the bike can coast. Angles are in radians, forwards is negative. */
    drive(wheel, crank) { fw.rotation.z = rotF.rotation.z = rw.rotation.z = rotR.rotation.z = wheel; dt.drive(crank, gear); },
    /** Rolls along by a distance in metres, pedalling in the current gear. */
    ride(m) { const w = -m / G.R; api.drive(w, (w * COGS[6]) / RING); },
    /** 0 is the easiest gear, 11 the hardest. Values in between are the chain on its way across. */
    setGear(g) { gear = Math.min(Math.max(g, 0), COGS.length - 1); }, gear: () => gear,
    triangles() { let t = 0; root.traverse((o) => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(t); },
    /** Changes what the bike computer on the handlebar shows. */
    setComputer(big, small, rows) { scr.redraw((c, w, h) => face(c, w, h, big, small, rows)); },
    /** Resprays the coloured half of the frame. The new paint runs from the back wheel to the front, and no colour means Guerciotti green. */
    setPaint(hex) {
      const main = hex ? new THREE.Color(hex) : GREEN, dark = 0.2126 * main.r + 0.7152 * main.g + 0.0722 * main.b < 0.17;
      spray = { at: 0, ink: dark ? '#ffffff' : '#0d1214', coats: [[frameGeo, livery(main)], [forkGeo, forkLivery(main)]].map(([g, fn]) => {
        const a = g.attributes.color, to = new Float32Array(a.array.length), p = g.attributes.position, c = new THREE.Color();
        for (let i = 0; i < p.count; i++) { fn(c, p.getX(i), p.getY(i)); c.toArray(to, i * 3); }
        return { a, p, to, from: a.array.slice() };
      }) };
    },
    /** Moves a respray along. True while there is still paint to put on. */
    dry(dt) {
      if (!spray) return false; spray.at = Math.min(1, spray.at + dt / 0.95); const edge = -0.5 + spray.at * 1.25;
      for (const { a, p, to, from } of spray.coats) { const o = a.array; for (let i = 0; i < p.count; i++) { const k = Math.min(Math.max((edge - p.getX(i)) / 0.1, 0), 1), j = i * 3; o[j] = from[j] + (to[j] - from[j]) * k; o[j + 1] = from[j + 1] + (to[j + 1] - from[j + 1]) * k; o[j + 2] = from[j + 2] + (to[j + 2] - from[j + 2]) * k; } a.needsUpdate = true; }
      if (spray.ink !== ink && spray.at > 0.5) { ink = spray.ink; name.redraw(lettering(ink)); }
      if (spray.at === 1) spray = null; return true;
    },
  };
  // Shadows go where the eye looks for them: big shapes cast, painted and glossy surfaces receive.
  const catches = new Set([mat.paint, mat.bottle, nameMat]);
  root.traverse((o) => { if (o.isMesh) { o.receiveShadow = catches.has(o.material); o.castShadow = !o.material.polygonOffset && !o.userData.quiet && (o.geometry.index?.count ?? 0) > 1500; } });
  parts.cassette.traverse((o) => { o.castShadow = false; }); // hidden behind the chain, and costly to redraw
  api.explode(0); api.ride(0.25);
  return api;
}
