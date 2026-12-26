/* A week of tasks on a calendar. Finishing one adds its points to a person's total. The people, tasks and points are made up. */
(function () {
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  // Day, row, days long, person, points, when it gets finished.
  const TASKS = [[0, 0, 2, 0, 3, 1.5], [0, 1, 1, 1, 2, 0.9], [1, 2, 2, 2, 5, 2.9], [1, 1, 1, 0, 1, 2.1], [2, 0, 1, 1, 2, 2.6], [2, 1, 2, 1, 5, 4.0], [3, 0, 2, 2, 3, 4.6], [3, 2, 1, 0, 2, 3.6], [4, 1, 1, 0, 5, 5.1], [4, 2, 1, 1, 1, 5.4], [0, 2, 1, 2, 2, 1.2]];
  const PEOPLE = ['Person A', 'Person B', 'Person C'], END = 5.8, MAX = 12;
  window.Sims.add('points', {
    ratio: 2.1,
    narrow: 1.75,
    init: () => ({ t: 0 }),
    step(s, dt) { s.t = s.t + dt > END + 3.2 ? 0 : s.t + dt; },
    draw(g, w, h, c, s) {
      const { alpha, mix } = window.Sims, f = Math.max(10, Math.min(14, w / 46)), pad = w * 0.035, gw = w * 0.6, cw = gw / 5, top = h * 0.17, rh = h * 0.165, tones = [c.accent, c.accent2, mix(c.ink, c.panel, 0.35)];
      g.fillStyle = c.panel; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
      const now = Math.min(END, s.t);
      g.fillStyle = c.bg; g.strokeStyle = c.line; g.lineWidth = 1; g.beginPath(); g.roundRect(pad, h * 0.07, gw, h * 0.86, 5); g.fill(); g.stroke();
      DAYS.forEach((d, i) => {
        const x = pad + cw * i; if (i) { g.beginPath(); g.moveTo(Math.round(x) + 0.5, h * 0.07); g.lineTo(Math.round(x) + 0.5, h * 0.93); g.stroke(); }
        g.fillStyle = c.soft; g.font = `600 ${f}px ${c.font}`; g.textAlign = 'center'; g.fillText(d, x + cw / 2, h * 0.125);
      });
      const sum = [0, 0, 0];
      for (const [d, r, len, who, pts, at] of TASKS) {
        const u = Math.max(0, Math.min(1, (now - at) / 0.35)); sum[who] += pts * u;
        const x = pad + cw * d + 4, y = top + (rh + h * 0.075) * r + h * 0.03, bw = cw * len - 8, col = tones[who];
        g.fillStyle = alpha(col, 0.16 + 0.84 * u); g.beginPath(); g.roundRect(x, y, bw, rh, 4); g.fill();
        if (u < 1) { g.strokeStyle = alpha(col, 0.7); g.lineWidth = 1; g.stroke(); }
        g.fillStyle = u > 0.5 ? '#ffffff' : c.ink; g.font = `600 ${f}px ${c.font}`; g.textAlign = 'left'; g.fillText(`+${pts}`, x + 7, y + rh / 2);
        if (u > 0.5) { const cx = x + bw - f * 0.95, cy = y + rh / 2; g.strokeStyle = '#ffffff'; g.lineWidth = 1.8; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(cx - f * 0.32, cy); g.lineTo(cx - f * 0.06, cy + f * 0.28); g.lineTo(cx + f * 0.38, cy - f * 0.3); g.stroke(); }
      }
      const px = pad + cw * Math.min(5, (now / END) * 5); g.strokeStyle = c.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, h * 0.07); g.lineTo(px, h * 0.93); g.stroke();
      const bx = pad + gw + w * 0.045, bw = w - bx - pad - f * 1.8;
      g.textAlign = 'left'; g.fillStyle = c.ink; g.font = `600 ${f}px ${c.font}`; g.fillText('Points this week', bx, h * 0.125);
      const gap = Math.min(h * 0.235, (h * 0.675 - 44 - f * 0.85) / 2); // leaves room for the pause button below
      PEOPLE.forEach((p, i) => {
        const y = h * 0.27 + i * gap; g.fillStyle = c.soft; g.font = `400 ${f - 0.5}px ${c.font}`; g.textAlign = 'left'; g.fillText(p, bx, y);
        g.fillStyle = alpha(c.ink, 0.08); g.beginPath(); g.roundRect(bx, y + f * 0.85, bw, h * 0.055, 3); g.fill();
        const v = sum[i]; if (v > 0.05) { g.fillStyle = tones[i]; g.beginPath(); g.roundRect(bx, y + f * 0.85, bw * (v / MAX), h * 0.055, 3); g.fill(); }
        g.fillStyle = c.ink; g.font = `600 ${f}px ${c.font}`; g.textAlign = 'right'; g.fillText(Math.round(v), w - pad, y + f * 0.85 + h * 0.028);
      });
    },
  });
})();
