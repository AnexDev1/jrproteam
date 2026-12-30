// One fixed canvas shared by every 3D moment on the page. Sections opt in with
// data-stage="hero | build | ride | name | climb | kit", and nothing renders when none is on screen.
import { ROOT } from '../data/root.js';
import * as THREE from 'three';
import { bikeSteps, setLogo } from './bike.js';
import { fill } from '../data/logo.js';

const RAD = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const ease = (t) => t * t * (3 - 2 * t);

/* Camera poses. yaw and pitch orbit the target in degrees, fit is how many metres of
   width must be visible, ox / oy slide the picture across the screen to leave room for text. */
const base = { yaw: 0, pitch: 4, fit: 2.2, tx: 0.09, ty: 0.5, tz: 0, ox: 0, oy: 0, explode: 0, x: 0, shadow: 1 };
const P = (o) => ({ ...base, ...o });
const poses = (tall) => {
  const side = tall ? { ox: 0, oy: 0.17 } : { ox: 0.21, oy: 0 }, wide = tall ? 0.86 : 1.75;
  return {
    hero: [[0, P(tall ? { yaw: 20, pitch: 5, fit: 1.88, oy: 0.005 } : { yaw: 20, pitch: 4, fit: 3.25, ox: 0.07, oy: -0.085 })],
      [1, P(tall ? { yaw: 32, pitch: 9, fit: 2.0, oy: 0.02 } : { yaw: 34, pitch: 8, fit: 3.1, oy: -0.02 })]],
    build: [[0, P(tall ? { yaw: 32, pitch: 9, fit: 2.0, oy: 0.02 } : { yaw: 34, pitch: 8, fit: 3.1, oy: -0.02 })],
      [0.15, P({ yaw: 34, pitch: 13, fit: tall ? 3.05 : 4.5, ty: 0.48, tz: 0.12, explode: 1, shadow: 0, ox: tall ? -0.02 : 0.165, oy: tall ? -0.12 : -0.13 })],
      [0.25, P({ yaw: 16, pitch: 6, fit: 1.12 * wide, tx: 0.13, ty: 0.55, explode: 1, shadow: 0, ...side })],
      [0.36, P({ yaw: 26, pitch: 8, fit: 1.06 * wide, tx: 0.13, ty: 0.55, explode: 1, shadow: 0, ...side })],
      [0.44, P({ yaw: -30, pitch: 13, fit: 1.0 * wide, tx: -0.16, ty: 0.14, tz: 0.36, explode: 1, shadow: 0, ...side })],
      [0.54, P({ yaw: -16, pitch: 10, fit: 0.94 * wide, tx: -0.16, ty: 0.14, tz: 0.36, explode: 1, shadow: 0, ...side })],
      [0.62, P({ yaw: 52, pitch: 6, fit: 0.98 * wide, tx: 1.14, ty: 0.32, tz: -0.04, explode: 1, shadow: 0, ...side })],
      [0.71, P({ yaw: 40, pitch: 4, fit: 0.94 * wide, tx: 1.14, ty: 0.32, tz: -0.04, explode: 1, shadow: 0, ...side })],
      [0.78, P({ yaw: 58, pitch: 26, fit: 0.72 * wide, tx: 0.69, ty: 1.055, explode: 1, shadow: 0, ...side })],
      [0.86, P({ yaw: 44, pitch: 20, fit: 0.7 * wide, tx: 0.69, ty: 1.055, explode: 1, shadow: 0, ...side })],
      [0.94, P({ yaw: 4, pitch: 3, fit: tall ? 2.0 : 3.2, ox: tall ? 0 : 0.1, oy: -0.12 })],
      [1, P({ yaw: 2, pitch: 2, fit: tall ? 2.0 : 3.2, x: 3.4, ox: tall ? 0 : 0.1, oy: -0.12 })]],
    ride: [[0, P(tall ? { yaw: 24, pitch: 7, fit: 1.02, tx: -0.17, ty: 0.3, oy: 0.215 } : { yaw: 24, pitch: 7, fit: 1.6, tx: -0.17, ty: 0.3, ox: 0.235, oy: 0.02 })],
      [1, P(tall ? { yaw: 16, pitch: 6, fit: 1.02, tx: -0.17, ty: 0.3, oy: 0.215 } : { yaw: 16, pitch: 6, fit: 1.6, tx: -0.17, ty: 0.3, ox: 0.235, oy: 0.02 })]],
    name: [[0, P({ yaw: 22, pitch: 6, fit: tall ? 1.85 : 3.0, ...(tall ? { oy: 0.2 } : { ox: 0.19 }) })],
      [1, P({ yaw: 6, pitch: 3, fit: tall ? 1.8 : 2.8, ...(tall ? { oy: 0.2 } : { ox: 0.19 }) })]],
  };
};
const keys = Object.keys(base);
function poseAt(track, p, out) {
  let i = 1; while (i < track.length - 1 && track[i][0] < p) i++;
  const [a, A] = track[i - 1], [b, B] = track[i], t = ease(clamp((p - a) / (b - a)));
  for (const k of keys) out[k] = A[k] + (B[k] - A[k]) * t;
  return out;
}

/** Soft boxes and a coloured floor, so reflections match the studio in the team photos. */
function studioEnv(renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#c2dae2');
  const box = (c, i, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  box('#ffffff', 5, 7, 3, 0, 6, 1); box('#ffffff', 3.4, 1.6, 6, 6, 2, 4); box('#dff6ff', 2.6, 1.4, 6, -6, 2, 4);
  box('#ffffff', 2, 5, 1, 0, 2, -7); box('#2a7f8c', 0.7, 16, 16, 0, -4, 0); box('#10262d', 0.6, 3, 5, 3, 0.5, 8);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}

/** The same studio, already blurred for every roughness and saved to a file (six sizes of a six-sided cube). */
async function bakedEnv() {
  const res = await fetch(`${ROOT}/studio-light.bin`); if (!res.ok) throw new Error('light ' + res.status);
  const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), mips = []; let q = 0;
  for (let n = 128; n >= 4; n >>= 1) {
    const sides = [];
    for (let side = 0; side < 6; side++) { const px = n * n, d = new Uint8Array(px * 4).fill(255); for (let c = 0; c < 3; c++) for (let i = 0; i < px; i++) d[i * 4 + c] = raw[q++]; sides.push(new THREE.DataTexture(d, n, n)); }
    mips.push(new THREE.CubeTexture(sides));
  }
  if (q !== raw.length) throw new Error('light file is the wrong size');
  const t = new THREE.CubeTexture(mips[0].image, THREE.CubeReflectionMapping, undefined, undefined, THREE.LinearFilter, THREE.LinearMipmapLinearFilter);
  t.mipmaps = mips.slice(1); t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.isPMREMTexture = t.isRenderTargetTexture = true; t.needsUpdate = true;
  return t;
}

function groundShadow() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  const blob = (px, py, rx, ry, a) => {
    x.save(); x.translate(px, py); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(8,34,44,${a})`); g.addColorStop(0.5, `rgba(8,34,44,${a * 0.35})`); g.addColorStop(1, 'rgba(8,34,44,0)');
    x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
  };
  blob(256, 64, 250, 46, 0.34); blob(133, 64, 74, 14, 0.8); blob(381, 64, 74, 14, 0.8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.52), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0.091, 0.0005, 0); m.renderOrder = -1; return m;
}

/** Lane dashes that slide under the wheels while a visitor pedals. */
function roadStrip() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 11, 120, 10);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.colorSpace = THREE.SRGBColorSpace;
  const fade = document.createElement('canvas'); fade.width = 256; fade.height = 4; const y = fade.getContext('2d'), g = y.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#000'); g.addColorStop(0.44, '#000'); g.addColorStop(0.54, '#fff'); g.addColorStop(0.75, '#fff'); g.addColorStop(1, '#000'); y.fillStyle = g; y.fillRect(0, 0, 256, 4);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.5), new THREE.MeshBasicMaterial({ map: t, alphaMap: new THREE.CanvasTexture(fade), transparent: true, opacity: 0, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(0, -0.001, 0.62); m.renderOrder = -2; m.visible = false; return m;
}

const LIGHT = 4.996; // the file stores brightness as a share of the brightest lamp
/** Hands the page back to the browser, so scrolling and animation carry on between pieces of work. */
const breath = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** Compiles without blocking, and waits for every program, not only the last one each material asked for. */
async function compiled(renderer, jobs) { for (const j of jobs) { renderer.compile(...j); await breath(); } for (let i = 0; i < 400 && !renderer.info.programs.every((p) => p.isReady()); i++) await new Promise((r) => setTimeout(r, 10)); }
async function inSlices(steps) { let t = performance.now(); for (;;) { const r = steps.next(); if (r.done) return r.value; if (performance.now() - t > 5) { await breath(); t = performance.now(); } } }
/** Waits until the graphics card has finished everything it was given. */
async function drained(gl) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 120; i++) { await new Promise((r) => setTimeout(r, 12)); if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(f); }

/** lite leaves out the mountain and the jersey, for a device that has already run out of graphics memory. Aborting the signal takes the stage down. */
export async function createStage({ canvas, sections, onReady, signal, lite = false, reduced = false }) {
  const phone = Math.min(innerWidth, innerHeight) < 700 || (navigator.deviceMemory || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  signal?.addEventListener('abort', () => renderer.dispose());
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.18;
  // Sharp, but never more pixels than a laptop's built-in graphics can fill at full speed.
  let dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75, Math.max(1, Math.sqrt(2.9e6 / (innerWidth * innerHeight)))), W = 0, H = 0;

  const light = bakedEnv(); light.catch(() => {}); setLogo([fill]); await breath();
  let env, bright = 1; try { env = await light; bright = LIGHT; } catch (e) { console.warn('making the studio light here instead', e); env = studioEnv(renderer); } await breath();
  const bike = await inSlices(bikeSteps({ quality: phone ? 0.5 : 1 })); await breath();
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = (phone ? 1.05 : 0.82) * bright;
  const key = new THREE.DirectionalLight('#ffffff', phone ? 1.7 : 3); key.position.set(1.6, 3.4, 2.6); key.target.position.set(0.09, 0.45, 0);
  const rim = new THREE.DirectionalLight('#c9f4ff', 1.1); rim.position.set(-3, 3, -4);
  const shadow = groundShadow(), rig = new THREE.Group(); rig.add(bike.root, shadow, key, key.target); scene.add(rim, rig);
  if (!phone) { // the bike throws real shadows on itself: chainring on frame, bars on fork
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.05, right: 1.05, top: 0.8, bottom: -0.8, near: 2, far: 7 });
    key.shadow.bias = -0.0003; key.shadow.normalBias = 0.0018; key.shadow.radius = 1.6;
    renderer.shadowMap.autoUpdate = false;
  }
  const road = roadStrip(); rig.add(road);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.05, 60), v = new THREE.Vector3();

  let tracks, climb = null, climbLoading = lite, kit = null, kitLoading = lite, kitNext = null, kitPrimed = 0;
  const cur = { ...base }, want = { ...base }, live = { ...base };
  let tick = 0, stale = true, turned = '', force = 3, born = 0, calm = 0, primed = 0, waiting = null, rider = null, kind = null, roll = 0, lastX = null, arrive = -3.6, spin = 0, dragYaw = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };

  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    cam.aspect = W / H; tracks = poses(W / H < 0.85); climb?.resize(W, H); kit?.resize(W, H); force = 3;
  }
  resize();
  // A phone's address bar changes the height all the time, so only react to real changes.
  let lw = innerWidth, lh = innerHeight;
  addEventListener('resize', () => { if (innerWidth !== lw || Math.abs(innerHeight - lh) > 130) { lw = innerWidth; lh = innerHeight; resize(); } }, { signal });
  if (matchMedia('(hover: hover)').matches && !reduced) addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true, signal });

  for (const s of sections.filter((s) => s.kind === 'name')) {
    let from = null; const pad = s.el.querySelector('[data-drag]') || s.el;
    pad.addEventListener('pointerdown', (e) => { if (e.target.closest('input,button,a,label')) return; from = [e.clientX, dragYaw]; pad.setPointerCapture(e.pointerId); }, { signal });
    pad.addEventListener('pointermove', (e) => { if (from) dragYaw = from[1] - (e.clientX - from[0]) * 0.35; }, { signal });
    for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { from = null; }, { signal });
  }

  function placeCamera(c) {
    const ty = Math.tan((cam.fov * RAD) / 2), d = Math.max(c.fit / (2 * ty * cam.aspect), (c.fit * 0.4) / (2 * ty));
    const yaw = (c.yaw + mouse.sx * 5) * RAD, pitch = clamp(c.pitch - mouse.sy * 2.5, 0.6, 80) * RAD;
    cam.position.set(c.tx + Math.sin(yaw) * Math.cos(pitch) * d, c.ty + Math.sin(pitch) * d, c.tz + Math.cos(yaw) * Math.cos(pitch) * d);
    cam.lookAt(v.set(c.tx, c.ty, c.tz));
    cam.setViewOffset(W, H, -c.ox * W, c.oy * H, W, H);
  }

  function takeBike(to) { // the same bike rides in both worlds
    if (to === 'climb') { climb.adopt(bike); } else if (bike.root.parent !== rig) { rig.add(bike.root); bike.root.scale.setScalar(1); bike.root.position.set(0, 0, 0); bike.root.rotation.set(0, 0, 0); }
  }

  const loadClimb = () => {
    if (climbLoading) return; climbLoading = true;
    import('./climb.js').then((m) => m.createClimb({ renderer, env, bright, phone, breath })).then(async (c) => { c.resize(W, H); await compiled(renderer, c.jobs(bike)); waiting = c; }).catch((e) => { console.warn('climb unavailable', e); document.documentElement.classList.add('no-climb'); });
  };

  const loadKit = () => {
    if (kitLoading) return; kitLoading = true;
    Promise.all([import('./kit.js'), document.fonts.load('700 80px "Instrument Sans Variable"', 'New')]).then(([m]) => m.createKit({ renderer, env, bright, phone, breath, reduced })).then(async (k) => { k.resize(W, H); await compiled(renderer, k.jobs()); kitNext = k; }).catch((e) => { console.warn('jersey unavailable', e); document.documentElement.classList.add('no-kit'); });
  };

  let prev = performance.now(), sum = 0, frames = 0, tried = null, settled = false, running = true;
  const last = new Float64Array(24), seen = new Float64Array(24);
  const setDpr = (v) => { force = 3; dpr = v; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); };
  function frame(now) {
    if (!running || signal?.aborted) return; requestAnimationFrame(frame);
    const dt = Math.min((now - prev) / 1000, 0.1); prev = now;
    if (document.hidden) return;
    if (waiting && !(climb && kind === 'climb')) { // one share per frame, hidden: the studio is drawn over it straight away
      waiting.adopt(bike); const done = waiting.prime(primed++); takeBike('studio'); force = 3; stale = true; if (done) { climb = waiting; waiting = null; }
    }
    else if (kitNext && !(climb && kind === 'climb')) { force = 3; stale = true; if (kitNext.prime(kitPrimed++)) { kit = kitNext; kitNext = null; kit.resize(W, H); } }
    const vh = innerHeight; let best = null, cover = 0;
    for (const s of sections) {
      const r = s.el.getBoundingClientRect(), c = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (s.kind === 'climb' && (r.top < vh * 2.5 || now - born > 2800)) loadClimb();
      if (s.kind === 'kit' && (r.top < vh * 2.5 || (now - born > 5200 && (climb || !climbLoading)))) loadKit();
      if (c > cover) { cover = c; best = s; best.p = clamp(-r.top / Math.max(r.height - vh, 1)); if (r.height <= vh * 1.2) best.p = clamp((vh - r.top) / (vh + r.height)); }
    }
    const show = best && cover > 2 && (best.kind !== 'climb' || climb) && (best.kind !== 'kit' || kit);
    canvas.style.visibility = show ? 'visible' : 'hidden';
    if (kind === 'kit' && !(show && best.kind === 'kit')) kit.leave();
    if (!show) { kind = null; force = 3; sum = frames = 0; return; }
    let p = best.p; if (reduced && best.stops) p = best.stops.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));

    if (best.kind === 'climb') {
      if (kind !== 'climb') { takeBike('climb'); climb.snap(p); } bike.dry(dt);
      kind = 'climb'; climb.update(p, reduced ? 1 : dt, now / 1000, mouse); climb.render();
    } else if (best.kind === 'kit') {
      if (kind !== 'kit') { kind = 'kit'; force = 3; } bike.dry(dt);
      if (!kit.update(p, dt, mouse) && force <= 0) return; force--; kit.render();
    } else {
      const fresh = kind === null || kind === 'climb' || kind === 'kit'; if (fresh) { force = 3; stale = true; }
      takeBike('studio'); poseAt(tracks[best.kind], p, want);
      // With less motion asked for the camera cuts from view to view, but the parts still follow the visitor's own scrolling.
      if (reduced && best.kind === 'build') { poseAt(tracks.build, best.p, live); want.explode = live.explode; want.shadow = live.shadow; }
      // Pull back as the visitor speeds up, so the whole bike comes into view.
      const go = rider && best.kind === 'ride' ? ease(clamp(rider.speed / 13)) : 0; if (go) { want.fit *= 1 + go * 0.62; want.tx += go * 0.2; want.ty += go * 0.12; want.yaw -= go * 6; }
      const k = fresh || reduced ? 1 : 1 - Math.exp(-dt * 6);
      for (const q of keys) cur[q] += (want[q] - cur[q]) * k;
      if (fresh) { lastX = null; dragYaw = 0; }
      kind = best.kind;
      mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3)); mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
      // First shot: the bike rolls in and brakes under the headline.
      if (reduced || best.kind !== 'hero') arrive = 0; else { calm = dt < 0.024 ? calm + 1 : 0; if (arrive > -3.6 || calm > 3 || now - born > 700) arrive += (0 - arrive) * (1 - Math.exp(-dt * 2.6)); } // it sets off once frames are steady
      const x = cur.x + arrive; if (lastX !== null) roll += x - lastX; lastX = x;
      if (cur.explode > 0.4 && !reduced) spin += dt * 0.28;
      rig.position.x = x; bike.explode(clamp(cur.explode));
      if (rider && (kind === 'ride' || kind === 'name')) { bike.setGear(rider.gear); bike.drive(rider.wheel, rider.crank); } else { bike.setGear(6); bike.ride(roll + spin); }
      const rs = rider ? clamp(rider.speed / 5) * (kind === 'ride' ? 1 : 0) : 0; road.visible = rs > 0.01 && innerWidth > innerHeight; road.material.opacity = rs * 0.8; if (road.visible) road.material.map.offset.x = (-rider.wheel * 0.339) / 2 % 1;
      shadow.material.opacity = cur.shadow; shadow.visible = cur.shadow > 0.02;
      const y0 = cur.yaw; if (kind === 'name') cur.yaw += dragYaw;
      placeCamera(cur); cur.yaw = y0;
      if (bike.dry(dt)) force = 2;
      // Nothing moved since the last picture? Then keep it, and let the device rest.
      const crank = rider && (kind === 'ride' || kind === 'name') ? [rider.wheel, rider.crank, rider.gear] : [roll + spin, 0, 6];
      keys.forEach((q, i) => { seen[i] = cur[q]; }); [mouse.sx, mouse.sy, x, dragYaw, rs, ...crank].forEach((q, i) => { seen[keys.length + i] = q; });
      if (force <= 0 && seen.every((q, i) => Math.abs(q - last[i]) < 3e-4)) return;
      force--; last.set(seen);
      // Shadows only change when parts move, and every second frame is plenty.
      const pose = cur.explode.toFixed(4) + crank.join(); if (pose !== turned) { turned = pose; stale = true; }
      if (renderer.shadowMap.enabled && stale && (tick++ & 1) === 0) { renderer.shadowMap.needsUpdate = true; stale = false; }
      renderer.render(scene, cam);
    }
    // Drop resolution, never smoothness, if the device can't keep up. If that doesn't make frames
    // any faster the limit is elsewhere (battery saver, a capped display), so put it back and stop.
    if (dt < 0.1 && now - born > 3200) { sum += dt; frames++; }
    if (!settled && frames >= 45) {
      const avg = sum / frames; sum = frames = 0;
      if (tried && avg > tried.avg * 0.92) { setDpr(tried.dpr); settled = true; } else if (avg > 0.0225 && dpr > 0.8) { tried = { avg, dpr }; setDpr(Math.max(0.75, dpr * 0.8)); } else tried = null;
    }
  }
  // Dress rehearsal, out of sight: every part is drawn once, one at a time, so nothing is left to load when the bike rolls in.
  const firstPose = tracks[sections[0]?.kind] || tracks.hero; placeCamera(poseAt(firstPose, 0, { ...base }));
  renderer.debug.checkShaderErrors = import.meta.env.DEV; road.visible = shadow.visible = true;
  const all = Object.values(bike.parts), jobs = [...all, road, shadow].map((o) => [o, cam, scene]);
  if (renderer.shadowMap.enabled) { // the shadow shaders too: three.js would otherwise build them in the middle of a frame
    all.forEach((o) => { o.visible = false; }); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); all.forEach((o) => { o.visible = true; });
    const depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide }), set = new THREE.Group(), tri = new THREE.BufferGeometry(); for (const a of ['position', 'normal']) tri.setAttribute(a, new THREE.BufferAttribute(new Float32Array(9), 3));
    set.add(new THREE.Mesh(tri, depth), new THREE.InstancedMesh(tri, depth, 1)); bike.root.traverse((o) => { if (o.castShadow) o.customDepthMaterial = depth; });
    renderer.setRenderTarget(key.shadow.map); renderer.compile(set, cam, scene); renderer.setRenderTarget(null);
  }
  await compiled(renderer, jobs);
  all.forEach((o) => { o.visible = false; });
  for (const o of all) { o.visible = true; renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); o.visible = false; await breath(); }
  all.forEach((o) => { o.visible = true; }); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); await drained(renderer.getContext());
  requestAnimationFrame((t) => { prev = born = t; requestAnimationFrame(frame); onReady?.(); });

  return { get kit() { return kit; }, probe: (p) => climb?.probe(p), bike, setPaint: (c) => { bike.setPaint(c); force = 3; },
    /** A still of the bike on a clear background, for the poster a visitor can keep. */
    still(w, h) {
      const out = document.createElement('canvas'); out.width = w; out.height = h; while (bike.dry(1));
      takeBike('studio'); bike.explode(0); rig.position.x = 0; road.visible = false; shadow.visible = true; shadow.material.opacity = 1;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
      const c = { ...base, yaw: 20, fit: 2.02 }, d = c.fit / (2 * Math.tan((cam.fov * RAD) / 2) * cam.aspect), y = c.yaw * RAD, q = c.pitch * RAD;
      cam.position.set(c.tx + Math.sin(y) * Math.cos(q) * d, c.ty + Math.sin(q) * d, Math.cos(y) * Math.cos(q) * d); cam.lookAt(c.tx, c.ty, 0); cam.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); out.getContext('2d').drawImage(canvas, 0, 0); stale = true; resize(); renderer.render(scene, cam); return out;
    },
    /** Hands the pedals to the visitor. r is { speed, wheel, crank, gear }, updated from outside. */
    setRider(r) { rider = r; }, setComputer: (...a) => { bike.setComputer(...a); force = Math.max(force, 1); }, stats: () => ({ dpr, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, kind, climb: !!climb }), stop() { running = false; }, redraw() { force = 3; stale = true; }, renderer, scene, cam };
}
