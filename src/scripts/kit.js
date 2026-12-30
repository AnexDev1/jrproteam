// Partner names and the 3D jersey: point at a name and the jersey turns to it; touch a logo and its name lights up.
export function initKit(el, getStage) {
  const names = [...el.querySelectorAll('[data-spot]')], pad = el.querySelector('[data-drag]'); let kept = null, over = null, from = null, startY = 0, raf = 0, last = null;
  const kit = () => getStage()?.kit;
  const show = () => { const id = over || kept; kit()?.setFocus(id); for (const b of names) { b.parentElement.classList.toggle('on', b.dataset.spot === id); b.setAttribute('aria-pressed', b.dataset.spot === kept); } el.classList.toggle('picked', !!id); };
  const keep = (id) => { kept = id; over = null; startY = scrollY; show(); };
  const hover = matchMedia('(hover: hover)').matches;
  for (const b of names) {
    b.addEventListener('click', () => keep(kept === b.dataset.spot ? null : b.dataset.spot));
    if (hover) { b.addEventListener('pointerenter', () => { over = b.dataset.spot; show(); }); b.addEventListener('pointerleave', () => { over = null; show(); }); }
  }
  // Scrolling on lets go of a name, so the jersey carries on turning.
  addEventListener('scroll', () => { if (kept && Math.abs(scrollY - startY) > innerHeight * 0.3) { kept = null; show(); } }, { passive: true });
  pad.addEventListener('pointerdown', (e) => { if (e.button) return; from = { x: e.clientX, x0: e.clientX, y0: e.clientY, far: 0 }; pad.setPointerCapture(e.pointerId); });
  pad.addEventListener('pointermove', (e) => {
    const k = kit(); if (!k) return;
    if (from) { const d = e.clientX - from.x; from.x = e.clientX; from.far = Math.max(from.far, Math.abs(e.clientX - from.x0)); if (from.far > 6) { if (kept) { kept = null; show(); } k.dragBy(-d * 0.42); } return; }
    last = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const hit = k.pick(last.clientX, last.clientY); pad.classList.toggle('name', !!hit?.id); const id = hit?.id || null; for (const b of names) b.parentElement.classList.toggle('near', b.dataset.spot === id); });
  });
  pad.addEventListener('pointerup', (e) => { if (from && from.far <= 6) { const hit = kit()?.pick(e.clientX, e.clientY); keep(hit?.id && hit.id !== kept ? hit.id : null); } from = null; });
  pad.addEventListener('pointercancel', () => { from = null; });
  pad.addEventListener('pointerleave', () => names.forEach((b) => b.parentElement.classList.remove('near')));
}
