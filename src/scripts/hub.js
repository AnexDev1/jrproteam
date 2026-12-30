// The sound of the bike, made only from real recordings: single pawl clicks of a turning hub, a chain running
// over its sprockets, the hum of a spinning wheel, and the knock of a shift. Loaded when a visitor turns sound on.
import { ROOT } from '../data/root.js';
export const PAWLS = 36; // clicks in one turn of the wheel
export async function loadHub(ctx) {
  const res = await fetch(`${ROOT}/hub-sound.bin`); if (!res.ok) throw new Error('sound ' + res.status);
  const b = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), v = new DataView(b), n = v.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = { click: [], shift: [], chain: [] }; let o = 4 + n;
  for (const [kind, rate, len] of list) { const a = ctx.createBuffer(1, len, rate), d = a.getChannelData(0); for (let i = 0; i < len; i++, o += 2) d[i] = v.getInt16(o, true) / 32768; out[kind] ? out[kind].push(a) : (out[kind] = a); }
  return out;
}
export function createHub(ctx, clips) {
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.attack.value = 0.002; out.release.value = 0.09; const master = ctx.createGain(); master.gain.value = 1.15; out.connect(master).connect(ctx.destination);
  const layer = (buf) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); return { s, g }; };
  const hum = layer(clips.hum), chain = clips.chain.map(layer); let next = 0, turn = 0;
  const one = (buf, at, gain, rate) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(out); s.start(at); };
  return {
    /** speed in metres a second, cadence in turns a minute. Clicks are booked a little ahead, so a slow frame is never heard. */
    set(speed, cadence, pedalling, now = ctx.currentTime) {
      const go = Math.min(speed / 15, 1), leg = pedalling ? Math.min(cadence / 95, 1.25) : 0;
      hum.g.gain.setTargetAtTime(speed < 0.05 ? 0 : 0.05 + 0.2 * go, now, 0.12); hum.s.playbackRate.setTargetAtTime(0.55 + go * 0.95, now, 0.1);
      chain.forEach((c, i) => { c.g.gain.setTargetAtTime(leg ? 0.1 + 0.36 * leg : 0, now, pedalling ? 0.07 : 0.035); c.s.playbackRate.setTargetAtTime(0.72 + 0.38 * leg + i * 0.05, now, 0.08); }); // two takes of different length, so no pattern repeats
      if (pedalling || speed < 0.06) { next = 0; return; }
      const gap = (2 * Math.PI * 0.339) / (speed * PAWLS), loud = 0.62 - 0.27 * go; if (next < now) next = now + 0.012;
      while (next < now + 0.11) { turn = (turn + 1) % clips.click.length; one(clips.click[turn], next, loud * (0.86 + Math.random() * 0.2), 0.98 + Math.random() * 0.04); next += gap; }
    },
    /** Silence at once, and forget whatever was playing. */
    quiet() { next = 0; for (const { g } of [hum, ...chain]) { g.gain.cancelScheduledValues(0); g.gain.setValueAtTime(0, 0); g.gain.value = 0; } },
    shift() { const t = ctx.currentTime; one(clips.shift[0], t, 0.7, 1.05); one(clips.shift[1], t + 0.11, 0.55, 1.1); }, /** A flick of the wheel, so you hear it is on. */
    hello() { let t = ctx.currentTime + 0.05, gap = 0.03; for (let i = 0; i < 14; i++) { one(clips.click[i % clips.click.length], t, 0.5, 1); t += gap; gap *= 1.13; } },
  };
}
