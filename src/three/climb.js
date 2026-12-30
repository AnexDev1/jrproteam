// The road from Dire Dawa to Kulubi as a relief model: real elevation (Terrain Tiles on AWS)
// and the real road (OpenStreetMap). One unit is one kilometre.
import { ROOT } from '../data/root.js';
import * as THREE from 'three';
import data from '../data/climb.json';

const LIFT = 2.3; // vertical exaggeration
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const C = (h) => new THREE.Color(h);

/* The light over the mountain follows the story. */
const moods = [
  { at: 0, low: '#2a9fb0', mid: '#8bd3da', high: '#f7fcfc', sky: '#c4e4ec', line: '#0a3b47', dense: 0.016 },
  { at: 0.46, low: '#2a9fb0', mid: '#8bd3da', high: '#f7fcfc', sky: '#c4e4ec', line: '#0a3b47', dense: 0.016 },
  { at: 0.56, low: '#0c1b21', mid: '#1c3a43', high: '#4a6b74', sky: '#0d1b21', line: '#7fa4ad', dense: 0.075 },
  { at: 0.67, low: '#0c1b21', mid: '#1c3a43', high: '#4a6b74', sky: '#0d1b21', line: '#7fa4ad', dense: 0.075 },
  { at: 0.78, low: '#1f9a86', mid: '#6fdcb8', high: '#f4fffa', sky: '#d3f3e6', line: '#07402f', dense: 0.02 },
  { at: 1, low: '#1f9a86', mid: '#6fdcb8', high: '#f4fffa', sky: '#d3f3e6', line: '#07402f', dense: 0.011 },
].map((m) => ({ ...m, low: C(m.low), mid: C(m.mid), high: C(m.high), sky: C(m.sky), line: C(m.line) }));

export async function createClimb({ renderer, env, bright = 1, phone, breath }) {
  const { w, h, nx, ny, min, max, road, marks } = data, N = nx * ny;
  const [bin, relief] = await Promise.all([
    fetch(`${ROOT}/climb/height.bin`).then((r) => { if (!r.ok) throw new Error('height ' + r.status); return r.arrayBuffer(); }),
    // Decoded away from the page, so it arrives ready to use.
    fetch(`${ROOT}/climb/relief.webp`).then((r) => { if (!r.ok) throw new Error('relief ' + r.status); return r.blob(); }).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((i) => { const t = new THREE.Texture(i); t.flipY = false; t.needsUpdate = true; return t; }),
  ]);
  const b = new Uint8Array(bin), hgt = new Float32Array(N);
  for (let j = 0; j < ny; j++) { let p = 0; for (let i = 0; i < nx; i++) { const k = j * nx + i; p = (p + (b[k] << 8) + b[N + k]) & 65535; hgt[k] = ((min + (p / 65535) * (max - min)) / 1000) * LIFT; } if (j % 60 === 59) await breath(); }
  const heightAt = (x, z) => {
    const a = clamp((x / w + 0.5) * (nx - 1), 0, nx - 1.001), c = clamp((z / h + 0.5) * (ny - 1), 0, ny - 1.001), i = a | 0, j = c | 0, u = a - i, v = c - j, k = j * nx + i;
    return (hgt[k] * (1 - u) + hgt[k + 1] * u) * (1 - v) + (hgt[k + nx] * (1 - u) + hgt[k + nx + 1] * u) * v;
  };

  await breath();

  /* ---------- ground ---------- */
  const step = phone ? 2 : 1, gx = Math.ceil(nx / step), gy = Math.ceil(ny / step), pos = new Float32Array(gx * gy * 3), uv = new Float32Array(gx * gy * 2);
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const k = j * gx + i, u = i / (gx - 1), v = j / (gy - 1), x = (u - 0.5) * w, z = (v - 0.5) * h;
      pos[k * 3] = x; pos[k * 3 + 1] = heightAt(x, z); pos[k * 3 + 2] = z; uv[k * 2] = u; uv[k * 2 + 1] = 1 - v;
    }
    if (j % 60 === 59) await breath();
  }
  const idx = new Uint32Array((gx - 1) * (gy - 1) * 6); let q = 0;
  for (let j = 0; j < gy - 1; j++) { for (let i = 0; i < gx - 1; i++) { const a = j * gx + i, c = a + gx; idx[q++] = a; idx[q++] = c; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = c; idx[q++] = c + 1; } if (j % 90 === 89) await breath(); }
  await breath();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  relief.anisotropy = 4; relief.colorSpace = THREE.NoColorSpace; renderer.initTexture(relief); await breath();
  const U = { low: { value: C('#000') }, mid: { value: C('#000') }, high: { value: C('#000') }, sky: { value: C('#000') }, line: { value: C('#000') }, dense: { value: 0.02 }, relief: { value: relief }, lo: { value: (min / 1000) * LIFT }, hi: { value: (max / 1000) * LIFT }, lift: { value: LIFT }, half: { value: new THREE.Vector2(w / 2, h / 2) } };
  const ground = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 P; varying vec2 T; varying float D; void main(){ P=position; T=uv; vec4 m=modelViewMatrix*vec4(position,1.); D=length(m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: `precision highp float; varying vec3 P; varying vec2 T; varying float D;
      uniform vec3 low, mid, high, sky, line; uniform float dense, lo, hi, lift; uniform sampler2D relief; uniform vec2 half_;
      float ring(float e, float s){ float f=e/s, w=fwidth(f); float d=abs(fract(f-.5)-.5); return (1.-smoothstep(w*.6,w*1.6,d))*(1.-smoothstep(.25,.6,w)); }
      void main(){
        vec3 r=texture2D(relief,T).rgb; vec2 s=(r.rg*2.-1.)*1.35; s*=min(1.,.96/max(length(s),.001)); vec3 n=vec3(s.x,sqrt(max(0.,1.-dot(s,s))),s.y);
        float t=clamp((P.y-lo)/(hi-lo),0.,1.), lit=dot(n,normalize(vec3(-.55,.62,-.5)));
        vec3 c=t<.48?mix(low,mid,smoothstep(0.,.48,t)):mix(mid,high,smoothstep(.48,.95,t));
        c*=mix(.3,1.2,clamp(lit*1.12+.02,0.,1.))*mix(.5,1.,r.b);
        float m=P.y/lift*1000.; c=mix(c,line,(ring(m,50.)*.2+ring(m,250.)*.38)*(1.-smoothstep(5.,13.,D)));
        vec2 e=half_-abs(P.xz); float edge=1.-smoothstep(0.,3.5,min(e.x,e.y));
        float f=1.-exp(-pow(D*dense*2.2,1.7)); gl_FragColor=vec4(mix(c,sky,clamp(max(f,edge),0.,1.)),1.);
        #include <colorspace_fragment>
      }`.replaceAll('half_', 'halfSize'),
  }));
  ground.material.uniforms.halfSize = U.half; ground.frustumCulled = false;

  await breath();

  /* ---------- road ---------- */
  const R = road.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z)), n = R.length;
  const blur = (src, k) => src.map((_, i) => { const o = new THREE.Vector3(); let s = 0; for (let a = -k; a <= k; a++) { const g = 1 - Math.abs(a) / (k + 1); o.addScaledVector(src[clamp(i + a, 0, n - 1)], g); s += g; } return o.divideScalar(s); });
  const near = blur(R, 3), soft = blur(R, 4), far = blur(R, 70);
  const at = (arr, t, o) => { const f = clamp(t) * (n - 1), i = Math.min(f | 0, n - 2); return o.lerpVectors(arr[i], arr[i + 1], f - i); };
  await breath();
  const rp = [], rt = [], ri = [], T = new THREE.Vector3(), fine = 2, tot = (n - 1) * fine;
  for (let i = 0; i <= tot; i++) {
    const t = i / tot, p = at(near, t, new THREE.Vector3()); at(near, t + 0.002, T).sub(at(near, t - 0.002, new THREE.Vector3())).setY(0).normalize();
    for (const s of [-1, 1]) { const x = p.x - T.z * s * 0.05, z = p.z + T.x * s * 0.05; rp.push(x, Math.max(heightAt(x, z), heightAt(p.x, p.z)) + 0.035, z); rt.push(t); }
    if (i < tot) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('t', new THREE.Float32BufferAttribute(rt, 1)); rg.setIndex(ri);
  const RU = { p: { value: 0 }, sky: U.sky, dense: U.dense, ahead: { value: C('#ffffff') }, done: { value: C('#fcdd09') } };
  const ribbon = new THREE.Mesh(rg, new THREE.ShaderMaterial({ uniforms: RU, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'attribute float t; varying float t_; varying float D; void main(){ t_=t; vec4 m=modelViewMatrix*vec4(position,1.); D=length(m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: `varying float t_; varying float D; uniform float p, dense; uniform vec3 ahead, done, sky; void main(){ float f=1.-exp(-pow(D*dense*1.4,1.7)); gl_FragColor=vec4(mix(t_<p?done:ahead,sky,clamp(f,0.,1.)),1.);
      #include <colorspace_fragment>
    }` }));
  ribbon.frustumCulled = false;

  await breath();

  /* ---------- place names standing on the map ---------- */
  const signs = [['DIRE DAWA', marks.direDawa], ['HARLA', marks.harla], ['DENGEGO', marks.dengego], ['KULUBI', marks.kulubi]].map(([txt, t]) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    x.font = '900 64px "Anybody Variable", "Arial Black", sans-serif'; const tw = Math.min(480, x.measureText(txt).width);
    x.fillStyle = '#0a1418'; x.fillRect(0, 14, tw + 32, 100); x.fillStyle = '#ffffff'; x.textBaseline = 'middle'; x.fillText(txt, 16, 68, 480);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); s.center.set(0, 0); s.scale.set(2, 0.5, 1);
    const p = at(near, t, new THREE.Vector3()), g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.85, 6), new THREE.MeshBasicMaterial({ color: '#0a1418' }));
    pole.position.set(p.x, p.y + 0.42, p.z); s.position.set(p.x, p.y + 0.8, p.z); g.add(pole, s); g.userData = { t, s }; return g;
  });

  const scene = new THREE.Scene(); scene.background = C('#c4e4ec'); scene.environment = env; scene.environmentIntensity = 0.9 * bright;
  const sun = new THREE.DirectionalLight('#fff', 1.8); sun.position.set(-3, 5, -2.5); scene.add(sun, ground, ribbon, ...signs);
  const cam = new THREE.PerspectiveCamera(42, 1, 0.05, 140), S = 0.4;
  let bike, W = 1, H = 1, tall = false, sp = 0, first = true;
  const camPos = new THREE.Vector3(), aim = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = new THREE.Vector3(), centre = new THREE.Vector3(0, 2.6, 0);

  // The page's scroll is mapped so the opening and the summit get room to breathe.
  const ride = (p) => clamp((p - 0.06) / 0.86);

  function mood(p) {
    let i = 1; while (i < moods.length - 1 && moods[i].at < p) i++;
    const A = moods[i - 1], B = moods[i], t = clamp((p - A.at) / (B.at - A.at));
    for (const k of ['low', 'mid', 'high', 'sky', 'line']) U[k].value.lerpColors(A[k], B[k], t);
    U.dense.value = A.dense + (B.dense - A.dense) * t; scene.background.copy(U.sky.value);
    const dark = Math.min(1, Math.abs(p - 0.615) < 0.055 ? 1 : p < 0.56 ? clamp((p - 0.46) / 0.1) : 1 - clamp((p - 0.67) / 0.11));
    sun.intensity = 1.8 - dark * 1.3; scene.environmentIntensity = (0.9 - dark * 0.55) * bright;
  }

  function shoot(p, dt, now, mouse) {
    const t = ride(p); RU.p.value = t; mood(p);
    at(near, t, a); at(near, t + 0.004, c); at(near, t - 0.004, d); c.sub(d);
    if (bike) {
      const r = bike.root; r.position.copy(a); r.position.y = heightAt(a.x, a.z) + 0.045;
      const yaw = Math.atan2(-c.z, c.x); r.rotation.set(0, yaw, Math.atan2(c.y, Math.hypot(c.x, c.z)) * 0.8, 'YZX');
      bike.ride(t * 190);
    }
    // Chase low from behind on a heavily smoothed heading, so hairpins never whip the view
    // and the mountains stay on the horizon. At the summit the camera swings round to look
    // back down everything that was climbed.
    at(far, t + 0.07, e).sub(at(far, t - 0.07, d)).setY(0).normalize();
    const open = clamp(1 - p / 0.13), start = open * open * (3 - 2 * open), q = clamp((p - 0.87) / 0.1), end = q * q * (3 - 2 * q);
    const dist = (tall ? 2.3 : 1.9) + start * 4.2 + end * 2.6, up = (tall ? 0.95 : 0.72) + start * 1.9 + end * 1.5;
    const swing = Math.sin(p * 9) * 0.4 + (mouse?.sx || 0) * 0.12 + 0.3 + end * 2.75, cs = Math.cos(swing), sn = Math.sin(swing);
    at(soft, t, a); const dx = e.x * cs - e.z * sn, dz = e.x * sn + e.z * cs;
    c.set(a.x - dx * dist, a.y + up, a.z - dz * dist); c.y = Math.max(c.y, heightAt(c.x, c.z) + 0.42);
    // Keep the line of sight clear of the ridge between the lens and the bike.
    for (let k = 1; k < 6; k++) { const f = k / 6, x = c.x + (a.x - c.x) * f, z = c.z + (a.z - c.z) * f, over = heightAt(x, z) + 0.12 - (c.y + (a.y + 0.1 - c.y) * f); if (over > 0) c.y += over / (1 - f); }
    d.copy(a); d.y += 0.42 + start * 0.5 + end * 0.45; d.x += dx * 0.5; d.z += dz * 0.5;
    const kp = first ? 1 : 1 - Math.exp(-dt * 4.2), ka = first ? 1 : 1 - Math.exp(-dt * 3.2); first = false;
    camPos.lerp(c, kp); camPos.y = Math.max(camPos.y, heightAt(camPos.x, camPos.z) + 0.45); aim.lerp(d, ka);
    cam.position.copy(camPos); cam.lookAt(aim);
    for (const g of signs) { const k = clamp(cam.position.distanceTo(g.userData.s.position) * 0.085, 0.18, 1.7); g.userData.s.scale.set(2 * k, 0.5 * k, 1); g.userData.s.material.opacity = clamp((9 - cam.position.distanceTo(g.userData.s.position)) / 4 + (start + end) * 3); }
    const ox = tall ? 0 : 0.17, oy = tall ? 0.235 : 0; cam.setViewOffset(W, H, -ox * W, oy * H, W, H);
  }

  return {
    data,
    /** Where the bike lands on screen at a scroll position (0..1 each way), for checking shots. */
    probe(p) { first = true; shoot(p, 1, 0); cam.updateMatrixWorld(); a.copy(bike.root.position); a.y += 0.15; const l = cam.position.distanceTo(a), s = a.clone().project(cam); let hid = 0; for (let k = 1; k < 20; k++) { d.lerpVectors(cam.position, a, k / 20); if (heightAt(d.x, d.z) > d.y) hid++; } return [+(s.x / 2 + 0.5).toFixed(2), +(0.5 - s.y / 2).toFixed(2), +l.toFixed(1), +(cam.position.y - a.y).toFixed(2), hid]; },
    adopt(b) { bike = b; b.explode(0); b.setGear(6); b.root.scale.setScalar(S); if (b.root.parent !== scene) scene.add(b.root); },
    resize(x, y) { W = x; H = y; cam.aspect = x / y; tall = x / y < 0.85; cam.fov = tall ? 50 : 42; cam.updateProjectionMatrix(); first = true; },
    snap(p) { sp = p; first = true; },
    /** Everything whose shaders this scene needs, including the bike's own under this light. */
    jobs: (b) => [[scene, cam], ...Object.values(b.parts).map((o) => [o, cam, scene])],
    /** Draws one share of the scene to a single pixel, so it is already on the graphics card later. True when done. */
    prime(i) {
      const all = [ground, ribbon, ...signs, bike.root], set = [[ground], [ribbon, ...signs], [bike.root]][i];
      all.forEach((o) => { o.visible = set.includes(o); }); shoot(0, 1, 0);
      const cull = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; cull.push(o); } });
      renderer.setScissorTest(true); renderer.setScissor(0, 0, 1, 1); renderer.render(scene, cam); renderer.setScissorTest(false);
      cull.forEach((o) => { o.frustumCulled = true; }); all.forEach((o) => { o.visible = true; }); first = true; return i >= 2;
    },
    update(p, dt, now, mouse) { if (Math.abs(p - sp) > 0.12) { sp = p; first = true; } sp += (p - sp) * (1 - Math.exp(-dt * 5)); if (dt >= 1) sp = p; if (mouse) mouse.sx += (mouse.x - mouse.sx) * 0.05; shoot(sp, dt, now, mouse); },
    render() { renderer.render(scene, cam); },
  };
}
