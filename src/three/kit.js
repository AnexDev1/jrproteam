// The jersey's own little studio: its light, camera, turning, and finding a partner's name on the cloth.
import * as THREE from 'three';
import { buildJersey } from './jersey.js';

const RAD = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b), ease = (t) => t * t * (3 - 2 * t);
// Where each partner is printed, in millimetres: [middle x, middle y, half width, half height]. The right sleeve sits 1000 lower on its sheet.
// yaw, zoom and height frame the best view of it.
export const SPOTS = {
  newlevel: { yaw: 50, fit: 0.86, ty: 0.36, front: [-93, 492, 46, 18], back: [0, 440, 78, 26], arm: [88, 58, 88, 36] },
  hasset: { yaw: -52, fit: 0.86, ty: 0.36, front: [-93, 463, 46, 20], back: [0, 377, 78, 34], arm: [172, 1058, 84, 38] },
  kromotto: { yaw: 172, fit: 0.72, ty: 0.42, front: [-93, 434, 48, 12], back: [0, 502, 84, 21] },
  sabit: { yaw: 15, fit: 0.66, ty: 0.42, front: [78, 456, 52, 37], back: [0, 263, 48, 40] },
  fenan: { yaw: 64, fit: 0.84, ty: 0.26, side: [185, 0, 170, 60] },
  winspace: { yaw: -10, fit: 0.86, ty: 0.24, front: [0, 134, 140, 27], back: [0, 82, 116, 24] },
  ccn: { yaw: 18, fit: 0.66, ty: 0.42, front: [80, 514, 40, 14], back: [0, 328, 42, 17] },
};
const KINDS = ['front', 'back', 'arm', 'side'], AX = Math.sin(36 * RAD), AY = -Math.cos(36 * RAD);
const inside = (r, x, y, pad) => r && Math.abs(x - r[0]) < r[2] + pad && Math.abs(y - r[1]) < r[3] + pad;
/** Which partner is printed at this point of the jersey? */
function nameAt(p) {
  const ax = Math.abs(p.x), s = (ax - 0.165) * AX + (p.y - 0.472) * AY, up = (ax - 0.165) * -AY + (p.y - 0.472) * AX, sleeve = up > -0.075 && s > 0.02 || ax > 0.165 && p.y > 0.4;
  let kind = p.z < 0 ? 'back' : 'front', x = (p.z < 0 ? -p.x : p.x) * 1000, y = p.y * 1000;
  if (sleeve) { kind = 'arm'; x = p.x > 0 ? s * 1000 + 14 : 242 - s * 1000; y = 38 + Math.atan2(p.z + 0.006, up) * 62 + (p.x > 0 ? 0 : 1000); }
  else if (Math.abs(p.z) < 0.045 && ax > 0.12) { kind = 'side'; x = (p.x > 0 ? 0.4 - p.y : p.y - 0.04) * 1000; y = 0; }
  for (const id in SPOTS) if (inside(SPOTS[id][kind], x, y, 5)) return id;
  return null;
}

export async function createKit({ renderer, env, bright, phone, breath, reduced }) {
  const j = await buildJersey({ phone, aniso: phone ? 4 : 8, breath }), scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.5 * bright;
  const turn = new THREE.Group(); turn.add(j.root); scene.add(turn);
  const key = new THREE.DirectionalLight('#ffffff', phone ? 2.1 : 2.6); key.position.set(-1.4, 1.7, 1.7); key.target.position.set(0, 0.3, 0); const rim = new THREE.DirectionalLight('#dff6ff', 1.4); rim.position.set(2, 1.4, -1.6); scene.add(key, key.target, rim);
  if (!phone) { key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 1, far: 5 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004; key.shadow.radius = 3; const depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide }); j.root.traverse((o) => { if (o.isMesh) o.customDepthMaterial = depth; }); }
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), u = j.mat.userData.u, ray = new THREE.Raycaster(), at = new THREE.Vector2();
  let W = 1, H = 1, tall = false, focus = null, shown = null, drag = 0, pull = 0, fresh = true, enter = 0;
  const cur = { yaw: -40, fit: 1.3, ty: 0.29, ox: 0, oy: 0, hot: 0 }, want = { ...cur }, last = { ...cur };
  const wide = () => { // the jersey fills its part of the screen, whatever the shape of the screen
    const a = W / H; if (tall) return { fit: Math.max(0.76, 1.3 * a), ox: 0, oy: 0.205 };
    return { fit: Math.max(0.72 * a, 1.12), ox: a < 1.45 ? 0.215 : 0.2, oy: 0 };
  };
  const place = () => {
    const c = cur, d = c.fit / (2 * Math.tan((cam.fov * RAD) / 2) * cam.aspect), q = 4 * RAD; cam.position.set(0, c.ty + Math.sin(q) * d, Math.cos(q) * d); cam.lookAt(0, c.ty, 0); cam.setViewOffset(W, H, -c.ox * W, c.oy * H, W, H);
    turn.rotation.y = -(c.yaw + pull) * RAD; turn.position.y = -0.1 * (1 - enter) ** 2; u.uHot.value = c.hot;
  };
  const light = (id) => { if (!id || id === shown) return; shown = id; KINDS.forEach((k, i) => { const r = SPOTS[id][k]; u.uSpotOn.value[i] = r ? 1 : 0; if (r) u.uSpot.value[i].set(...r); }); };
  return {
    scene, cam, jersey: j, get focus() { return focus; },
    jobs: () => j.root.children.map((o) => [o, cam, scene]),
    /** One texture, then one picture, per frame, so nothing is felt while it loads. */
    prime(i) { const t = Object.values(j.tex); if (i < t.length) { renderer.initTexture(t[i]); return false; } const all = j.root.children, n = i - t.length; place(); all.forEach((o, q) => { o.visible = n >= all.length || q === n; }); if (!phone) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); return n >= all.length; },
    resize(w, h) { W = w; H = h; tall = W / H < 0.85; cam.aspect = W / H; fresh = true; },
    setFocus(id) { if (id === focus) return; focus = id; if (id) { cur.yaw += pull; drag -= drag; pull = 0; light(id); } },
    dragBy(deg) { drag += deg; }, leave() { fresh = true; enter = 0; drag = pull = 0; },
    pick(x, y) { at.set((x / W) * 2 - 1, 1 - (y / H) * 2); ray.setFromCamera(at, cam); const h = ray.intersectObject(j.cloth)[0]; return h ? { id: nameAt(turn.worldToLocal(h.point.clone())) } : null; },
    /** Returns true when there is a new picture to draw. */
    update(p, dt, mouse) {
      const w = wide(), f = focus && SPOTS[focus], base = reduced ? 20 : -34 + 372 * ease(clamp((p - 0.04) / 0.92)) * 0.5 + 372 * clamp((p - 0.04) / 0.92) * 0.5;
      Object.assign(want, w); want.ty = 0.29; want.yaw = base; want.hot = f ? 1 : 0;
      if (f) { const zoom = f.fit / 0.86; want.fit = w.fit * (tall ? 0.52 + 0.44 * zoom : 0.48 + 0.44 * zoom); want.ty = 0.29 + (f.ty - 0.29) * (tall ? 0.45 : 0.8); want.yaw = f.yaw; }
      want.yaw += Math.round((cur.yaw - want.yaw) / 360) * 360 * (f ? 1 : 0); // take the short way round to a name
      if (!f && Math.abs(cur.yaw - want.yaw) > 180) cur.yaw += Math.round((want.yaw - cur.yaw) / 360) * 360;
      const k = reduced ? 1 : 1 - Math.exp(-dt * 5.2), first = fresh; if (first) { Object.assign(cur, want); if (!reduced && enter < 1) cur.yaw -= 70; fresh = false; }
      enter = reduced ? 1 : Math.min(1, enter + dt / 0.9); for (const q in cur) cur[q] += (want[q] - cur[q]) * k;
      pull += (drag - pull) * (reduced ? 1 : 1 - Math.exp(-dt * 12)); if (!phone) cur.yaw += mouse.sx * 0; place();
      const now = { ...cur, pull, enter }; let moved = first; for (const q in now) { if (Math.abs(now[q] - (last[q] ?? 1e9)) > (q === 'yaw' || q === 'pull' ? 0.02 : 1e-4)) moved = true; } if (moved) Object.assign(last, now); return moved;
    },
    render() { if (!phone) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); },
  };
}
