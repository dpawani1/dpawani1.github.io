/* Average recipe rating by number of ingredients. The numbers come from the plot in the project's notebook. */
(function () {
  const X = [...Array.from({ length: 33 }, (_, i) => i + 1), 37];
  const Y = [4.862, 4.693, 4.662, 4.634, 4.647, 4.633, 4.624, 4.612, 4.606, 4.61, 4.623, 4.617, 4.632, 4.616, 4.631, 4.625, 4.633, 4.688, 4.612, 4.608, 4.659, 4.693, 4.779, 4.605, 4.707, 4.759, 4.61, 4.859, 4.966, 4.868, 5, 5, 5, 5];
  const NS = 'http://www.w3.org/2000/svg';
  const node = (tag, at, parent, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text != null) n.textContent = text; parent.append(n); return n; };

  window.Sims.add('ratings', {
    mount(el) {
      const box = el.querySelector('.sim-stage') || el;
      box.classList.add('chart');
      box.innerHTML = `<p class="chart-title">Average rating by number of ingredients</p><div class="chart-plot" tabindex="0" role="img" aria-label="Line chart. The average rating stays between 4.6 and 4.7 stars from 2 to 22 ingredients, then climbs unevenly to 5 stars above 30."></div>
        <details><summary>Show the numbers</summary><div class="table-wrap"><table><thead><tr><th>Ingredients</th><th>Average rating</th></tr></thead><tbody>${X.map((x, i) => `<tr><td>${x}</td><td>${Y[i].toFixed(2)}</td></tr>`).join('')}</tbody></table></div></details>`;
      const plot = box.querySelector('.chart-plot');
      const tip = document.createElement('div'); tip.className = 'chart-tip'; tip.hidden = true;
      let at = -1, api = null;
      const draw = () => {
        const w = Math.round(plot.clientWidth); if (!w) return;
        const h = Math.round(Math.max(200, Math.min(300, w * 0.46))), m = { l: 34, r: 14, t: 12, b: 40 };
        const px = (x) => m.l + ((x - 1) / 36) * (w - m.l - m.r), py = (y) => h - m.b - ((y - 4.5) / 0.5) * (h - m.t - m.b);
        plot.textContent = '';
        const svg = node('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, 'aria-hidden': 'true' }, plot);
        for (const y of [4.5, 4.6, 4.7, 4.8, 4.9, 5]) {
          node('line', { x1: m.l, x2: w - m.r, y1: Math.round(py(y)) + 0.5, y2: Math.round(py(y)) + 0.5, class: y === 4.5 ? 'chart-axis' : 'chart-grid' }, svg);
          node('text', { x: m.l - 8, y: py(y) + 4, 'text-anchor': 'end', class: 'chart-tick' }, svg, y.toFixed(1));
        }
        for (const x of [1, 10, 20, 30, 37]) node('text', { x: px(x), y: h - m.b + 18, 'text-anchor': 'middle', class: 'chart-tick' }, svg, x);
        node('text', { x: (m.l + w - m.r) / 2, y: h - 4, 'text-anchor': 'middle', class: 'chart-tick' }, svg, 'Number of ingredients');
        node('path', { d: X.map((x, i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(Y[i]).toFixed(1)}`).join(''), class: 'chart-line' }, svg);
        const hair = node('line', { y1: m.t, y2: h - m.b, class: 'chart-hair', visibility: 'hidden' }, svg);
        const dot = node('circle', { r: 4.5, class: 'chart-dot', visibility: 'hidden' }, svg);
        plot.append(tip);
        const show = (i) => {
          at = i; const on = i >= 0;
          hair.setAttribute('visibility', on ? 'visible' : 'hidden'); dot.setAttribute('visibility', on ? 'visible' : 'hidden'); tip.hidden = !on;
          if (!on) return;
          const x = px(X[i]), y = py(Y[i]);
          hair.setAttribute('x1', x); hair.setAttribute('x2', x); dot.setAttribute('cx', x); dot.setAttribute('cy', y);
          tip.innerHTML = `<b>${Y[i].toFixed(2)}</b> <span>${X[i]} ingredient${X[i] > 1 ? 's' : ''}</span>`;
          const half = tip.offsetWidth / 2; tip.style.left = `${Math.max(half, Math.min(w - half, x))}px`; tip.style.top = `${y > 60 ? y - 14 : y + 48}px`;
        };
        api = { show, near(cx) { const v = 1 + ((cx - m.l) / (w - m.l - m.r)) * 36; return X.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(X[b] - v) ? i : b), 0); } };
        if (at >= 0) show(at);
      };
      plot.addEventListener('pointermove', (e) => api && api.show(api.near(e.clientX - plot.getBoundingClientRect().left)));
      plot.addEventListener('pointerdown', (e) => api && api.show(api.near(e.clientX - plot.getBoundingClientRect().left)));
      plot.addEventListener('pointerleave', () => api && api.show(-1));
      plot.addEventListener('blur', () => api && api.show(-1));
      plot.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (d && api) { e.preventDefault(); api.show(Math.max(0, Math.min(X.length - 1, at < 0 ? 0 : at + d))); }
      });
      const ro = new ResizeObserver(draw); ro.observe(plot); draw();
      return { show: (i) => api.show(i), destroy() { ro.disconnect(); } };
    },
  });
})();
