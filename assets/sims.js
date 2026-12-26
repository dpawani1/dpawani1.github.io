/* Runs the small animations. Each one lives in its own file and registers itself with Sims.add(name, def).

   Canvas animations define:
     ratio                 width / height
     narrow                optional: width / height on phones
     init()                returns a fresh state
     step(state, dt)       moves it forward by dt seconds
     draw(g, w, h, c, s)   paints it. c holds the site's current colors
     point(state, x, y)    optional: pointer position in canvas pixels, or null when it leaves
     ui(el, state, api)    optional: builds the controls

   Everything else defines mount(el, api) and builds its own HTML.

   Animations play by themselves while they're on screen. Each one has a pause button. */
(function () {
  const defs = {};
  const mounted = new Map();

  function colors(el) {
    const cs = getComputedStyle(el);
    const v = (n, d) => cs.getPropertyValue(n).trim() || d;
    return {
      bg: v('--bg', '#fff'), panel: v('--panel', '#f4f4f4'), ink: v('--ink', '#111'), soft: v('--soft', '#666'),
      line: v('--line', '#ccc'), accent: v('--accent', '#c33'), accent2: v('--accent-2', '#36c'),
      petal: v('--petal', v('--accent', '#c33')), petal2: v('--petal-2', '#fff'), font: cs.fontFamily || 'sans-serif',
      dark: v('--dark', '0') === '1',
    };
  }

  // Older browsers can't draw rounded rectangles on a canvas.
  const canvasProto = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (canvasProto && !canvasProto.roundRect) canvasProto.roundRect = function (x, y, w, h, r) {
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };

  // Color helpers the drawings share.
  const cache = new Map();
  function rgb(css) {
    if (!cache.has(css)) {
      const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      g.fillStyle = css; g.fillRect(0, 0, 1, 1);
      cache.set(css, [...g.getImageData(0, 0, 1, 1).data].slice(0, 3));
    }
    return cache.get(css);
  }
  /** t = 0 gives the first color, t = 1 the second. */
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(',')})`; };
  const alpha = (a, o) => `rgba(${rgb(a).join(',')},${o})`;

  function mountCanvas(el, def) {
    const box = el.querySelector('.sim-stage') || el;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', el.dataset.label || el.dataset.sim);
    canvas.style.setProperty('--ratio', def.ratio);
    if (def.narrow) canvas.style.setProperty('--ratio-narrow', def.narrow);
    box.prepend(canvas);
    const g = def.gl ? null : canvas.getContext('2d');
    let w = 0, h = 0, c = colors(el), raf = 0, last = 0, seen = false, playing = true, dead = false;
    const state = def.init({ el, canvas });

    const paint = () => { if (w) def.gl ? def.draw(canvas, w, h, c, state) : (g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0), g.clearRect(0, 0, w, h), def.draw(g, w, h, c, state)); };
    const run = (dt) => { for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 60) def.step(state, Math.min(left, 1 / 60)); };
    const frame = (t) => {
      raf = 0;
      if (!wants()) return;
      run((t - last) / 1000); last = t; paint(); ask();
    };
    const wants = () => !dead && seen && playing && !document.hidden;
    const ask = () => { if (!raf && wants()) raf = requestAnimationFrame(frame); };
    const wake = () => { last = performance.now(); ask(); };

    const size = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(devicePixelRatio || 1, def.maxDpr || 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      paint();
    };
    const ro = new ResizeObserver(size); ro.observe(canvas);
    const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; wake(); }, { rootMargin: '80px' }); io.observe(canvas);
    document.addEventListener('visibilitychange', wake);

    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'sim-play';
    const label = () => { btn.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation'); btn.dataset.playing = playing; };
    btn.addEventListener('click', () => { playing = !playing; label(); wake(); });
    label(); box.append(btn);

    if (def.point) {
      const at = (e) => { const r = canvas.getBoundingClientRect(); def.point(state, e.clientX - r.left, e.clientY - r.top, w, h, e.type); if (!raf) { paint(); } };
      canvas.addEventListener('pointermove', at);
      canvas.addEventListener('pointerdown', (e) => { at(e); if (!playing) { playing = true; label(); wake(); } });
      canvas.addEventListener('pointerleave', () => def.point(state, null));
    }
    const api = { repaint: paint, play() { if (!playing) { playing = true; label(); } wake(); } };
    if (def.ui && 'controls' in el.dataset) { const ui = document.createElement('div'); ui.className = 'sim-ui'; box.after(ui); def.ui(ui, state, api); }

    return {
      recolor() { c = colors(el); paint(); },
      // Used by the tests: jump ahead by some seconds and draw one frame.
      jump(s) { playing = false; label(); for (let t = 0; t < s; t += 1 / 60) def.step(state, 1 / 60); paint(); },
      state,
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', wake); },
    };
  }

  const Sims = {
    colors,
    mix,
    alpha,
    add(name, def) { defs[name] = def; },
    mount(root) {
      for (const el of root.querySelectorAll('[data-sim]')) {
        if (mounted.has(el)) continue;
        const def = defs[el.dataset.sim];
        if (!def) { console.error('No animation called', el.dataset.sim); continue; }
        try { mounted.set(el, def.mount ? def.mount(el, { colors }) || {} : mountCanvas(el, def)); } catch (err) { console.error(el.dataset.sim, err); }
      }
    },
    recolor() { for (const m of mounted.values()) m.recolor && m.recolor(); },
    get(el) { return mounted.get(el); },
  };
  window.Sims = Sims;
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => Sims.recolor());
  new MutationObserver(() => Sims.recolor()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
})();
