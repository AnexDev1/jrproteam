// Ride it yourself: hold to pedal, shift through the cassette, coast when you let go.
// Speed is real gearing: cadence x chainring / sprocket x wheel circumference.
import { createHub, loadHub } from './hub.js';
import { COGS, RING } from '../three/gears.js';

const R = 0.339, TAU = Math.PI * 2, CRANK = 0.1725;
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export function initRide(el, getStage) {
  const $ = (s) => el.querySelector(s), tips = JSON.parse(el.dataset.tips), units = JSON.parse(el.dataset.units), km = +el.dataset.road;
  const out = { speed: $('[data-speed]'), gear: $('[data-gear]'), rpm: $('[data-rpm]'), eta: $('[data-eta]'), tip: $('[data-tip]') };
  const btn = $('[data-pedal]'), state = { speed: 0, wheel: -0.7, crank: -0.23, gear: 6 };
  let target = 6, down = false, raf = 0, prev = 0, shown = 0, tip = 'idle', tipAt = 0, given = null;

  /* pedalling: pointer, or space and enter while the button has focus */
  const press = (on) => { if (down === on) return; down = on; btn.classList.toggle('on', on); if (on) { wake(); sound.wake(); } };
  btn.addEventListener('pointerdown', (e) => { if (e.button) return; btn.setPointerCapture(e.pointerId); press(true); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) btn.addEventListener(k, () => press(false));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true); } });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(false); } });
  document.addEventListener('visibilitychange', () => document.hidden && press(false));

  const shifts = [...el.querySelectorAll('[data-shift]')];
  const show = () => { out.gear.innerHTML = `${RING}<i>×</i>${COGS[target]}`; shifts.forEach((b) => b.setAttribute('aria-disabled', b.dataset.shift < 0 ? target === 0 : target === COGS.length - 1)); };
  shifts.forEach((b) => b.addEventListener('click', () => { const n = clamp(target + +b.dataset.shift, 0, COGS.length - 1); if (n === target) return; target = n; show(); sound.shift(); wake(); }));
  show();

  /* The real sound of a hub and chain. Nothing is loaded or played until the visitor presses the sound button, and it always starts switched off. */
  const sound = (() => {
    let ctx, hub, on = false; const b = $('[data-sound]');
    b.addEventListener('click', async () => {
      on = !on; b.setAttribute('aria-pressed', on); if (!on) { hub?.quiet(); ctx?.suspend(); return; }
      if (!ctx) { ctx = new AudioContext(); ctx.resume(); try { hub = createHub(ctx, await loadHub(ctx)); } catch (e) { console.warn('sound unavailable', e); ctx.close(); ctx = null; on = false; b.setAttribute('aria-pressed', false); return; } }
      if (on) { hub.quiet(); await ctx.resume(); if (!on) { ctx.suspend(); return; } if (!state.speed) hub.hello(); }
    });
    document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume(); });
    return { wake() { if (on && ctx?.state === 'suspended') ctx.resume(); }, set(v, rpm, pedalling) { if (on && hub) hub.set(v, rpm, pedalling); }, shift() { if (on && hub) hub.shift(); } };
  })();

  const say = (k, now) => { if (k === tip || now - tipAt < 900) return; tip = k; tipAt = now; out.tip.textContent = tips[k]; };
  const time = (h) => { const m = Math.round(h * 60); return m >= 60 ? `${Math.floor(m / 60)} ${units.h} ${String(m % 60).padStart(2, '0')} ${units.m}` : `${m} ${units.m}`; };

  function wake() { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(frame); } }
  function frame(now) {
    const dt = Math.min((now - prev) / 1000, 0.05); prev = now;
    const stage = getStage(); if (stage && stage !== given) { stage.setRider(state); given = stage; }
    // The chain takes about a third of a second to walk to the next sprocket.
    state.gear += clamp(target - state.gear, -dt * 3.6, dt * 3.6);
    const i = Math.min(Math.floor(state.gear), COGS.length - 2), cog = COGS[i] + (COGS[i + 1] - COGS[i]) * (state.gear - i), ratio = RING / cog;
    const v = state.speed, geared = v / (R * ratio), rpm = (geared * 60) / TAU;
    // A strong rider: limited by force on the pedals at low cadence, by power in the middle, by leg speed at the top.
    const force = down ? Math.min(430 / Math.max(v, 0.5), (620 * CRANK) / (R * ratio)) * clamp((116 - rpm) / 10, 0, 1) : 0;
    state.speed = Math.max(0, v + ((force - 3.2 - 0.19 * v * v) / 24) * dt); if (!down && state.speed < 0.06) state.speed = 0;
    state.wheel -= (state.speed / R) * dt;
    if (down) state.crank -= (state.speed / (R * ratio)) * dt;
    sound.set(state.speed, rpm, down);
    if (now - shown > 110) {
      shown = now; const kmh = state.speed * 3.6; out.speed.textContent = Math.round(kmh); out.rpm.textContent = down ? Math.round(rpm) : 0; out.eta.textContent = kmh > 3 ? time(km / kmh) : '–';
      say(!down ? (state.speed > 0.5 ? 'coast' : 'idle') : rpm > 104 && target < COGS.length - 1 ? 'up' : rpm < 58 && target > 0 && state.speed > 0.4 ? 'down' : 'good', now);
      stage?.setComputer(String(Math.round(kmh)), 'KM/H', [['RPM', String(down ? Math.round(rpm) : 0)], ['GEAR', `${RING}-${COGS[target]}`]]);
    }
    raf = down || state.speed || Math.abs(target - state.gear) > 1e-4 ? requestAnimationFrame(frame) : 0;
    if (!raf) { out.speed.textContent = '0'; out.eta.textContent = '–'; out.rpm.textContent = '0'; tipAt = 0; say('idle', now); }
  }
}
