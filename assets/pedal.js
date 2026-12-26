/* A floor pedal pushes a rod, the rod turns a rocker, and the rocker squeezes a spring that brings the pedal back.
   The geometry is made up to show the idea. It isn't the solar car's. */
(function () {
  const W = 100, H = 60;
  const P0 = [72, 51], LEN = 34, ROD_AT = 0.44, REST = -1.16, TRAVEL = 0.46; // pedal pivot, arm, where the rod attaches, angles in radians
  const Q0 = [34, 43], A = 11.5, B = 12.5, BEND = 1.62; // rocker pivot, its two arms and the angle between them
  const ANCHOR = [15.6, 50.4];
  const at = (o, r, a) => [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r];
  const rodEnd = (p) => at(P0, LEN * ROD_AT, REST - p * TRAVEL);
  const startAngle = -1.2, ROD = Math.hypot(...[0, 1].map((i) => rodEnd(0)[i] - at(Q0, A, startAngle)[i]));
  /** Where the rocker has to be for the rod to reach. Two circles cross, and we keep the upper point. */
  function rocker(p) {
    const e = rodEnd(p), dx = e[0] - Q0[0], dy = e[1] - Q0[1], d = Math.hypot(dx, dy);
    const cos = Math.max(-1, Math.min(1, (A * A + d * d - ROD * ROD) / (2 * A * d)));
    return Math.atan2(dy, dx) - Math.acos(cos);
  }
  const springEnd = (p) => at(Q0, B, rocker(p) - BEND + 0.42);
  const springLen = (p) => Math.hypot(springEnd(p)[0] - ANCHOR[0], springEnd(p)[1] - ANCHOR[1]);
  // Force at the foot for each bit of travel: spring force times how fast the spring shortens.
  const L0 = springLen(0) + 2.2;
  const force = (p) => { const e = 0.01, l = springLen(p); return (L0 - l) * -(springLen(p + e) - springLen(p - e)) / (2 * e); };
  const CURVE = Array.from({ length: 41 }, (_, i) => force(i / 40)), TOP = Math.max(...CURVE);

  window.Sims.add('pedal', {
    ratio: W / H,
    init: () => ({ t: 0, p: 0, v: 0, hand: null }),
    step(s, dt) {
      s.t += dt;
      const u = s.t % 4.2, ease = (x) => x * x * (3 - 2 * x);
      const goal = s.hand != null ? s.hand : u < 0.5 ? 0 : u < 1.5 ? ease((u - 0.5) / 1) : u < 2.1 ? 1 : 0;
      // A foot is steady. The spring return is quicker and settles.
      const back = goal < s.p, k = back ? 130 : 260, damp = back ? 15 : 32;
      s.v += ((goal - s.p) * k - s.v * damp) * dt; s.p = Math.max(-0.02, Math.min(1.02, s.p + s.v * dt));
    },
    point(s, x, y, w) { s.hand = x == null ? null : Math.max(0, Math.min(1, (0.93 - x / w) / 0.42)); if (x == null) s.t = 2.1; },
    draw(g, w, h, c, s) {
      const k = w / W, { alpha, mix } = window.Sims;
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h);
      g.save(); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
      const metal = mix(c.ink, c.panel, 0.32), pale = mix(c.ink, c.panel, 0.72), dark = c.ink;
      const line = (a, b, wd, col) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
      const disc = (p, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(p[0], p[1], r, 0, 7); g.fill(); };
      const pin = (p, r = 1.5) => { disc(p, r, dark); disc(p, r * 0.45, c.panel); };
      // Chassis.
      g.strokeStyle = alpha(c.ink, 0.22); g.lineWidth = 0.35;
      for (let x = 3; x < W; x += 3) { g.beginPath(); g.moveTo(x + 2, 55.6); g.lineTo(x, 58.2); g.stroke(); }
      line([2, 55], [98, 55], 1.1, dark);
      const bracket = (p, half) => { g.fillStyle = pale; g.beginPath(); g.moveTo(p[0] - half, 54.6); g.lineTo(p[0] - 1.9, p[1]); g.arc(p[0], p[1], 1.9, Math.PI, 0); g.lineTo(p[0] + half, 54.6); g.closePath(); g.fill(); };
      bracket(P0, 5); bracket(Q0, 6); bracket(ANCHOR, 4.4);
      const a = rocker(s.p), rodA = at(Q0, A, a), se = springEnd(s.p), re = rodEnd(s.p), ang = REST - s.p * TRAVEL, tip = at(P0, LEN, ang);
      // The spring, on a rod between two seats.
      const dir = Math.atan2(se[1] - ANCHOR[1], se[0] - ANCHOR[0]), len = springLen(s.p), n = 6, from = 2.6, to = len - 2.6;
      line(ANCHOR, se, 0.9, metal);
      g.save(); g.translate(...ANCHOR); g.rotate(dir);
      g.strokeStyle = mix(c.accent, c.panel, 0.35); g.lineWidth = 0.75; g.beginPath();
      for (let i = 0; i < n; i++) { const x = from + ((to - from) * (i + 0.5)) / n; g.moveTo(x - 0.35, 3); g.lineTo(x + 0.35 + (to - from) / n / 2 - 0.35, -3); } g.stroke();
      g.strokeStyle = c.accent; g.lineWidth = 1.05; g.beginPath();
      for (let i = 0; i <= n; i++) { const x = from + ((to - from) * i) / n; g.moveTo(x, -3); g.lineTo(Math.min(to, x + (to - from) / n / 2), 3); } g.stroke();
      g.fillStyle = dark; g.fillRect(from - 1.1, -3.7, 1.1, 7.4); g.fillRect(to, -3.7, 1.1, 7.4); g.restore();
      // Rocker.
      g.fillStyle = metal; g.strokeStyle = metal; g.lineWidth = 3.6; g.beginPath(); g.moveTo(...rodA); g.lineTo(...se); g.lineTo(...Q0); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = c.panel; const m = [(rodA[0] + se[0] + Q0[0]) / 3, (rodA[1] + se[1] + Q0[1]) / 3]; g.beginPath(); g.arc(m[0], m[1], 1.9, 0, 7); g.fill();
      // Push rod.
      line(rodA, re, 1.7, dark); line(rodA, re, 0.6, pale);
      // Pedal.
      line(P0, tip, 3.4, dark); line(at(P0, 5, ang), at(P0, LEN - 5, ang), 1.1, pale);
      g.save(); g.translate(...tip); g.rotate(ang + Math.PI / 2 + 0.06);
      g.fillStyle = c.accent2; g.beginPath(); g.roundRect(0.6, -5.8, 2.7, 11.6, 0.9); g.fill();
      g.strokeStyle = alpha('#ffffff', 0.55); g.lineWidth = 0.4; for (let y = -4.4; y <= 4.5; y += 1.76) { g.beginPath(); g.moveTo(3.3, y); g.lineTo(2.2, y); g.stroke(); }
      g.restore();
      for (const p of [P0, Q0, rodA, se, re, ANCHOR]) pin(p, p === P0 || p === Q0 ? 1.8 : 1.35);
      // The foot's push.
      if (goalOf(s) > 0.02) {
        const push = 4 + 5 * s.p, n2 = ang + Math.PI / 2, q = at(tip, 5.4, n2), z = at(q, push, n2);
        g.globalAlpha = Math.min(1, s.p * 5); line(z, at(q, 1, n2), 1.1, c.ink); g.fillStyle = c.ink; g.beginPath(); g.moveTo(...at(q, -0.9, n2)); g.lineTo(...at(at(q, 1.7, n2), 1.5, n2 + Math.PI / 2)); g.lineTo(...at(at(q, 1.7, n2), 1.5, n2 - Math.PI / 2)); g.closePath(); g.fill(); g.globalAlpha = 1;
      }
      g.restore();
      // Force against travel, straight from the linkage above.
      const f = Math.max(11, Math.min(13, w / 46)), gx = w * 0.06, gy = h * 0.1, gw = w * 0.27, gh = h * 0.3;
      if (w > 380) {
        g.strokeStyle = alpha(c.ink, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(gx + 0.5, gy); g.lineTo(gx + 0.5, gy + gh + 0.5); g.lineTo(gx + gw, gy + gh + 0.5); g.stroke();
        const X = (p) => gx + gw * p, Y = (v) => gy + gh - (v / TOP) * gh * 0.92;
        g.strokeStyle = alpha(c.accent, 0.35); g.lineWidth = 2; g.beginPath(); CURVE.forEach((v, i) => (i ? g.lineTo(X(i / 40), Y(v)) : g.moveTo(X(0), Y(v)))); g.stroke();
        const p = Math.max(0, Math.min(1, s.p)); g.strokeStyle = c.accent; g.beginPath(); for (let i = 0; i <= 40 * p; i++) (i ? g.lineTo(X(i / 40), Y(CURVE[i])) : g.moveTo(X(0), Y(CURVE[0]))); g.lineTo(X(p), Y(force(p))); g.stroke();
        g.fillStyle = c.panel; g.beginPath(); g.arc(X(p), Y(force(p)), 6, 0, 7); g.fill(); g.fillStyle = c.accent; g.beginPath(); g.arc(X(p), Y(force(p)), 4, 0, 7); g.fill();
        g.fillStyle = c.soft; g.font = `400 ${f}px ${c.font}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText('Force at the foot', gx + 7, gy + f * 0.85); g.textAlign = 'right'; g.fillText('Pedal travel', gx + gw, gy + gh + f * 1.45);
      }
    },
  });
  function goalOf(s) { return s.p; }
})();
