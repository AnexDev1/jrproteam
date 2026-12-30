// The lettering on the team bike, drawn as strokes from photos of the real one.
// Swap these for the brands' own artwork if they send it. Every letter is 100 units tall.
const P = (w, ...strokes) => ({ w, strokes }); // a stroke is [thickness, path], thickness 0 means a filled shape

const T = P(84, [0, 'M27 100V34H2L30 5L44 -14L57 -14V7H84L80 34H57V100Z']);
const I = P(31, [0, 'M0 0H31V100H0Z']);
const GUERCIOTTI = { gap: 20, wide: 1.25, slant: 0, letters: [
  P(88, [29, 'M86 14.5H54C27 14.5 14.5 30 14.5 51C14.5 72 27 85.5 48 85.5H73.5V55H47']),
  P(90, [30, 'M15 0V56C15 77 27 85 45 85C63 85 75 77 75 56V0']),
  P(90, [27, 'M88 86.5H50C26 86.5 13.5 72 13.5 50C13.5 27 27 13.5 48 13.5C70 13.5 77 27 74.5 51'], [20, 'M87 52H30']),
  P(82, [30, 'M15 100V46C15 24 26 15 46 15H67V44']),
  P(88, [29, 'M88 22C77 16 66 14.5 54 14.5C28 14.5 14.5 29 14.5 50C14.5 71 28 85.5 54 85.5C66 85.5 77 84 88 78']),
  I, P(104, [30, 'M52 15C77 15 89 30 89 50C89 70 77 85 52 85C27 85 15 70 15 50C15 30 27 15 52 15Z']), T, T, I] };
const DRIVE = { gap: 20, wide: 1, slant: 0.8, letters: [
  P(178, [21, 'M10.5 10.5H132Q167.5 10.5 167.5 42V58Q167.5 89.5 132 89.5H10.5Z']),
  P(124, [21, 'M20 10.5H94Q113 10.5 113 31Q113 52 94 52H10.5V100'], [24, 'M58 52L95 104']),
  P(21, [0, 'M0 0H21V100H0Z']),
  P(160, [0, 'M0 0H27L138 74V0H160V100H134Z']),
  P(126, [0, 'M16 0H126V21H16ZM8 39.5H114V60.5H8ZM0 79H112V100H0Z'])] };
export const WORDS = { GUERCIOTTI, DRIVE };

/** Draws a word inside a box, stretched to fill it exactly. */
export function drawWord(ctx, word, x, y, w, h, fill) {
  const total = word.letters.reduce((a, l) => a + l.w + word.gap, -word.gap), lean = word.slant * 100;
  ctx.save(); ctx.translate(x, y); ctx.scale(w / (total * word.wide + lean), h / 100); ctx.transform(1, 0, -word.slant, 1, lean, 0); ctx.scale(word.wide, 1);
  ctx.fillStyle = ctx.strokeStyle = fill; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  for (const l of word.letters) { for (const [t, d] of l.strokes) { const p = new Path2D(d); if (t) { ctx.lineWidth = t; ctx.stroke(p); } else ctx.fill(p); } ctx.translate(l.w + word.gap, 0); }
  ctx.restore();
}
