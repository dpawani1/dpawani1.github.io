/* A spreadsheet of grades going into a gradebook, row by row. The students and scores are made up. */
(function () {
  const ROWS = [[9, 10, 8], [7, 9, 10], [10, 10, 9], [8, 7, 9], [10, 8, 10], [6, 9, 8]], N = ROWS.length;
  window.Sims.add('grades', {
    ratio: 2.1,
    narrow: 1.75,
    init: () => ({ t: 0 }),
    step(s, dt) { s.t = s.t + dt > N * 0.62 + 4 ? 0 : s.t + dt; },
    draw(g, w, h, c, s) {
      const { alpha, mix } = window.Sims, f = Math.max(10.5, Math.min(14, w / 44)), pad = w * 0.045, sheet = w * 0.36, top = h * 0.12;
      const rh = (h - top - Math.max(44, h * 0.1)) / (N + 1); // the pause button sits below the tables
      const name = sheet < f * 13 ? 'ID' : 'Student';
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
      const L = pad, R = w - pad - sheet;
      const table = (x, title, filled) => {
        g.fillStyle = c.bg; g.strokeStyle = c.line; g.lineWidth = 1; g.beginPath(); g.roundRect(x, top, sheet, rh * (N + 1), 5); g.fill(); g.stroke();
        g.textAlign = 'left'; g.font = `600 ${f}px ${c.font}`; g.fillStyle = c.ink; g.fillText(title, x + 10, top + rh / 2);
        for (let i = 0; i < N; i++) {
          const y = top + rh * (i + 1); g.strokeStyle = c.line; g.beginPath(); g.moveTo(x, Math.round(y) + 0.5); g.lineTo(x + sheet, Math.round(y) + 0.5); g.stroke();
          g.fillStyle = c.soft; g.font = `400 ${f - 0.5}px ${c.font}`; g.textAlign = 'left'; g.fillText(`${name} ${i + 1}`, x + 10, y + rh / 2);
          const u = filled(i); if (u > 0) { g.globalAlpha = u; g.fillStyle = c.ink; g.textAlign = 'right'; ROWS[i].forEach((v, j) => g.fillText(v, x + sheet - 12 - (2 - j) * f * 2.1, y + rh / 2)); g.globalAlpha = 1; }
        }
      };
      const when = (i) => 0.5 + i * 0.62;
      table(L, 'grades.csv', () => 1);
      table(R, 'Canvas', (i) => Math.max(0, Math.min(1, (s.t - when(i) - 0.75) / 0.2)));
      for (let i = 0; i < N; i++) {
        const u = (s.t - when(i)) / 0.8; if (u <= 0 || u >= 1) continue;
        const q = u * u * (3 - 2 * u), x0 = L + sheet - f * 6.4, x = x0 + (R - L) * q, y = top + rh * (i + 1.5) - Math.sin(Math.PI * q) * rh * 0.35;
        g.fillStyle = c.accent; g.beginPath(); g.roundRect(x, y - rh * 0.36, f * 6.2, rh * 0.72, 4); g.fill();
        g.fillStyle = '#ffffff'; g.font = `600 ${f - 0.5}px ${c.font}`; g.textAlign = 'right'; ROWS[i].forEach((v, j) => g.fillText(v, x + f * 5.7 - (2 - j) * f * 2.05, y + 0.5));
      }
      const done = Math.max(0, Math.min(N, Math.floor((s.t - 0.5 - 0.8) / 0.62) + 1)), mx = (L + sheet + R) / 2;
      g.fillStyle = done === N ? c.ink : c.soft; g.font = `600 ${f}px ${c.font}`; g.textAlign = 'center'; g.fillText(`${done} of ${N}`, mx, top + rh * 0.5);
      g.strokeStyle = alpha(c.ink, 0.3); g.lineWidth = 1.5; const ax = mx - f * 1.6, ay = top + rh * 1.35; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + f * 3.2, ay); g.moveTo(ax + f * 2.6, ay - f * 0.45); g.lineTo(ax + f * 3.2, ay); g.lineTo(ax + f * 2.6, ay + f * 0.45); g.stroke();
    },
  });
})();
