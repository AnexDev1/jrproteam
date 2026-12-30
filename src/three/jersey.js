// The team jersey. The cloth was draped by scripts/bake-jersey.mjs; here it gets its print, weave, seams, zip and light.
import { ROOT } from '../data/root.js';
import * as THREE from 'three';
import { edge, fill, box } from '../data/logo.js';
import { merge } from './geo.js';

const TAU = Math.PI * 2, SANS = '"Instrument Sans Variable", "Instrument Sans", sans-serif', WIDE = '"Anybody Variable", sans-serif', AM = '"Noto Sans Ethiopic Variable", "Noto Sans Ethiopic", "Nyala", sans-serif';
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ANG = 36 * Math.PI / 180, SX = 0.165, SY = 0.472, CUFF = 0.25, INK = '#0d1318';

/** Reads the draped cloth: positions, baked shade, triangles and the edges of the four openings. */
export async function loadCloth(breath) {
  const res = await fetch(`${ROOT}/jersey.bin`); if (!res.ok) throw new Error('jersey ' + res.status);
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(buf), b = new Uint8Array(buf);
  const n = h.getUint32(0, true), nt = h.getUint32(4, true), nl = h.getUint32(8, true); let o = 16;
  const lo = [-0.42, -0.02, -0.2], span = [0.84, 0.7, 0.4], pos = new Float32Array(n * 3), shade = new Float32Array(n), idx = new Uint16Array(nt * 3);
  for (let x = 0; x < 3; x++) { let p = 0; for (let i = 0; i < n; i++) { p = (p + (b[o + i] << 8) + b[o + n + i]) & 65535; pos[i * 3 + x] = lo[x] + (p / 65535) * span[x]; } o += n * 2; }
  for (let i = 0; i < n; i++) shade[i] = b[o + i] / 255; o += n;
  await breath(); { let p = 0; const m = nt * 3; for (let i = 0; i < m; i++) { const z = (b[o + i] << 8) + b[o + m + i]; p += (z >> 1) ^ -(z & 1); idx[i] = p; } o += m * 2; }
  const loops = []; for (let l = 0; l < nl; l++) { const c = (b[o] << 8) + b[o + 1]; o += 2; const a = []; for (let i = 0; i < c; i++, o += 2) { const k = ((b[o] << 8) + b[o + 1]) * 3; a.push(new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2])); } loops.push(a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('shade', new THREE.BufferAttribute(shade, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); await breath(); g.computeVertexNormals(); g.computeBoundingSphere(); await breath();
  return { g, loops };
}

/* ---------- the print, redrawn from the team's own kit photos ---------- */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function text(x, t, px, py, size, { font = SANS, weight = 700, italic = 0, color = INK, align = 'center', stretch = 1, max = 0 } = {}) {
  x.save(); x.translate(px, py); if (italic) x.transform(1, 0, -italic, 1, 0, 0); x.scale(stretch, 1); x.font = `${weight} ${size}px ${font}`; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillStyle = color; max ? x.fillText(t, 0, 0, max) : x.fillText(t, 0, 0); x.restore();
}
function ccn(x, cx, cy, h, color = INK) { // the maker's mark: three slanted, rounded letters
  const w = h * 1.02, t = h * 0.27, g = h * 0.24; x.save(); x.translate(cx - (w * 3 + g * 2) / 2 + h * 0.12, cy - h / 2); x.transform(1, 0, -0.26, 1, h * 0.13, 0); x.strokeStyle = color; x.lineWidth = t; x.lineJoin = 'round';
  for (let i = 0; i < 2; i++) { const o = i * (w + g); x.beginPath(); x.moveTo(o + w, t / 2); x.lineTo(o + h * 0.36, t / 2); x.quadraticCurveTo(o + t / 2, t / 2, o + t / 2, h * 0.42); x.lineTo(o + t / 2, h * 0.62); x.quadraticCurveTo(o + t / 2, h - t / 2, o + h * 0.36, h - t / 2); x.lineTo(o + w, h - t / 2); x.stroke(); }
  const o = 2 * (w + g); x.beginPath(); x.moveTo(o + t / 2, h); x.lineTo(o + t / 2, t / 2); x.lineTo(o + w * 0.62, t / 2); x.quadraticCurveTo(o + w - t / 2, t / 2, o + w - t / 2, h * 0.45); x.lineTo(o + w - t / 2, h); x.stroke(); x.restore();
}
function winspace(x, cx, cy, h) {
  x.save(); x.font = `800 ${h * 1.32}px ${WIDE}`; x.fontStretch = 'expanded'; const w = x.measureText('WINSPACE').width * 1.02, sw = h * 1.25, all = w + sw * 1.3, l = cx - all / 2;
  x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.fillText('WINSPACE', l + sw * 1.3, cy + h * 0.47);
  x.translate(l + sw * 0.5, cy); x.scale(h / 10, h / 10); x.lineWidth = 1; x.strokeStyle = INK; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(0, -8.4); x.quadraticCurveTo(3, -6.6, 6.4, -6.6); x.lineTo(6.2, 0.4); x.quadraticCurveTo(5, 5.8, 0, 8.8); x.quadraticCurveTo(-5, 5.8, -6.2, 0.4); x.lineTo(-6.4, -6.6); x.quadraticCurveTo(-3, -6.6, 0, -8.4); x.closePath(); x.stroke();
  x.lineWidth = 1.7; for (const k of [-3.2, 0, 3.2]) { x.beginPath(); x.moveTo(k, -4.4); x.lineTo(k * 0.55, 4.6 - Math.abs(k) * 0.5); x.stroke(); } x.restore();
}
function sabit(x, cx, cy, w) { // the engineering firm's gate: an arch, a roof and its name
  const u = w / 100; x.save(); x.translate(cx, cy); x.scale(u, u); x.strokeStyle = INK; x.lineWidth = 1.5; x.lineJoin = 'miter';
  x.beginPath(); x.moveTo(-49, 27); x.lineTo(-49, 3); x.bezierCurveTo(-45, -24, -22, -36, 0, -36); x.bezierCurveTo(22, -36, 45, -24, 49, 3); x.lineTo(49, 27); x.closePath(); x.stroke();
  x.lineWidth = 2.6; x.beginPath(); x.moveTo(-23, -14); x.lineTo(0, -30); x.lineTo(23, -14); x.stroke(); x.lineWidth = 2; x.beginPath(); x.moveTo(-12, -14); x.lineTo(0, -22); x.lineTo(12, -14); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.moveTo(7, -11.5); x.lineTo(-6, -11.5); x.lineTo(-6, -5.5); x.lineTo(6, -5.5); x.lineTo(6, 0.5); x.lineTo(-7, 0.5); x.stroke();
  text(x, 'ሳቢት ኢንጂነሪንግ', 0, 11.6, 10.4, { font: AM, weight: 700, max: 88 }); x.lineWidth = 1.2; x.beginPath(); x.moveTo(-49, 14.4); x.lineTo(49, 14.4); x.stroke();
  text(x, 'SABIT ENGINEERING', 0, 23.6, 9.6, { weight: 700, max: 94 }); x.restore(); text(x, 'DIRE DAWA', cx, cy + 35.5 * u, 7.6 * u, { weight: 700 });
}
function jr(x, cx, cy, h) { const s = h / box[1], P = new Path2D(edge), F = new Path2D(fill); x.save(); x.translate(cx - (box[0] * s) / 2, cy - h / 2); x.scale(s, s); x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 7; x.stroke(P); x.fillStyle = '#f4f8fa'; x.fill(P, 'nonzero'); x.fillStyle = INK; x.fill(F, 'evenodd'); x.restore(); }

/* Front and back are printed flat, 440 mm across and 660 mm tall. Sleeves and sides are strips. */
const FW = 0.44, FH = 0.66;
function sheet(size, draw) { const c = canvas(size, size * 1.5), x = c.getContext('2d'); x.scale(size / FW, size / FW); x.translate(FW / 2, FH); x.scale(0.001, 0.001); draw(x); return c; } // millimetres, x to the right, y negative upwards
const front = (x) => {
  text(x, 'New Level', -93, -499, 17.5); text(x, 'Hotel', -93, -488.5, 9, { weight: 500 }); text(x, 'Hasset', -93, -468, 18); text(x, 'Meditech', -93, -451, 18); text(x, 'Kuromoto', -93, -428, 18);
  ccn(x, 80, -507, 15); sabit(x, 78, -459, 92); jr(x, 6, -304, 204); winspace(x, 0, -126, 21);
};
const back = (x) => {
  text(x, 'Kuromoto', 0, -492, 30, { italic: 0.12, weight: 700 }); text(x, 'New Level', 0, -442, 30); text(x, 'Hotel', 0, -424, 14, { weight: 500 }); text(x, 'Hasset', 0, -381, 31); text(x, 'Meditech', 0, -353, 31);
  ccn(x, 0, -318, 21); sabit(x, 0, -263, 82); jr(x, 0, -145, 74); winspace(x, 0, -76, 18);
};
/* Strips, 256 mm long and 128 mm wide: left sleeve, right sleeve, both sides. */
function strips(size) {
  const c = canvas(size, size), x = c.getContext('2d'), k = size / 256; x.scale(k, k); // 256 x 256 mm in two rows
  text(x, 'New Level', 88, 62, 34, { max: 160 }); text(x, 'Hotel', 128, 84, 17, { weight: 500 });
  text(x, 'Hasset', 176, 128 + 44, 32); text(x, 'Meditech', 166, 128 + 76, 32, { max: 146 }); // the right sleeve reads from the cuff up
  x.save(); x.translate(56, 128 + 62); x.rotate(Math.PI / 2); x.fillStyle = '#fcd21c'; x.beginPath(); x.arc(0, 0, 23, 0, TAU); x.fill(); x.strokeStyle = INK; x.lineWidth = 7; x.lineCap = 'butt'; x.beginPath(); x.moveTo(-13, -8); x.quadraticCurveTo(0, -1, 13, 5); x.moveTo(11, -8); x.quadraticCurveTo(-3, 1, -4, 15); x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(-1, -13, 3.8, 0, TAU); x.fill(); text(x, 'Vekta', 0, 34, 10); x.restore();
  return c;
}
function sides(size) { const c = canvas(size, size / 4), x = c.getContext('2d'), k = size / 360; x.scale(k, k); text(x, 'Fenan Pay', 180, 60, 56, { max: 250 }); return c; }

/** Unpacked away from the page's own thread, so sending it to the graphics card is quick. */
const asTex = async (c, aniso) => { let t; try { t = new THREE.Texture(await createImageBitmap(c, { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' })); t.flipY = false; t.needsUpdate = true; } catch { t = new THREE.CanvasTexture(c); t.premultiplyAlpha = true; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };

/* Everything about the cloth is worked out from where a point sits on the body, so seams and weave stay sharp at any size. */
const COMMON = `
varying vec3 vP; varying vec3 vO; varying float vShade;
uniform sampler2D tFront, tBack, tStrip, tSide; uniform float uHot; uniform vec4 uSpot[4]; uniform float uSpotOn[4];
const vec2 AX = vec2(${Math.sin(ANG).toFixed(5)}, ${(-Math.cos(ANG)).toFixed(5)});
float ln(float d, float w){ float a = fwidth(d) + 1e-6; return 1. - smoothstep(w - a, w + a, abs(d)); }
float inSpot(int i, vec2 p){ vec2 d = abs(p - uSpot[i].xy) - uSpot[i].zw; return uSpotOn[i] * (1. - smoothstep(0., 7., max(d.x, d.y))); }
struct Cloth { vec3 col; float bump; float rough; float open; };
Cloth cloth(vec3 P, vec3 N){
  Cloth c; float ax = abs(P.x), sg = P.x < 0. ? -1. : 1.; vec2 r = vec2(ax - ${SX}, P.y - ${SY}); float s = dot(r, AX);
  vec2 off = vec2(-AX.y, AX.x); float up = dot(r, off), ph = atan(P.z + .006, up), arc = ph * .062; // round the sleeve, 0 on the outside
  // Raglan seam: from the collar down to the armpit, gently curved.
  vec2 a0 = vec2(.062, .585), a1 = vec2(.182, .352), d = normalize(a1 - a0), q = vec2(ax, P.y) - a0; float al = dot(q, d), cr = q.x * -d.y + q.y * d.x; cr -= .034 * sin(pow(clamp(al / .262, 0., 1.), .85) * 3.1416); // the seam bows out over the shoulder
  float slv = smoothstep(-.0004, .0004, cr) * step(-.03, al);
  vec3 white = vec3(.89, .915, .93), aqua = vec3(.052, .56, .635), aquaD = vec3(.03, .47, .56);
  // body
  float th = atan(P.x, P.z - .004), side = abs(abs(th) - 1.5708); bool isBack = P.z < 0.;
  float fall = P.y + (isBack ? .02 - .03 * cos(P.x * 14.) : .025 * sin(P.x * 11. + .4)); float g = smoothstep(.275, .035, fall);
  vec3 body = mix(white, aqua, g * g * (3. - 2. * g) * .4 + g * .6);
  float bands = smoothstep(.0, .0012, sin(P.x * 92.) * .012) * (isBack ? .0 : 1.); body *= 1. - .035 * bands * (1. - g);
  // the open mesh down each side
  float wv = .012 * sin(P.y * 14.), mesh = 1. - smoothstep(.335, .345, side + (.4 - P.y) * .12 + wv); mesh *= smoothstep(.0, .008, .44 - P.y);
  vec2 m = vec2(P.z * 118., P.y * 74.); float m1 = abs(fract(m.x + m.y) - .5), m2 = abs(fract(m.x - m.y) - .5), mw = fwidth(m.x + m.y) + fwidth(m.x - m.y); float net = max(smoothstep(.33 - mw, .33 + mw, m1), smoothstep(.33 - mw, .33 + mw, m2)); net = mix(net, .56, smoothstep(.35, 1.1, mw));
  vec3 under = mix(vec3(.50, .58, .62), aquaD * .8, g); vec3 sideC = mix(under, mix(white, vec3(.45, .8, .85), g), net);
  // sleeves
  float gs = smoothstep(.055, .215, s); vec3 arm = mix(white, aqua, gs); float rib = abs(fract(arc * 98. + .5) - .5) / 98., rw = fwidth(arc) * .7; float line = (1. - smoothstep(.00035, .00035 + rw + .0004, rib)) * step(abs(ph), 2.18); arm = mix(arm, vec3(.95, .985, 1.), line * (.34 + .3 * gs));
  float inner = smoothstep(2.18, 2.2, abs(ph)) * smoothstep(.03, .034, s); vec2 mi = vec2(s * 118., arc * 118.); float ni = max(smoothstep(.2, .42, abs(fract(mi.x + mi.y) - .5)), smoothstep(.2, .42, abs(fract(mi.x - mi.y) - .5))); float nw = fwidth(mi.x + mi.y); ni = mix(ni, .5, smoothstep(.35, 1.1, nw)); arm = mix(arm, arm * mix(.72, 1.02, ni), inner);
  float e = ${CUFF} - s, ew = fwidth(s); if (P.x > 0.) { vec3 fl = mix(vec3(.72, .012, .02), vec3(.96, .72, .01), smoothstep(-ew, ew, e - .0125)); fl = mix(fl, vec3(.012, .27, .07), smoothstep(-ew, ew, e - .0225)); arm = mix(fl, arm, smoothstep(-ew, ew, e - .0315)); vec2 em = vec2(arc - .012, e - .0165); arm = mix(vec3(.02, .13, .5), arm, smoothstep(-ew, ew, length(em) - .0082)); float st = abs(length(em) - .0045); arm = mix(vec3(.96, .72, .01), arm, smoothstep(0., ew * 1.4, st - .0004)); }
  // the print
  vec2 mmB = vec2(isBack ? -P.x : P.x, P.y) * 1000.; vec2 uvB = vec2(mmB.x / 440. + .5, mmB.y / 660.);
  vec4 ink = (isBack ? texture2D(tBack, uvB) : texture2D(tFront, uvB)) * (1. - mesh) * (1. - slv) * step(.001, uvB.x) * step(uvB.x, .999);
  float keep = max(inSpot(0, isBack ? vec2(1e4) : mmB), inSpot(1, isBack ? mmB : vec2(1e4)));
  // Sleeve lettering stands with its top towards the back: the left one reads down, the right one up.
  vec2 stU = vec2(P.x > 0. ? s * 1000. + 14. : 242. - s * 1000., 64. + arc * 1000. - 26.);
  vec4 inkS = vec4(0.); if (stU.x > 1. && stU.x < 255. && stU.y > 1. && stU.y < 127.) inkS = texture2D(tStrip, vec2(stU.x / 256., 1. - (stU.y + (P.x > 0. ? 0. : 128.)) / 256.)); inkS *= slv;
  float keepS = inSpot(2, P.x > 0. ? stU : stU + vec2(0., 1000.));
  vec2 sd = vec2(P.x > 0. ? .4 - P.y : P.y - .04, P.z) * 1000.; vec2 uvS = vec2(sd.x / 360., .5 - sd.y / 90.); vec4 inkM = vec4(0.); if (uvS.x > 0. && uvS.x < 1. && uvS.y > 0. && uvS.y < 1.) inkM = texture2D(tSide, uvS) * mesh * (1. - slv) * mix(.86, 1., net); float keepM = inSpot(3, vec2(sd.x, 0.));
  float ghost = mix(1., .13, uHot);
  ink *= mix(ghost, 1., keep); inkS *= mix(ghost, 1., keepS); inkM *= mix(ghost, 1., keepM);
  vec3 col = mix(mix(body, sideC, mesh), arm, slv);
  col = col * (1. - ink.a) + ink.rgb; col = col * (1. - inkS.a) + inkS.rgb; col = col * (1. - inkM.a) + inkM.rgb;
  // seams, zip and pockets
  float seam = ln(cr, .0009) * step(-.0, al) * step(al, .27); float edgeM = ln(side + (.4 - P.y) * .12 + wv - .34, .006) * step(P.y, .437) * (1. - slv); float inS = ln(abs(ph) - 2.19, .012) * slv * step(.032, s);
  float pk = isBack ? 1. : 0., top = .213 - .35 * P.x * P.x, inP = pk * (1. - mesh) * step(P.y, top); float band = pk * (1. - mesh) * ln(P.y - top + .0095, .0008), lip = pk * (1. - mesh) * ln(P.y - top, .0009), pv = inP * (ln(ax - .047, .0008));
  float zip = isBack ? 0. : 1. - smoothstep(.0042, .0048, abs(P.x)), tooth = isBack ? 0. : 1. - smoothstep(.0012, .0016, abs(P.x)), zs = isBack ? 0. : ln(ax - .0098, .0006); zip *= step(P.y, .58); 
  col = mix(col, vec3(.86, .9, .92) * mix(1., .75, g * .4), zip * .8 * (1. - ink.a * .92)); col *= 1. - tooth * .22 * step(.4, fract(P.y * 420.));
  col *= 1. - .16 * seam - .12 * edgeM - .1 * inS - .13 * band - .3 * lip - .14 * pv - .08 * zs;
  float grip = smoothstep(.0135, .013, P.y) * (1. - slv); col = mix(col, aqua * .92, grip); col *= 1. - .2 * ln(P.y - .0135, .0007) * (1. - slv);
  // weave: fine rows across the body, columns along the arm. It fades out before it could shimmer.
  float wy = P.y * 720., wx = P.x * 620., fa = 1. - smoothstep(.1, .3, max(fwidth(wy), fwidth(wx))); float knit = (sin(wy * 6.2832) * .6 + sin(wx * 6.2832) * .4) * fa * (1. - slv) * (1. - mesh);
  c.bump = -seam * .55 - edgeM * .4 - inS * .3 - band * .45 - pv * .5 - zs * .3 + zip * .5 - tooth * .5 * fract(P.y * 420.) + knit * .11 + (mesh * net * .5) * (1. - slv) + line * slv * .3 + inner * slv * ni * .3 - ln(P.y - .0135, .0007) * .5;
  c.rough = mix(.8, .66, max(ink.a, max(inkS.a, inkM.a))); c.col = col; c.open = 1. - .85 * max(ink.a, max(inkS.a, inkM.a)); return c;
}`;

export function clothMaterial(tex) {
  const u = { tFront: { value: tex.front }, tBack: { value: tex.back }, tStrip: { value: tex.strip }, tSide: { value: tex.side }, uHot: { value: 0 }, uSpot: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uSpotOn: { value: [0, 0, 0, 0] } };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.8, metalness: 0, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#dff4fa') });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float shade; varying vec3 vP; varying vec3 vO; varying float vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vO = normal; vShade = shade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON)
      .replace('#include <map_fragment>', 'Cloth cl = cloth(vP, normalize(vO)); diffuseColor.rgb = cl.col;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cl.rough;')
      .replace('#include <normal_fragment_maps>', `{ vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition); float hx = dFdx(cl.bump) * .0011, hy = dFdy(cl.bump) * .0011; vec3 R1 = cross(dpy, normal), R2 = cross(normal, dpx); float det = dot(dpx, R1); vec3 gr = sign(det) * (hx * R1 + hy * R2); normal = normalize(abs(det) * normal + clamp(gr, -abs(det) * .9, abs(det) * .9)); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.sheenColor *= cl.open;')
      .replace('#include <aomap_fragment>', `float ao = vShade; reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix(1., ao, .55);\n#ifdef USE_SHEEN\nsheenSpecularIndirect *= ao;\n#endif`);
  };
  m.userData.u = u; return m;
}

const smooth = (p) => { for (let r = 0; r < 4; r++) p = p.map((q, i) => q.clone().multiplyScalar(0.5).addScaledVector(p[(i + 1) % p.length], 0.25).addScaledVector(p.at(i - 1), 0.25)); return p; };
const V3 = (a, i) => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
/** A band or a rolled edge that follows an opening. profile: [outwards, along] pairs in metres. */
function trim(loop, along, profile, seg = 160) {
  const curve = new THREE.CatmullRomCurve3(loop.filter((_, i) => i % 2 === 0), true, 'centripetal'), pts = smooth(curve.getSpacedPoints(seg).slice(0, seg)), mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length), pos = [], idx = [], m = profile.length;
  pts.forEach((p, i) => { const T = pts[(i + 1) % seg].clone().sub(pts[(i - 1 + seg) % seg]).normalize(), up = along(p, mid), out = new THREE.Vector3().crossVectors(T, up).normalize(); if (out.dot(p.clone().sub(mid)) < 0) out.negate(); const u = up.clone().addScaledVector(T, -up.dot(T)).normalize(); for (const [o, a] of profile) pos.push(p.x + out.x * o + u.x * a, p.y + out.y * o + u.y * a, p.z + out.z * o + u.z * a); });
  for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = ((i + 1) % seg) * m + j, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); { // faces look outwards, or the shadow offset goes the wrong way
    const i = ((seg / 4) | 0) * m, a = V3(pos, i), c = V3(pos, i + m), b = V3(pos, i + 1), n = c.sub(a).cross(b.sub(a)); if (n.dot(a.sub(mid)) < 0) for (let k = 0; k < idx.length; k += 3) { const q = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = q; }
  }
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Builds the jersey. Returns { root, hot(spots), triangles }. */
export async function buildJersey({ phone, aniso = 8, breath = async () => {} }) {
  const { g, loops } = await loadCloth(breath); await breath();
  const S = phone ? 896 : 1152; const cf = sheet(S, front); await breath(); const cb = sheet(S, back); await breath(); const cs = strips(phone ? 640 : 768); await breath(); const cd = sides(768); await breath();
  const tex = { front: await asTex(cf, aniso), back: await asTex(cb, aniso), strip: await asTex(cs, aniso), side: await asTex(cd, aniso) };
  const mat = clothMaterial(tex), root = new THREE.Group(), add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const cl = add(g, mat); const lining = add(g, new THREE.MeshStandardMaterial({ color: '#93b9c4', roughness: 0.95, side: THREE.BackSide, envMapIntensity: 0.45 })); lining.castShadow = false;
  const aqua = new THREE.MeshPhysicalMaterial({ color: '#35b7c6', roughness: 0.78, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#dff4fa'), side: THREE.DoubleSide }), red = aqua.clone(); red.color.set('#d3151d');
  const top = (l) => l.reduce((s, p) => s + p.y, 0) / l.length, sorted = [...loops].sort((a, b) => top(b) - top(a)), neck = sorted[0], hem = sorted[3], cuffs = sorted.slice(1, 3), roll = [[0.0002, 0.0035], [0.0011, 0.002], [0.0013, 0], [0.0009, -0.0012], [0, -0.0017], [-0.001, -0.0011], [-0.0014, 0], [-0.0014, 0.012]];
  await breath();
  const lean = new THREE.Vector3(0, 0.965, 0.26).normalize(), collar = trim(neck, (p, m) => { const inw = m.clone().sub(p).setY(0).normalize(); return lean.clone().addScaledVector(inw, 0.34).normalize(); }, [[0.0014, -0.0022], [0.0022, -0.001], [0.002, 0.004], [0.0018, 0.012], [0.0016, 0.0195], [0.0008, 0.0212], [-0.0004, 0.0215], [-0.0014, 0.0205], [-0.0017, 0.012], [-0.0017, -0.004]], 200);
  add(collar, aqua); await breath(); add(trim(hem, () => new THREE.Vector3(0, 1, 0), roll, 220), aqua);
  for (const c of cuffs) { await breath(); const sg = Math.sign(c[0].x); add(trim(c, () => new THREE.Vector3(-sg * Math.sin(ANG), Math.cos(ANG), 0), roll, 110), sg > 0 ? red : aqua); }
  // Zip puller, parked just under the collar.
  const f = neck.reduce((a, p) => (Math.abs(p.x) < 0.02 && p.z > a.z ? p : a), new THREE.Vector3(0, 0, -1)), dark = new THREE.MeshStandardMaterial({ color: '#12181c', roughness: 0.35, metalness: 0.6 });
  const slider = new THREE.CapsuleGeometry(0.0034, 0.005, 4, 12); slider.scale(1, 1, 0.55); slider.translate(0, 0.004, 0.0032); const tab = new THREE.CapsuleGeometry(0.0026, 0.0125, 4, 12); tab.scale(1, 1, 0.35); tab.rotateX(-0.1); tab.translate(0, -0.009, 0.0052); const pull = add(merge([slider, tab]), dark); pull.position.set(0, f.y - 0.006, f.z + 0.0018); pull.rotation.x = -0.35;
  return { root, cloth: cl, mat, tex, triangles: g.index.count / 3 };
}
