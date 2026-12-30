import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import climb from '../data/climb.json';
import { initRide } from './ride.js';
import { initPaint } from './paintshop.js';
import { initKit } from './kit.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
const root = document.documentElement, $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);

/* ---------- menu ---------- */
const btn = $('.menu-btn'), nav = $('#nav');
const menu = (open) => { btn.setAttribute('aria-expanded', open); btn.textContent = open ? btn.dataset.close : btn.dataset.open; root.classList.toggle('menu-open', open); };
btn.addEventListener('click', () => menu(btn.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (e) => e.target.closest('a') && menu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { menu(false); btn.focus(); } });

// The header steps aside on the way down and returns on the way up.
let lastY = scrollY;
addEventListener('scroll', () => {
  const y = scrollY; if (Math.abs(y - lastY) < 6) return;
  root.classList.toggle('head-away', y > lastY && y > innerHeight * 0.35); lastY = y;
}, { passive: true });

/* ---------- smooth scrolling ---------- */
if (!reduced) {
  const lenis = new Lenis({ lerp: 0.15, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
}

/* ---------- headlines and depth ---------- */
document.fonts.ready.then(() => {
  if (reduced) return;
  // Each headline is only cut into lines when it is about to be seen, so the page never measures them all at once.
  const seen = new IntersectionObserver((all) => { for (const { target: el, isIntersecting } of all) {
    if (!isIntersecting) continue; seen.unobserve(el);
    const s = new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
    gsap.from(s.lines, { yPercent: 105, rotate: 2, transformOrigin: '0 100%', duration: 0.8, ease: 'power4.out', stagger: 0.07, onComplete: () => s.revert() });
  } }, { rootMargin: '0px 0px -12% 0px' });
  $$('[data-split]').forEach((el) => seen.observe(el));
  if (!CSS.supports('animation-timeline: view()')) for (const el of $$('[data-y]')) { // newer browsers do this in CSS, away from the page's own work
     const y = +el.dataset.y; gsap.fromTo(el, { yPercent: -y }, { yPercent: y, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }); }
  ScrollTrigger.refresh();
});

/* ---------- photos are unpacked before they scroll into view, never while they do ---------- */
const ahead = new IntersectionObserver((all) => { for (const { target: i, isIntersecting } of all) if (isIntersecting) { ahead.unobserve(i); for (const m of i.tagName === 'IMG' ? [i] : $$('img', i)) { m.loading = 'eager'; m.decode().catch(() => {}); } } }, { rootMargin: '160% 0px' });
$$('main img, .reel').forEach((i) => ahead.observe(i)); // the photo pairs load as one, since they start outside the screen

/* ---------- scroll stories: text beats, altitude and road profile ---------- */
const stories = $$('.build, .climb').map((el) => ({
  el, beats: $$('.beat', el).map((b) => ({ b, a: +b.dataset.a, z: +b.dataset.b })), stops: el.dataset.stops.split(',').map(Number),
  alt: $('[data-alt]', el), done: $('.pf-done', el), last: -1,
}));
function tell() {
  for (const s of stories) {
    const r = s.el.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) continue;
    let p = clamp(-r.top / (r.height - innerHeight)); if (reduced) p = s.stops.reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a));
    if (p === s.last) continue; s.last = p;
    for (const { b, a, z } of s.beats) b.classList.toggle('on', p >= a && p <= z);
    if (s.alt) {
      const t = clamp((p - 0.06) / 0.86), f = t * (climb.road.length - 1), i = Math.min(f | 0, climb.road.length - 2);
      s.alt.textContent = Math.round(climb.road[i][2] + (climb.road[i + 1][2] - climb.road[i][2]) * (f - i));
      s.done.style.clipPath = `inset(0 ${(1 - t) * 100}% 0 0)`;
    }
  }
}
if (stories.length) { gsap.ticker.add(tell); tell(); }

/* ---------- photo pairs: the same slide for browsers that cannot tie CSS to the scroll yet ---------- */
const reel = $('.reel');
if (reel && !reduced) {
  const link = $('.btn', reel); link.addEventListener('focus', () => { if (link.matches(':focus-visible')) scrollTo({ top: reel.offsetTop + reel.offsetHeight - innerHeight }); });
  if (!CSS.supports('animation-timeline: view()')) {
    const pairs = $$('[data-pair]', reel).map((el) => ({ el, a: parseFloat(el.style.getPropertyValue('--in')) / 100, z: parseFloat(el.style.getPropertyValue('--out')) / 100 })); let was = -1;
    gsap.ticker.add(() => {
      const r = reel.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
      const p = clamp(-r.top / (r.height - innerHeight)); if (p === was) return; was = p;
      for (const { el, a, z } of pairs) { const t = clamp((p - a) / (z - a)); el.style.setProperty('--k', 1 - t * t * (3 - 2 * t)); }
    });
  }
}

/* ---------- sponsor name on the bike ---------- */
const brand = $('#brand'); let stage;
if (brand) {
  brand.addEventListener('input', () => stage?.setName(brand.value.trim().toUpperCase()));
  $('[data-brand-link]').addEventListener('click', () => { const v = brand.value.trim(); try { v ? sessionStorage.setItem('jr-brand', v) : sessionStorage.removeItem('jr-brand'); } catch {} });
}

const paint = brand && initPaint(brand, () => stage);

/* ---------- 3D, after the page is readable ---------- */
const canvas = $('#stage');
if (canvas) {
  const saver = navigator.connection?.saveData, gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  const off = () => { root.classList.add('no-3d'); root.classList.remove('has-3d'); };
  if (saver || !gl) off();
  else {
    const start = async () => {
      try {
        const [{ createStage }] = await Promise.all([import('../three/stage.js'), document.fonts.load('900 80px "Anybody Variable"', 'JR')]);
        const sections = $$('[data-stage]').map((el) => ({ el, kind: el.dataset.stage, stops: el.dataset.stops?.split(',').map(Number) }));
        stage = await createStage({ canvas, sections, reduced, onReady: () => root.classList.add('has-3d') });
        if (brand?.value) stage.setName(brand.value.trim().toUpperCase()); paint?.();
        canvas.addEventListener('webglcontextlost', off);
        if (import.meta.env.DEV) window.__stage = stage;
      } catch (e) { console.warn('3D unavailable', e); off(); }
    };
    // Let the headline paint first.
    requestAnimationFrame(() => setTimeout(start, 60));
  }
}

const kit = $('.kit'); if (kit) initKit(kit, () => stage);
const ride = $('.ride'); if (ride) initRide(ride, () => stage);

/* ---------- contact form (Netlify Forms) ---------- */
const form = $('.form');
if (form) {
  const say = $('.form-status', form), msg = form.elements.message;
  try { const n = sessionStorage.getItem('jr-brand'); if (n && !msg.value) msg.value = form.dataset.bike.replace('{name}', () => n); } catch {}
  form.noValidate = true;
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); say.className = 'form-status';
    const bad = $$('input,textarea', form).filter((f) => !f.checkValidity()); $$('input,textarea', form).forEach((f) => f.setAttribute('aria-invalid', bad.includes(f)));
    if (bad.length) { say.textContent = form.dataset.need; say.classList.add('bad'); bad[0].focus(); return; }
    say.textContent = form.dataset.sending; const b = $('button', form); b.disabled = true;
    try {
      const r = await fetch(location.pathname, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)) });
      if (!r.ok) throw new Error(r.status); form.reset(); say.textContent = form.dataset.ok; say.classList.add('ok'); try { sessionStorage.removeItem('jr-brand'); } catch {}
    } catch { say.textContent = form.dataset.bad; say.classList.add('bad'); }
    b.disabled = false;
  });
}
