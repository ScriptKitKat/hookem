/* ASCII layer: twinkling stars in the sky, the city billboards, and a text version of
   the whole city that shows while the picture loads (or if part of it can't load). */
const ASCII = (() => {
  const RAMP = ' .:-=+*#%@', still = matchMedia('(prefers-reduced-motion: reduce)');
  const fit = c => { const r = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r) }
    const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; return [x, w, h] };
  const font = (x, cw, ch) => { x.font = `700 ${Math.min(ch * 1.15, cw * 1.8)}px "Courier New", Courier, monospace` };

  // Stars made of characters, each fading . + * on its own rhythm
  const STARS = Array.from({ length: 130 }, (_, i) => { const r = n => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v) }; return [r(1), r(2) ** 1.3, r(3) * 6.28, .4 + r(4)] });
  function stars(c, t) { const [x, w, h] = fit(c), s = Math.max(11, w / 95); x.font = `700 ${s}px "Courier New", Courier, monospace`;
    for (const [a, b, p, v] of STARS) { const k = (Math.sin(t * v + p) + 1) / 2; x.fillStyle = `rgba(190,214,255,${.12 + .6 * k})`; x.fillText(k > .8 ? '*' : k > .45 ? '+' : '.', a * w, b * h) } }

  // A billboard: two slow waves crossing, in cyan
  function wave(c, t) { const [x, w, h] = fit(c), cw = Math.max(6, w / 24), ch = cw * 1.7, C = Math.floor(w / cw), R = Math.floor(h / ch), ox = (w - C * cw) / 2, oy = (h - R * ch) / 2;
    font(x, cw, ch); for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) {
      const v = (Math.sin(i * .38 + t * 1.1 + Math.sin(r * .7 + t * .5) * 1.4) + Math.sin(r * .9 - t * .8 + i * .1) + 2) / 4;
      x.fillStyle = `rgba(79,227,255,${.25 + .7 * v})`; x.fillText(RAMP[Math.round(v * 9)], ox + (i + .5) * cw, oy + (r + .5) * ch) } }

  // The whole city as colored text, read from a tiny copy of the picture (one pixel = one character)
  function city(c, phone) { const im = new Image(); im.onload = () => { const C = im.width, R = im.height, s = document.createElement('canvas'); s.width = C; s.height = R;
      const g = s.getContext('2d'); g.drawImage(im, 0, 0); let d; try { d = g.getImageData(0, 0, C, R).data } catch { return }
      const [x, w, h] = fit(c), cw = w / C, ch = h / R; font(x, cw, ch);
      for (let r = 0; r < R; r++) for (let i = 0; i < C; i++) { const k = (r * C + i) * 4, m = Math.max(d[k], d[k + 1], d[k + 2]) / 255, v = Math.min(9, Math.max(0, (m - .1) / .7 * 9)) | 0;
        if (v) { const q = Math.min(2.2, .85 / m); x.fillStyle = `rgb(${d[k] * q | 0},${d[k + 1] * q | 0},${d[k + 2] * q | 0})`; x.fillText(RAMP[v], (i + .5) * cw, (r + .5) * ch) } } };
    im.src = `/2027/img/ascii-${phone ? 'phone' : 'wide'}.webp` }

  // Animate only what is on screen, about 15 times a second
  const live = new Map(), seen = new IntersectionObserver(es => es.forEach(e => { const o = live.get(e.target); if (o) { o.on = e.isIntersecting; if (o.on) o.draw(e.target, 1) } }));
  function play(c, draw) { live.set(c, { draw, on: false }); seen.observe(c); draw(c, 1) }
  function clear() { live.clear(); seen.disconnect() }
  let last = 0; (function tick(t) { if (t - last > 66 && !still.matches) { last = t; live.forEach((o, c) => o.on && o.draw(c, t / 1000)) } requestAnimationFrame(tick) })(0);
  return { stars: c => play(c, stars), wave: c => play(c, wave), city, clear };
})();
