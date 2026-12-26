/* Air moving past a spinning ball. Ideal flow around a cylinder with circulation, plus a sketched wake.
   It shows why backspin lifts a ball. It isn't output from the CFD runs. */
(function () {
  const W = 100, H = 56, R = 8.2, CX = 36, CY = 29, U = 26, N = 300, TAIL = 13;
  const TAU = Math.PI * 2;
  // Dimples spread evenly over a sphere.
  const DIMPLES = Array.from({ length: 150 }, (_, i) => { const z = 1 - (2 * i + 1) / 150, r = Math.sqrt(1 - z * z), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), z]; });

  /** Velocity at a point, in units of the free stream. y is down on screen, so lift is toward -y. */
  function flow(s, x, y) {
    const dx = (x - CX) / R, dy = (y - CY) / R, r2 = Math.max(dx * dx + dy * dy, 1.0), r4 = r2 * r2, g = s.now * 0.62;
    let u = 1 - (dx * dx - dy * dy) / r4 - (g * dy) / r2, v = -(2 * dx * dy) / r4 + (g * dx) / r2;
    if (dx > 0) {
      // Behind the ball the flow separates. The slow region leans down as spin rises.
      const lean = 0.1 + s.now * 0.2, along = dx * Math.cos(lean) + dy * Math.sin(lean), n = -dx * Math.sin(lean) + dy * Math.cos(lean);
      const wide = 0.72 + along * 0.1, q = Math.exp(-((n / wide) ** 2)), fade = Math.min(1, Math.max(0, (along - 0.35) / 0.7)) / (1 + Math.max(0, along - 1) * 0.17);
      const cut = 0.74 * q * fade, sway = Math.sin(along * 1.7 - s.t * 5.2) * 0.42 * fade * Math.exp(-((n / (wide * 1.5)) ** 2));
      const wu = Math.cos(lean), wv = Math.sin(lean);
      u = u * (1 - cut) + wu * 0.16 * cut - sway * wv; v = v * (1 - cut) + wv * 0.16 * cut + sway * wu;
    }
    return [u, v];
  }
  const seed = (s, p, any) => { p.x = any ? s.rand() * W : -2 - s.rand() * 6; p.y = -3 + s.rand() * (H + 6); p.path = []; p.life = 7 + s.rand() * 6; };

  window.Sims.add('golf', {
    ratio: W / H,
    init() {
      let a = 7; const rand = () => ((a = (a * 16807) % 2147483647) / 2147483647);
      const s = { t: 0, rand, rpm: 9000, now: 1, turn: 0, ps: [] };
      for (let i = 0; i < N; i++) { const p = {}; seed(s, p, true); s.ps.push(p); }
      return s;
    },
    step(s, dt) {
      s.t += dt; s.now += (s.rpm / 9000 - s.now) * Math.min(1, dt * 2.5); s.turn += s.now * 5.4 * dt;
      for (const p of s.ps) {
        const [u1, v1] = flow(s, p.x, p.y), [u, v] = flow(s, p.x + u1 * U * dt * 0.5, p.y + v1 * U * dt * 0.5);
        p.x += u * U * dt; p.y += v * U * dt; p.life -= dt;
        const dx = p.x - CX, dy = p.y - CY, d = Math.hypot(dx, dy);
        if (d < R * 1.02) { p.x = CX + (dx / d) * R * 1.02; p.y = CY + (dy / d) * R * 1.02; }
        if ((s.k = (s.k || 0) + 1) && (!p.path.length || Math.hypot(p.path[p.path.length - 1][0] - p.x, p.path[p.path.length - 1][1] - p.y) > 0.62)) { p.path.push([p.x, p.y, Math.hypot(u, v)]); if (p.path.length > TAIL) p.path.shift(); }
        if (p.x > W + 9 || p.life < 0) seed(s, p, false);
      }
      if (s.report) s.report(s);
    },
    draw(g, w, h, c, s) {
      const k = w / W, { alpha, mix } = window.Sims;
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h);
      g.save(); g.scale(k, k); g.lineCap = 'round';
      // Slower than the free stream leans to one color, faster to the other, equal stays gray.
      const gray = mix(c.ink, c.panel, 0.55), slow = c.accent2, fast = c.accent;
      const hue = (q) => (q > 1 ? mix(gray, fast, Math.min(1, (q - 1) / 0.95)) : mix(gray, slow, Math.min(1, (1 - q) / 0.6)));
      for (const p of s.ps) for (let i = 1; i < p.path.length; i++) {
        const a = p.path[i - 1], b = p.path[i];
        g.strokeStyle = alpha(hue(b[2]), (i / p.path.length) * 0.85); g.lineWidth = 0.34 + 0.14 * (i / p.path.length); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
      // The ball.
      const shade = g.createRadialGradient(CX - R * 0.4, CY - R * 0.45, R * 0.1, CX, CY, R * 1.05);
      shade.addColorStop(0, '#ffffff'); shade.addColorStop(0.62, '#e9ebee'); shade.addColorStop(1, '#a9aeb7');
      g.fillStyle = shade; g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.clip();
      const cs = Math.cos(s.turn), sn = Math.sin(s.turn);
      for (const [a, b, z] of DIMPLES) {
        if (z < 0.06) continue;
        const x = a * cs - b * sn, y = a * sn + b * cs, d = Math.hypot(x, y);
        g.save(); g.translate(CX + x * R * 0.985, CY + y * R * 0.985); g.rotate(Math.atan2(y, x)); g.scale(Math.max(0.16, Math.sqrt(1 - d * d)), 1);
        g.fillStyle = 'rgba(52,60,74,.20)'; g.beginPath(); g.arc(0, 0, R * 0.112, 0, TAU); g.fill();
        g.restore();
        g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.arc(CX + x * R * 0.985 + 0.18, CY + y * R * 0.985 + 0.2, R * 0.058 * Math.max(0.3, z), 0, TAU); g.fill();
      }
      g.restore();
      g.strokeStyle = alpha('#16181d', 0.35); g.lineWidth = 0.18; g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.stroke();
      // Which way it spins.
      const head = (x, y, a, z) => { g.beginPath(); g.moveTo(x + Math.cos(a) * z, y + Math.sin(a) * z); g.lineTo(x + Math.cos(a + 2.45) * z, y + Math.sin(a + 2.45) * z); g.lineTo(x + Math.cos(a - 2.45) * z, y + Math.sin(a - 2.45) * z); g.closePath(); g.fill(); };
      if (s.now > 0.02) {
        const span = 0.5 + s.now * 1.1, a0 = -Math.PI / 2 - span / 2, a1 = a0 + span, q = R * 0.62;
        g.strokeStyle = g.fillStyle = '#16181d'; g.lineWidth = 0.55; g.beginPath(); g.arc(CX, CY, q, a0, a1); g.stroke(); head(CX + Math.cos(a1) * q, CY + Math.sin(a1) * q, a1 + Math.PI / 2, 1.15);
      }
      // Lift.
      const up = s.now * 10.5;
      if (up > 0.8) {
        g.strokeStyle = g.fillStyle = c.ink; g.lineWidth = 0.8; g.beginPath(); g.moveTo(CX, CY - R - 0.8); g.lineTo(CX, CY - R - up); g.stroke(); head(CX, CY - R - up - 0.6, -Math.PI / 2, 1.7);
      }
      g.restore();
      const f = Math.max(12, Math.min(14, 1.9 * k));
      g.font = `600 ${f}px ${c.font}`; g.textBaseline = 'middle'; g.textAlign = 'left';
      const label = (t, x, y, col) => { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = alpha(c.panel, 0.9); g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
      if (up > 3) label('Lift', (CX + 2.6) * k, (CY - R - up * 0.72) * k, c.ink);
      if (k > 3.4) { label('Air moves faster here', 2 * k, 5.2 * k, c.ink); label('and slower here', 2 * k, 52 * k, c.ink); }
    },
    ui(el, s, api) {
      el.innerHTML = `
        <div class="sim-row"><label class="sim-lab" for="golf-rpm">Backspin</label><input id="golf-rpm" type="range" min="0" max="9000" step="500" value="${s.rpm}"><output class="sim-num"></output></div>
        <div class="sim-row"><button type="button" data-r="2000">Run 1: 2,000 rpm</button><button type="button" data-r="9000">Run 2: 9,000 rpm</button></div>`;
      const input = el.querySelector('input'), out = el.querySelector('output');
      const set = (r) => { s.rpm = r; input.value = r; out.textContent = `${r.toLocaleString('en-US')} rpm`; el.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.r === r)); };
      input.addEventListener('input', () => { set(+input.value); api.play(); });
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) { set(+b.dataset.r); api.play(); } });
      set(s.rpm);
    },
  });
})();
