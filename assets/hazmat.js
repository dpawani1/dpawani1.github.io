/* A small car that finds hazmat signs, steers to each one with a PID loop and logs it.
   A top-down illustration of the idea. The car, course and gains are made up. */
(function () {
  const W = 100, H = 62, FOV = 0.6, RANGE = 52, WHEELBASE = 7;
  const COURSES = [
    [[82, 13, 0], [88, 47, 1], [47, 53, 2], [18, 12, 3]],
    [[50, 10, 1], [89, 30, 3], [58, 54, 0], [14, 44, 2]],
    [[86, 50, 2], [70, 11, 3], [36, 9, 0], [12, 40, 1]],
  ];
  // Fill, ink, class number, name.
  const SIGNS = [['#d5342b', '#ffffff', '3', 'flammable'], ['#f3c613', '#16181d', '5', 'oxidizer'], ['#ffffff', '#16181d', '8', 'corrosive'], ['#2f8a4c', '#ffffff', '2', 'gas']];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  const begin = (s) => { s.signs = COURSES[s.course % COURSES.length].map(([x, y, k]) => ({ x, y, k, logged: 0 })); s.course++; };

  window.Sims.add('hazmat', {
    ratio: W / H,
    init() { const s = { t: 0, x: 24, y: 36, a: -0.2, steer: 0, v: 0, mode: 'drive', wait: 0, trail: [], lag: [], i: 0, d: 0, last: 0, P: 2.2, D: 0.45, course: 0, count: 0 }; begin(s); return s; },
    step(s, dt) {
      s.t += dt;
      const open = s.signs.filter((q) => !q.logged);
      let goal = s.goal && !s.goal.logged ? s.goal : null;
      if (!goal && open.length) goal = s.goal = open.reduce((a, b) => (Math.hypot(a.x - s.x, a.y - s.y) < Math.hypot(b.x - s.x, b.y - s.y) ? a : b));
      let want = 0, speed = 0; s.seen = null;
      if (s.mode === 'stop') {
        if ((s.wait -= dt) <= 0) { if (open.length) { s.mode = 'back'; s.wait = 0.95; } else { s.mode = 'back'; s.wait = 0.8; begin(s); s.goal = null; s.count = 0; } }
      } else if (goal) {
        const dx = goal.x - s.x, dy = goal.y - s.y, dist = Math.hypot(dx, dy), err = wrap(Math.atan2(dy, dx) - s.a);
        if (s.mode === 'back') {
          speed = -17; want = clamp(-err * 1.4, -0.55, 0.55);
          if ((s.wait -= dt) <= 0) { s.mode = 'drive'; s.i = 0; s.lag = []; }
        } else {
          const inView = Math.abs(err) < FOV && dist < RANGE;
          // The camera's answer arrives a moment late, which is what makes tuning matter.
          s.lag.push(err); const late = s.lag.length > 9 ? s.lag.shift() : s.lag[0];
          if (inView) {
            s.seen = goal; s.i = clamp(s.i + late * dt, -0.5, 0.5);
            const slope = (late - s.last) / dt; s.d += (slope - s.d) * Math.min(1, dt * 14);
            want = clamp(s.P * late + 0.15 * s.i + s.D * s.d, -0.6, 0.6); speed = 20;
          } else { want = clamp(err * 1.2, -0.6, 0.6); speed = 13; }
          s.last = late;
          if (dist < 10.5) { goal.logged = s.t; s.count++; s.mode = 'stop'; s.wait = 0.9; }
        }
      }
      s.steer += (want - s.steer) * Math.min(1, dt / 0.13);
      s.v += (speed - s.v) * Math.min(1, dt * 5);
      s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt; s.a = wrap(s.a + (s.v / WHEELBASE) * Math.tan(s.steer) * dt);
      s.x = clamp(s.x, 6, W - 6); s.y = clamp(s.y, 6, H - 6);
      const p = s.trail[s.trail.length - 1];
      if (!p || Math.hypot(p[0] - s.x, p[1] - s.y) > 0.7) { s.trail.push([s.x, s.y]); if (s.trail.length > 260) s.trail.shift(); }
      if (s.report) s.report(s);
    },
    draw(g, w, h, c, s) {
      const k = w / W, { alpha } = window.Sims;
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h);
      g.strokeStyle = alpha(c.ink, 0.07); g.lineWidth = 1; g.beginPath();
      for (let x = 10; x < W; x += 10) { g.moveTo(Math.round(x * k) + 0.5, 0); g.lineTo(Math.round(x * k) + 0.5, h); }
      for (let y = 10; y < H; y += 10) { g.moveTo(0, Math.round(y * k) + 0.5); g.lineTo(w, Math.round(y * k) + 0.5); }
      g.stroke();
      // Where it has been.
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, 0.55 * k);
      for (let i = 1; i < s.trail.length; i++) { g.strokeStyle = alpha(c.accent, (i / s.trail.length) * 0.75); g.beginPath(); g.moveTo(s.trail[i - 1][0] * k, s.trail[i - 1][1] * k); g.lineTo(s.trail[i][0] * k, s.trail[i][1] * k); g.stroke(); }
      // What the camera can see.
      const fx = (s.x + Math.cos(s.a) * 4.6) * k, fy = (s.y + Math.sin(s.a) * 4.6) * k, r = RANGE * 0.72 * k;
      const cone = g.createRadialGradient(fx, fy, 0, fx, fy, r);
      cone.addColorStop(0, alpha(c.accent2, 0.30)); cone.addColorStop(1, alpha(c.accent2, 0));
      g.fillStyle = cone; g.beginPath(); g.moveTo(fx, fy); g.arc(fx, fy, r, s.a - FOV, s.a + FOV); g.closePath(); g.fill();
      // Signs.
      const px = Math.max(11, 3.1 * k);
      for (const q of s.signs) {
        const [fill, ink, cls, name] = SIGNS[q.k], x = q.x * k, y = q.y * k;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
        g.fillStyle = fill; g.strokeStyle = c.dark ? '#000' : c.ink; g.lineWidth = 1; const a = px * 1.5;
        g.beginPath(); g.rect(-a / 2, -a / 2, a, a); g.fill(); g.stroke();
        g.strokeStyle = ink; g.globalAlpha = 0.7; g.strokeRect(-a / 2 + 2.5, -a / 2 + 2.5, a - 5, a - 5); g.restore();
        g.fillStyle = ink; g.font = `700 ${Math.round(px * 0.95)}px ${c.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(cls, x, y + 0.5);
        const f = Math.max(11, Math.min(13, 1.9 * k));
        if (s.seen === q) {
          const b = px * 1.45; g.strokeStyle = c.accent2; g.lineWidth = 2; const l = b * 0.5;
          for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x + i * b, y + j * (b - l)); g.lineTo(x + i * b, y + j * b); g.lineTo(x + i * (b - l), y + j * b); g.stroke(); }
          g.font = `600 ${f}px ${c.font}`; g.fillStyle = c.ink; g.textAlign = x > w * 0.8 ? 'right' : x < w * 0.2 ? 'left' : 'center';
          g.fillText(name, x + (x > w * 0.8 ? b : x < w * 0.2 ? -b : 0), y > h * 0.7 ? y - b - f * 0.8 : y + b + f * 0.9);
        } else if (q.logged) {
          const cx = x + px * 1.05, cy = y - px * 1.05, rr = px * 0.62;
          g.fillStyle = c.ink; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill();
          g.strokeStyle = c.panel; g.lineWidth = Math.max(1.6, rr * 0.28); g.beginPath(); g.moveTo(cx - rr * 0.42, cy + rr * 0.04); g.lineTo(cx - rr * 0.08, cy + rr * 0.38); g.lineTo(cx + rr * 0.46, cy - rr * 0.34); g.stroke();
        }
      }
      // The car.
      g.save(); g.translate(s.x * k, s.y * k); g.rotate(s.a); g.scale(k, k);
      const tire = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c.dark ? '#000' : '#15161a'; g.beginPath(); g.roundRect(-1.35, -0.65, 2.7, 1.3, 0.35); g.fill(); g.restore(); };
      tire(-3, -2.75, 0); tire(-3, 2.75, 0); tire(3, -2.75, s.steer); tire(3, 2.75, s.steer);
      g.fillStyle = c.ink; g.beginPath(); g.roundRect(-4.9, -2.15, 9.8, 4.3, 1); g.fill();
      g.fillStyle = c.bg; g.beginPath(); g.roundRect(-3.7, -1.35, 4.6, 2.7, 0.4); g.fill();
      g.fillStyle = c.accent2; g.beginPath(); g.roundRect(3.2, -1.3, 1.3, 2.6, 0.4); g.fill();
      g.restore();
    },
    ui(el, s, api) {
      el.innerHTML = `
        <div class="sim-row"><label class="sim-lab" for="hz-p">Turn harder (P)</label><input id="hz-p" type="range" min="0.6" max="7" step="0.1" value="${s.P}"></div>
        <div class="sim-row"><label class="sim-lab" for="hz-d">Settle faster (D)</label><input id="hz-d" type="range" min="0" max="1" step="0.05" value="${s.D}"></div>
        <p class="sim-read">Logged <output>0</output> of 4. Try a high P with no D to see why tuning matters.</p>`;
      el.querySelector('#hz-p').addEventListener('input', (e) => { s.P = +e.target.value; api.play(); });
      el.querySelector('#hz-d').addEventListener('input', (e) => { s.D = +e.target.value; api.play(); });
      const out = el.querySelector('output'); s.report = () => { if (s.told !== s.count) { s.told = s.count; out.textContent = s.count; } };
      s.report();
    },
  });
})();
