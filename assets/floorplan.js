/* Drafts a small floor plan one element at a time, the way a pyautocad script does.
   Each plan is made up from random room sizes. None of them is a client drawing. */
(function () {
  const W = 100, H = 66;
  const T = 0.32, t = 0.16; // outer and inner wall thickness in meters

  /** A two-bedroom flat with random proportions. Walls are [x1, y1, x2, y2, thickness, [openings]]. */
  function make(rand, n) {
    const r = (a, b) => a + (b - a) * rand();
    const w = r(12.2, 14.2), d = r(7.4, 8.4), a = w * r(0.4, 0.46), hall = 1.25;
    const y1 = (d - hall) * r(0.47, 0.54), y2 = y1 + hall, b1 = a + (w - a) * r(0.58, 0.66), b2 = a + (w - a) * r(0.5, 0.58), k = d * r(0.36, 0.42);
    const door = (at, side, swing) => ({ at, len: 0.85, door: true, side, swing }), win = (at, len) => ({ at, len, win: true }), gap = (at, len) => ({ at, len });
    const walls = [
      [0, 0, w, 0, T, [win(a * 0.3, 1.9), win(a + (b1 - a) * 0.28, 1.6), win(b1 + (w - b1) * 0.33, 0.7)]],
      [w, 0, w, d, T, [win(y2 + (d - y2) * 0.25, 1.4)]],
      [0, d, w, d, T, [win(a * 0.2, 2.6), win(a + (b2 - a) * 0.28, 1.6)]],
      [0, 0, 0, d, T, [win(k * 0.32, 1.1), door(d - 1.5, 1, 1)]],
      [a, 0, a, d, t, [gap(y1 + 0.12, hall - 0.24)]],
      [a, y1, w, y1, t, [door(a + (b1 - a) * 0.12 + 0.2, -1, 1), door(b1 + 0.35, -1, 1)]],
      [a, y2, w, y2, t, [door(a + (b2 - a) * 0.12 + 0.2, 1, 1), door(b2 + 0.35, 1, 1)]],
      [b1, 0, b1, y1, t, []],
      [b2, y2, b2, d, t, []],
      [0, k, a, k, t, [gap(a * 0.42, a * 0.44)]],
    ];
    const rooms = [
      ['Kitchen', 0, 0, a, k], ['Living', 0, k, a, d], ['Bedroom', a, 0, b1, y1], ['Bath', b1, 0, w, y1], ['Bedroom', a, y2, b2, d], ['Study', b2, y2, w, d],
    ];
    const flipX = n % 2 === 1, flipY = n % 4 >= 2, parts = [];
    for (const q of walls) parts.push({ kind: 'wall', q, time: 0.16 + Math.hypot(q[2] - q[0], q[3] - q[1]) * 0.035 });
    for (const q of walls) for (const o of q[5]) if (o.win || o.door) parts.push({ kind: o.win ? 'win' : 'door', q, o, time: 0.17 });
    for (const q of rooms) parts.push({ kind: 'room', q, time: 0.14 });
    parts.push({ kind: 'dim', q: [0, w, 'x', [0, a, w]], time: 0.4 }, { kind: 'dim', q: [0, d, 'y', [0, y1, y2, d]], time: 0.4 });
    let at = 0; for (const p of parts) { p.at = at; at += p.time; }
    return { w, d, flipX, flipY, parts, total: at };
  }
  const mm = (v) => Math.round(v * 20) * 50;

  window.Sims.add('floorplan', {
    ratio: W / H,
    init() { let a = 23; const rand = () => ((a = (a * 16807) % 2147483647) / 2147483647); return { t: 0, n: 0, rand, plan: make(rand, 0) }; },
    step(s, dt) {
      s.t += dt; if (s.t > s.plan.total + 4.5) { s.t = 0; s.n++; s.plan = make(s.rand, s.n); }
    },
    draw(g, w, h, c, s) {
      const { alpha, mix } = window.Sims, p = s.plan, f = Math.max(10.5, Math.min(13, w / 48)), bar = f * 2.5;
      const m = Math.max(26, w * 0.075), k = Math.min((w - m * 1.7) / p.w, (h - bar - m * 1.6) / p.d), ox = (w - p.w * k) / 2 + m * 0.18, oy = (h - bar - p.d * k) / 2 + m * 0.2;
      const X = (x) => ox + (p.flipX ? p.w - x : x) * k, Y = (y) => oy + (p.flipY ? p.d - y : y) * k;
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h);
      g.fillStyle = alpha(c.ink, 0.13); const cell = k; for (let x = ox % cell; x < w; x += cell) for (let y = oy % cell; y < h - bar; y += cell) g.fillRect(Math.round(x), Math.round(y), 1, 1);
      let now = null;
      const box = (x1, y1, x2, y2) => g.fillRect(Math.min(X(x1), X(x2)), Math.min(Y(y1), Y(y2)), Math.abs(X(x2) - X(x1)), Math.abs(Y(y2) - Y(y1)));
      g.lineCap = 'butt';
      for (const e of p.parts) {
        const u = Math.min(1, (s.t - e.at) / e.time); if (u <= 0) break;
        if (u < 1 || e === p.parts[p.parts.length - 1]) now = e;
        const [x1, y1, x2, y2, th, holes] = e.q;
        const flat = y1 === y2;
        if (e.kind === 'wall') {
          const len = flat ? x2 - x1 : y2 - y1, end = len * u, from = flat ? x1 : y1; let a = -th / 2;
          g.fillStyle = c.ink;
          const piece = (a0, b0) => { if (b0 > a0) flat ? box(x1 + a0, y1 - th / 2, x1 + b0, y1 + th / 2) : box(x1 - th / 2, y1 + a0, x1 + th / 2, y1 + b0); };
          for (const o of [...holes].sort((q, z) => q.at - z.at)) { const at = o.at - (from || 0); piece(a, Math.min(end, at)); a = at + o.len; if (a > end) break; }
          piece(a, u < 1 ? end : len + th / 2);
        } else if (e.kind === 'win') {
          const o = e.o, L = o.len * u; g.strokeStyle = c.accent2; g.lineWidth = 1.4;
          for (const q of [-0.5, 0, 0.5]) { g.beginPath(); if (flat) { g.moveTo(X(o.at), Y(y1 + q * th)); g.lineTo(X(o.at + L), Y(y1 + q * th)); } else { g.moveTo(X(x1 + q * th), Y(o.at)); g.lineTo(X(x1 + q * th), Y(o.at + L)); } g.stroke(); }
        } else if (e.kind === 'door') {
          const o = e.o, L = o.len; g.strokeStyle = c.accent; g.lineWidth = 1.5;
          const hx = flat ? o.at : x1, hy = flat ? y1 : o.at; // hinge
          g.beginPath(); g.moveTo(X(hx), Y(hy)); flat ? g.lineTo(X(hx), Y(hy + o.side * L)) : g.lineTo(X(hx + o.side * L), Y(hy)); g.stroke();
          g.lineWidth = 1; g.beginPath();
          for (let i = 0; i <= 14 * u; i++) { const q = (i / 14) * (Math.PI / 2), along = Math.sin(q) * L, out = Math.cos(q) * L * o.side; const px = flat ? hx + along : hx + out, py = flat ? hy + out : hy + along; i ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py)); }
          g.stroke();
        } else if (e.kind === 'room') {
          const [name, a, b, a2, b2] = e.q, cx = (X(a) + X(a2)) / 2, cy = (Y(b) + Y(b2)) / 2;
          g.globalAlpha = u; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c.ink; g.font = `600 ${f}px ${c.font}`; g.fillText(name, cx, cy - f * 0.6);
          g.fillStyle = c.soft; g.font = `400 ${f - 1}px ${c.font}`; g.fillText(`${((a2 - a) * (b2 - b)).toFixed(1)} m²`, cx, cy + f * 0.65); g.globalAlpha = 1;
        } else {
          const [a, b, axis, stops] = e.q, gap = m * 0.52; g.strokeStyle = alpha(c.ink, 0.55); g.fillStyle = c.soft; g.lineWidth = 1; g.font = `400 ${f - 1}px ${c.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          const base = axis === 'x' ? oy - gap : ox - gap, at = (v) => (axis === 'x' ? X(v) : Y(v)), line = (q0, r0, q1, r1) => { g.beginPath(); axis === 'x' ? (g.moveTo(q0, r0), g.lineTo(q1, r1)) : (g.moveTo(r0, q0), g.lineTo(r1, q1)); g.stroke(); };
          line(at(a), base, at(a) + (at(b) - at(a)) * u, base);
          for (const v of stops) if ((v - a) / (b - a) <= u) { line(at(v) - 3.5, base + 3.5, at(v) + 3.5, base - 3.5); line(at(v), base - 4, at(v), base + gap * 0.55); }
          for (let i = 1; i < stops.length; i++) if ((stops[i] - a) / (b - a) <= u) {
            const mid = (at(stops[i - 1]) + at(stops[i])) / 2, txt = String(mm(stops[i] - stops[i - 1]));
            g.save(); axis === 'x' ? g.translate(mid, base - f * 0.75) : (g.translate(base - f * 0.75, mid), g.rotate(-Math.PI / 2)); if (Math.abs(at(stops[i]) - at(stops[i - 1])) > g.measureText(txt).width + 6) g.fillText(txt, 0, 0); g.restore();
          }
        }
      }
      // The call that drew the latest piece.
      const e = now || p.parts[0], pt = (x, y) => `APoint(${mm(x)}, ${mm(y)})`; let code;
      if (e.kind === 'wall') code = `acad.model.AddLine(${pt(e.q[0], e.q[1])}, ${pt(e.q[2], e.q[3])})`;
      else if (e.kind === 'win') code = `acad.model.AddLine(${e.q[1] === e.q[3] ? `${pt(e.o.at, e.q[1])}, ${pt(e.o.at + e.o.len, e.q[1])}` : `${pt(e.q[0], e.o.at)}, ${pt(e.q[0], e.o.at + e.o.len)}`})`;
      else if (e.kind === 'door') code = `acad.model.AddArc(${e.q[1] === e.q[3] ? pt(e.o.at, e.q[1]) : pt(e.q[0], e.o.at)}, ${mm(e.o.len)}, 0, pi / 2)`;
      else if (e.kind === 'room') code = `acad.model.AddText("${e.q[0]}", ${pt((e.q[1] + e.q[3]) / 2, (e.q[2] + e.q[4]) / 2)}, 250)`;
      else code = `acad.model.AddDimAligned(${e.q[2] === 'x' ? `${pt(0, 0)}, ${pt(e.q[1], 0)}` : `${pt(0, 0)}, ${pt(0, e.q[1])}`}, ...)`;
      g.fillStyle = c.dark ? '#000000' : '#16181d'; g.fillRect(0, h - bar, w, bar);
      g.fillStyle = '#eceef2'; g.font = `400 ${f}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(code, 12, h - bar / 2 + 0.5, w - 58);
    },
  });
})();
