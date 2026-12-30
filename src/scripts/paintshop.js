// Paint shop: try a colour on the bike, then keep a picture of it with your company's name.
import { box, fill } from '../data/logo.js';

const W = 1600, H = 1600, FONT = '"Anybody Variable", "Noto Sans Ethiopic Variable", "Noto Sans Ethiopic", "Arial Black", sans-serif';

function poster(bike, name) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b9d3e4'); g.addColorStop(1, '#93cfdb'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // The name goes as large as it can behind the bike, on one or two lines.
  const words = name.split(/\s+/), sets = [[name]]; for (let i = 1; i < words.length; i++) sets.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
  const size = (lines) => { x.font = `900 100px ${FONT}`; return Math.min(lines.length > 1 ? 330 : 470, ...lines.map((l) => (100 * (W - 150)) / x.measureText(l).width)); };
  const best = sets.map((l) => [l, size(l)]).sort((a, b) => b[1] * b[0].length - a[1] * a[0].length)[0];
  x.fillStyle = '#0c5766'; x.textAlign = 'center'; x.font = `900 ${best[1]}px ${FONT}`; const top = 580 - (best[0].length * best[1] * 0.86) / 2;
  best[0].forEach((l, i) => x.fillText(l, W / 2, top + best[1] * (0.74 + i * 0.9)));
  x.drawImage(bike, 0, 375);
  const s = 120 / box[1]; x.save(); x.translate(75, H - 195); x.scale(s, s); x.fillStyle = '#0a1418'; x.fill(new Path2D(fill), 'evenodd'); x.restore();
  x.textAlign = 'right'; x.fillStyle = '#0a1418'; x.font = `800 38px ${FONT}`; x.fillText('JR Pro Cycling Team', W - 75, H - 128); x.font = '600 32px "Instrument Sans Variable", "Instrument Sans", sans-serif'; x.fillText('Dire Dawa, Ethiopia', W - 75, H - 84);
  return new Promise((r) => c.toBlob(r, 'image/png'));
}

export function initPaint(brand, getStage) {
  const all = [...document.querySelectorAll('[data-paint]')], own = document.querySelector('[data-own]'), save = document.querySelector('[data-save]'); if (!all.length) return;
  let colour = null;
  const choose = (c, el) => { colour = c || null; all.forEach((b) => b.setAttribute('aria-pressed', b === el)); own.parentElement.classList.toggle('on', el === own); if (el === own) own.parentElement.style.setProperty('--c', c); getStage()?.setPaint(colour); };
  all.forEach((b) => b.addEventListener('click', () => choose(b.dataset.paint, b)));
  let wait; own.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => choose(own.value, own), 90); });

  const label = save.textContent; let back;
  save.addEventListener('click', async () => {
    const stage = getStage(); if (!stage) return; save.disabled = true;
    try {
      const name = brand.value.trim().toUpperCase() || 'JR PRO CYCLING', blob = await poster(stage.still(W, 1000), name);
      const file = new File([blob], `jr-pro-${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}.png`, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
      save.textContent = save.dataset.saved; clearTimeout(back); back = setTimeout(() => { save.textContent = label; }, 2600);
    } catch (e) { if (e.name !== 'AbortError') console.warn('picture not saved', e); }
    save.disabled = false;
  });
  return () => { if (colour) getStage().setPaint(colour); };
}
