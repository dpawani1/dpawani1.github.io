/* The kinetic wall, simulated.
   Patterns, pulse limits, stepping and palm timing are copied from github.com/dpawani1/Tecture-Actuator-Project:
   patterns.py, Final-Design.ino and palm_final.py. The geometry is a simplified drawing. */
(function () {
  // patterns.py
  const bit = (r, c) => 1 << (r * 3 + c);
  const mask = (...cells) => cells.reduce((m, [r, c]) => m | bit(r, c), 0);
  const col = (c) => mask([0, c], [1, c], [2, c]);
  const row = (r) => mask([r, 0], [r, 1], [r, 2]);
  const CENTER = mask([1, 1]);
  const CROSS = mask([1, 1], [0, 1], [1, 0], [1, 2], [2, 1]);
  const RING = 511 & ~CENTER;
  const PATTERNS = {
    ripple: [CENTER, CROSS, RING, 511, RING, CROSS, CENTER, 0],
    wave: [col(0), col(1), col(2), col(1)],
    checker: [mask([0, 0], [0, 2], [1, 1], [2, 0], [2, 2]), mask([0, 1], [1, 0], [1, 2], [2, 1])],
    snake: [[0, 0], [0, 1], [0, 2], [1, 2], [1, 1], [1, 0], [2, 0], [2, 1], [2, 2]].map((p) => mask(p)),
    rows: [row(0), row(1), row(2), row(1)],
    pulse: [511, 0],
  };
  const TOUR = [['ripple', 2], ['wave', 2], ['checker', 2], ['snake', 1], ['rows', 2], ['pulse', 1]];

  // Final-Design.ino
  const MIN_US = 1150, MAX_US = 1900, UPDATE_MS = 10;
  // palm_final.py
  const HOLD_DETECT_S = 1.0, ACTUATE_HOLD_S = 6.0;

  const TIME_SCALE = 3;      // shown faster than real life
  const FRAME_DELAY = 3.6;   // seconds between pattern frames, set in the control panel

  // Drawing, in millimeters. z = 0 is the top of the box.
  const PITCH = 150, HALF = 230, DEEP = 150;
  const POT_R = 52, POT_H = 76, POT_BASE = 0.74, HUB_R = 13, PETAL = 88, PETALS = 4;
  const Z_LOW = 2, TRAVEL = 95;

  // The real thing: light blue corners, green edges, a dark blue center, brown pots, black acrylic.
  const BLUE = '#86bff0', GREEN = '#8bd46c', CENTER_BLUE = '#2c62d6';
  const PETAL_COLORS = [BLUE, GREEN, BLUE, GREEN, CENTER_BLUE, GREEN, BLUE, GREEN, BLUE];
  const POT = '#81604f', ACRYLIC = '#17171b', RING_LIGHT = '#ffd98a';

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /** One 10 ms pass of the firmware's stepAllTowardTargets(). */
  function tick(s) {
    const step = Math.max(1, Math.trunc((s.speed * UPDATE_MS) / 1000));
    for (let i = 0; i < 9; i++) {
      if (s.now_us[i] < s.target_us[i]) s.now_us[i] = Math.min(s.target_us[i], s.now_us[i] + step);
      else if (s.now_us[i] > s.target_us[i]) s.now_us[i] = Math.max(s.target_us[i], s.now_us[i] - step);
    }
  }
  function send(s, m) {
    s.mask = m;
    for (let i = 0; i < 9; i++) s.target_us[i] = m & (1 << i) ? MAX_US : MIN_US;
  }

  const { mix, alpha } = window.Sims;

  /** 0 is deep shadow, 0.5 the petal's own color, 1 a highlight. */
  const tones = new Map();
  function tone(css, t) {
    const k = Math.round(clamp(t, 0, 1) * 48), key = css + k;
    if (!tones.has(key)) { const x = k / 48; tones.set(key, x < 0.5 ? mix(css, '#0b1a2b', (0.5 - x) * 1.05) : mix(css, '#ffffff', (x - 0.5) * 0.8)); }
    return tones.get(key);
  }

  const LIGHT = (() => { const v = [-0.45, 0.25, 0.86], n = Math.hypot(...v); return v.map((x) => x / n); })();

  function camera(w, h) {
    const yaw = -0.62, pitch = 0.66;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const s = Math.min(w / 700, h / 640);
    const ox = w / 2, oy = h / 2 - 14 * s;
    return {
      s, sp, cp, ox, oy, cy, sy,
      at(x, y, z) { const u = x * cy - y * sy, v = x * sy + y * cy; return [ox + u * s, oy + (v * sp - z * cp) * s, v * cp + z * sp]; },
      /** Which flower is under this pixel? Solves for the point on the plane of the pot rims. */
      cell(px, py) {
        const u = (px - ox) / s, v = ((py - oy) / s + POT_H * 1.2 * cp) / sp;
        const x = u * cy + v * sy, y = -u * sy + v * cy;
        const c = Math.round(x / PITCH) + 1, r = Math.round(y / PITCH) + 1;
        return c < 0 || c > 2 || r < 0 || r > 2 || Math.abs(x) > HALF || Math.abs(y) > HALF ? -1 : r * 3 + c;
      },
    };
  }

  const path = (g, pts, close = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };

  function box(g, cam) {
    const P = cam.at, H = HALF, D = -DEEP;
    const quad = (pts, fill) => { path(g, pts); g.fillStyle = fill; g.fill(); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.stroke(); };
    const shine = (p, q, from, to) => { const k = g.createLinearGradient(p[0], p[1], q[0], q[1]); k.addColorStop(0, from); k.addColorStop(1, to); return k; };
    // Shadow on the table.
    const s1 = P(-H, H, D), s2 = P(H, H, D), s3 = P(H, -H, D), s4 = P(-H, -H, D);
    path(g, [[s4[0] - 10 * cam.s, s4[1]], [s1[0], s1[1] + 14 * cam.s], [s2[0] + 26 * cam.s, s2[1] + 14 * cam.s], [s3[0] + 26 * cam.s, s3[1] + 6 * cam.s]]);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fill();
    quad([P(-H, -H, 0), P(-H, H, 0), P(-H, H, D), P(-H, -H, D)], shine(P(-H, -H, 0), P(-H, H, D), '#26262b', '#0d0d10'));
    quad([P(-H, H, 0), P(H, H, 0), P(H, H, D), P(-H, H, D)], shine(P(-H, H, 0), P(H, H, D), '#1d1d21', '#0b0b0d'));
    quad([P(-H, -H, 0), P(H, -H, 0), P(H, H, 0), P(-H, H, 0)], shine(P(-H, H, 0), P(H, -H, 0), '#2d2d33', ACRYLIC));
    // The depth camera on its printed mount.
    const f = (x, z) => P(x, H, z);
    path(g, [f(-24, -28), f(24, -28), f(24, -104), f(-24, -104)]); g.fillStyle = '#e9e6df'; g.fill();
    path(g, [f(-46, -58), f(46, -58), f(46, -88), f(-46, -88)]); g.fillStyle = '#3a3a40'; g.fill(); g.strokeStyle = '#8b8b93'; g.lineWidth = 0.8; g.stroke();
    for (const x of [-32, 0, 32]) { const q = f(x, -73); g.beginPath(); g.ellipse(q[0], q[1], 7.5 * cam.s, 8 * cam.s, 0, 0, 7); g.fillStyle = '#08080a'; g.fill(); g.strokeStyle = '#9a9aa2'; g.lineWidth = 0.7; g.stroke(); }
  }

  const XY = Array.from({ length: 9 }, (_, i) => [((i % 3) - 1) * PITCH, (Math.floor(i / 3) - 1) * PITCH]);
  let ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8];

  /** Petal angle from vertical. Inside the pot the rim holds the petals in; above it gravity opens them. */
  function openAngle(depth) {
    const free = 1.42;
    return depth <= 0 ? free : Math.min(free, Math.atan((POT_R - 4 - HUB_R) / depth));
  }

  function flower(g, cam, c, i, s) {
    const P = cam.at, [x, y] = XY[i];
    const lift = ((s.now_us[i] - MIN_US) / (MAX_US - MIN_US)) * TRAVEL;
    const z = Z_LOW + lift;                      // hinge height
    const theta = openAngle(POT_H - z);
    const R = POT_R * cam.s, ry = R * cam.sp;
    const rim = P(x, y, POT_H), base = P(x, y, 0);
    const petal = PETAL_COLORS[i], Rb = R * POT_BASE, ryb = ry * POT_BASE;

    // Pot: shadow, dark inside, then the front, which goes on after the petals.
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.beginPath(); g.ellipse(base[0] + 6 * cam.s, base[1] + 3 * cam.s, Rb * 1.18, ryb * 1.18, 0, 0, 7); g.fill();
    const body = () => {
      g.beginPath(); g.moveTo(rim[0] - R, rim[1]);
      g.ellipse(rim[0], rim[1], R, ry, 0, Math.PI, 0, true);
      g.lineTo(base[0] + Rb, base[1]);
      g.ellipse(base[0], base[1], Rb, ryb, 0, 0, Math.PI);
      g.closePath();
      const k = g.createLinearGradient(rim[0] - R, 0, rim[0] + R, 0);
      k.addColorStop(0, mix(POT, '#000000', 0.12)); k.addColorStop(0.3, mix(POT, '#ffffff', 0.2)); k.addColorStop(1, mix(POT, '#000000', 0.42));
      g.fillStyle = k; g.fill();
    };
    g.beginPath(); g.ellipse(rim[0], rim[1], R, ry, 0, 0, 7); g.fillStyle = mix(POT, '#000000', 0.62); g.fill();

    // Rod.
    const hub = P(x, y, z), foot = P(x, y, Math.min(POT_H - 20, z));
    g.strokeStyle = '#b9bcc2'; g.lineWidth = 8 * cam.s; g.lineCap = 'butt';
    if (z > POT_H - 20) { g.beginPath(); g.moveTo(foot[0], foot[1]); g.lineTo(hub[0], hub[1]); g.stroke(); }

    // Petals.
    const K = 8, petals = [];
    for (let p = 0; p < PETALS; p++) {
      const a = (p / PETALS) * Math.PI * 2 + 0.34 + ((i * 5) % 9) * 0.19, ca = Math.cos(a), sa = Math.sin(a);
      const mid = [], L = [], Rr = [];
      let r = HUB_R, zz = z;
      for (let k = 0; k <= K; k++) {
        const t = k / K, half = 21 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * Math.pow(t, 0.92))), 0.95);
        const ang = theta * (0.78 + 0.34 * t), cup = half * 0.24;
        if (k) { r += Math.sin(ang) * (PETAL / K); zz += Math.cos(ang) * (PETAL / K); }
        const up = Math.sin(ang) * cup, inn = -Math.cos(ang) * cup;
        mid.push([x + ca * r, y + sa * r, zz]);
        L.push([x + ca * (r + inn) - sa * half, y + sa * (r + inn) + ca * half, zz + up]);
        Rr.push([x + ca * (r + inn) + sa * half, y + sa * (r + inn) - ca * half, zz + up]);
      }
      const facing = -Math.cos(theta) * (ca * LIGHT[0] + sa * LIGHT[1]) + Math.sin(theta) * LIGHT[2];
      petals.push({ mid, L, R: Rr, facing, side: -sa * LIGHT[0] + ca * LIGHT[1], depth: P(x + ca * 40, y + sa * 40, z)[2] });
    }
    petals.sort((a, b) => a.depth - b.depth);

    const drawPetals = (from) => {
      for (const q of petals) {
        let k0 = 0;
        if (from) { k0 = q.mid.findIndex((m) => m[2] >= POT_H - 1); if (k0 < 0 || k0 >= K) continue; }
        const M = q.mid.slice(k0).map((m) => P(...m)), A = q.L.slice(k0).map((m) => P(...m)), B = q.R.slice(k0).map((m) => P(...m));
        const root = P(...q.mid[0]), tip = P(...q.mid[K]);
        for (const [edge, extra] of [[A, 0.2 * q.side], [B, -0.2 * q.side]]) {
          const lit = clamp(0.36 + 0.42 * q.facing + extra, 0, 1);
          const k = g.createLinearGradient(root[0], root[1], tip[0], tip[1]);
          k.addColorStop(0, tone(petal, lit - 0.34)); k.addColorStop(0.55, tone(petal, lit)); k.addColorStop(1, tone(petal, lit + 0.12));
          path(g, [...M, ...edge.slice().reverse()]);
          g.fillStyle = k; g.fill();
          g.strokeStyle = tone(petal, lit); g.lineWidth = 0.5; g.stroke();
        }
        path(g, [...A, ...B.slice().reverse()], false);
        g.strokeStyle = alpha(mix(petal, '#000000', 0.6), 0.35); g.lineWidth = Math.max(0.6, 1.1 * cam.s); g.stroke();
      }
      if (z > POT_H - 26) {
        // The star-shaped hinge in the middle.
        const top = (r, k) => P(x + Math.cos(k) * r, y + Math.sin(k) * r, z + 4);
        path(g, Array.from({ length: 16 }, (_, k) => top(k % 2 ? 11 : 19, (k / 16) * Math.PI * 2 + 0.34)));
        g.fillStyle = tone(petal, 0.4); g.fill(); g.strokeStyle = alpha(mix(petal, '#000000', 0.7), 0.6); g.lineWidth = 0.8; g.stroke();
      }
    };
    drawPetals(false);
    body();
    g.beginPath(); g.ellipse(rim[0], rim[1], R, ry, 0, 0, Math.PI); g.strokeStyle = mix(POT, '#ffffff', 0.38); g.lineWidth = Math.max(1, 2.6 * cam.s); g.stroke();
    drawPetals(true);

    // Palm tracking: the ring fills while the wall makes sure, then stays lit while it holds.
    if (s.hover === i || s.until[i] > s.t) {
      const f = s.until[i] > s.t ? 1 : clamp((s.t - s.since) / HOLD_DETECT_S, 0, 1);
      g.lineWidth = Math.max(2, 6 * cam.s); g.strokeStyle = RING_LIGHT;
      g.beginPath(); g.ellipse(base[0], base[1], R * 1.24, ry * 1.24, 0, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.stroke();
    }
  }

  window.Sims.add('wall', {
    ratio: 7 / 6.1,
    init: () => ({ t: 0, acc: 0, now_us: Array(9).fill(MIN_US), target_us: Array(9).fill(MIN_US), speed: 300, mask: 0, tour: 0, loops: 0, frame: -1, next: 0.6, only: null, hover: -1, since: 0, until: Array(9).fill(0), palmUntil: 0 }),
    step(s, dt) {
      dt *= TIME_SCALE; s.t += dt;
      const palm = s.t < s.palmUntil;
      if (palm) {
        if (s.hover >= 0 && s.t - s.since >= HOLD_DETECT_S) s.until[s.hover] = Math.max(s.until[s.hover], s.t + ACTUATE_HOLD_S);
        let m = 0; for (let i = 0; i < 9; i++) if (s.until[i] > s.t) m |= 1 << i;
        if (s.hover >= 0 || m) s.palmUntil = Math.max(s.palmUntil, s.t + 2.5);
        if (m !== s.mask) send(s, m);
        s.next = s.t;
      } else if (s.t >= s.next) {
        const [name, loops] = s.only ? [s.only, Infinity] : TOUR[s.tour];
        const frames = PATTERNS[name];
        if (++s.frame >= frames.length) { s.frame = 0; if (++s.loops >= loops) { s.loops = 0; s.tour = (s.tour + 1) % TOUR.length; } }
        const cur = PATTERNS[s.only || TOUR[s.tour][0]];
        send(s, cur[s.frame]); s.next = s.t + FRAME_DELAY;
      }
      s.acc += dt * 1000;
      while (s.acc >= UPDATE_MS) { tick(s); s.acc -= UPDATE_MS; }
      if (s.onmask) s.onmask(s, palm);
    },
    point(s, x, y, w, h) {
      const i = x === null ? -1 : camera(w, h).cell(x, y);
      if (i !== s.hover) { s.hover = i; s.since = s.t; }
      if (i >= 0) s.palmUntil = Math.max(s.palmUntil, s.t + 2.5);
    },
    draw(g, w, h, c, s) {
      const cam = camera(w, h);
      ORDER = XY.map((p, i) => [cam.at(p[0], p[1], 0)[2], i]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
      box(g, cam, c);
      for (const i of ORDER) flower(g, cam, c, i, s);
    },
    ui(el, s, api) {
      const names = { '': 'Tour', ripple: 'Ripple', wave: 'Wave', checker: 'Checker', snake: 'Snake', pulse: 'Pulse' };
      el.innerHTML = `
        <div class="sim-row" role="group" aria-label="Pattern">${Object.entries(names).map(([k, v]) => `<button type="button" data-p="${k}" aria-pressed="${k === ''}">${v}</button>`).join('')}</div>
        <div class="sim-row"><span class="sim-lab">Speed</span><span class="sim-row" role="group" aria-label="Speed">${[100, 200, 300].map((v) => `<button type="button" data-v="${v}" aria-pressed="${v === 300}">${v} µs/s</button>`).join('')}</span></div>
        <p class="sim-read">The Pi is sending <output>0</output>. Hold your pointer over a flower, or tap one, to be the palm.</p>`;
      const read = el.querySelector('output');
      s.onmask = () => { if (s.shown !== s.mask) { s.shown = s.mask; read.textContent = s.mask; } };
      s.onmask();
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        for (const o of b.parentElement.querySelectorAll('button')) o.setAttribute('aria-pressed', o === b);
        if ('p' in b.dataset) { s.only = b.dataset.p || null; s.frame = -1; s.loops = 0; s.tour = 0; s.next = s.t; s.palmUntil = 0; s.until.fill(0); } else s.speed = +b.dataset.v;
        api.play();
      });
    },
  });
  window.Sims.wallPatterns = PATTERNS;
})();
