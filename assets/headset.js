/* System identification in miniature. A made-up ear-cup turns noise from its speaker into what its microphone hears, and
   models of rising order try to predict it. The models were fitted to the made-up system with a Hankel-matrix realization.
   Nothing here comes from the class data. */
(function () {
  const MODES = [[0.055, 0.965, 1, 0.3], [0.125, 0.94, 0.95, 1.4], [0.215, 0.93, -0.75, 0.2], [0.34, 0.9, 0.62, 2]]; // frequency, decay, size, phase
  // order: [denominator, numerator, share of the recording explained over 6,000 samples]
  const MODELS = {
    2: [[-1.81013, 0.91713], [0.00219, 0.49232, -0.17914], 51],
    4: [[-3.03261, 3.95599, -2.60532, 0.75241], [0.00219, 0.90632, -1.48897, 0.79787, 0.06573], 69],
    6: [[-3.37577, 5.64993, -6.0035, 4.38969, -2.11768, 0.54755], [0.00219, 1.57463, -5.05458, 8.66672, -9.00929, 5.55812, -1.44278], 92],
    8: [[-2.58249, 3.73804, -3.97855, 3.73276, -3.21888, 2.55934, -1.56578, 0.57449], [0.00219, 1.64383, -4.10034, 6.52737, -6.61424, 5.04332, -3.14946, 2.19878, -0.6706], 99],
  };
  const ORDERS = Object.keys(MODELS).map(Number), SHOWN = 78, KEEP = SHOWN + 70, RATE = 13;
  const REAL = MODES.reduce((g, [f, r, a, p]) => { for (let k = 0; k < 170; k++) g[k + 1] += a * r ** k * Math.sin(2 * Math.PI * f * k + p); return g; }, new Float64Array(171));

  function sample(s) {
    // White noise, from a small repeatable generator.
    const r = () => (s.seed = (s.seed * 48271) % 2147483647) / 2147483647;
    s.u.push(Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r()));
    if (s.u.length > KEEP + 180) s.u.shift();
    const n = s.u.length; let y = 0;
    for (let k = 0; k < Math.min(171, n); k++) y += REAL[k] * s.u[n - 1 - k];
    s.y.push(y); if (s.y.length > KEEP) s.y.shift();
    for (const o of ORDERS) {
      const [a, b] = MODELS[o], v = s.m[o]; let z = 0;
      for (let i = 0; i <= o; i++) z += b[i] * (s.u[n - 1 - i] || 0);
      for (let i = 1; i <= o; i++) z -= a[i - 1] * (v[v.length - i] || 0);
      v.push(z); if (v.length > KEEP) v.shift();
    }
  }

  window.Sims.add('headset', {
    ratio: 2.2,
    narrow: 1.6,
    init() {
      const s = { t: 0, acc: 0, seed: 77, order: 4, u: [], y: [], m: Object.fromEntries(ORDERS.map((o) => [o, []])), auto: 0 };
      for (let i = 0; i < KEEP + 200; i++) sample(s);
      return s;
    },
    step(s, dt) {
      s.t += dt; s.acc += dt * RATE;
      while (s.acc >= 1) { sample(s); s.acc -= 1; }
      // Without controls, it steps through the orders by itself.
      if (!s.manual) s.order = ORDERS[Math.floor(s.t / 3.5 + 1) % ORDERS.length];
    },
    draw(g, w, h, c, s) {
      const { mix } = window.Sims, f = Math.max(12, Math.min(15, w / 36));
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h);

      // What the microphone recorded, and what the model says it should have.
      const L = 16, R = w - 16, top = 14, bot = h - 48, mid = (top + bot) / 2, amp = (bot - top) / 20;
      const line = (a) => { g.beginPath(); for (let i = 0; i <= SHOWN + 1; i++) { const v = a[a.length - 2 - SHOWN + i] || 0, x = L + ((i - s.acc) / SHOWN) * (R - L); i ? g.lineTo(x, mid - v * amp) : g.moveTo(x, mid - v * amp); } g.stroke(); };
      g.save(); g.beginPath(); g.rect(L, 0, R - L, bot + 8); g.clip();
      g.strokeStyle = c.line; g.lineWidth = 1; g.beginPath(); g.moveTo(L, mid); g.lineTo(R, mid); g.stroke();
      g.lineJoin = 'round'; g.lineCap = 'butt';
      g.strokeStyle = mix(c.panel, c.ink, 0.3); g.lineWidth = Math.max(4, w / 90); line(s.y);
      g.strokeStyle = c.accent; g.lineWidth = 2; line(s.m[s.order]);
      g.restore();

      // Legend, to the left of the pause button.
      const ly = h - 24; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `500 ${f}px ${c.font}`;
      const key = (x, color, width, text) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, ly); g.lineTo(x + 20, ly); g.stroke(); g.fillStyle = c.ink; g.fillText(text, x + 26, ly); return x + 26 + g.measureText(text).width + 16; };
      key(key(L, mix(c.panel, c.ink, 0.3), 6, 'recorded'), c.accent, 2.5, `model, order ${s.order}`);
      g.textAlign = 'right'; g.font = `700 ${f}px ${c.font}`; g.fillText(`${w < 420 ? '' : 'explains '}${MODELS[s.order][2]}%`, w - 52, ly);
    },
    ui(el, s, api) {
      s.manual = true;
      el.innerHTML = `
        <div class="sim-row"><label class="sim-lab" for="hs-n">Model order</label><input id="hs-n" type="range" min="0" max="${ORDERS.length - 1}" step="1" value="1"><output class="sim-num"></output></div>
        <p class="sim-read">A low-order model misses most of what the microphone hears. This made-up ear-cup needs order 8.</p>`;
      const input = el.querySelector('input'), out = el.querySelector('output');
      const set = () => { s.order = ORDERS[+input.value]; input.setAttribute('aria-valuetext', `Order ${s.order}, explains ${MODELS[s.order][2]} percent`); out.textContent = `${s.order}, explains ${MODELS[s.order][2]}%`; api.repaint(); };
      input.addEventListener('input', () => { set(); api.play(); }); set();
    },
  });
})();
