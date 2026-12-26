/* The pipeline's stages. Edit one and only that stage and the ones after it run again, which is what DVC does. */
window.Sims.add('pipeline', {
  mount(el) {
    const box = el.querySelector('.sim-stage') || el;
    const STAGES = [['clean', 'Drop bad rows'], ['transform', 'Standardize timestamps'], ['features', 'Add duration and weekday']];
    box.classList.add('dag');
    box.innerHTML = `
      <ol class="dag-row">
        <li class="dag-end"><b>raw events</b><span>2,000 rows</span></li>
        ${STAGES.map(([n, d], i) => `<li><button type="button" data-i="${i}" data-s="cached"><b>${n}</b><span>${d}</span><em></em></button></li>`).join('')}
        <li class="dag-end"><b>report</b><span>marimo notebook</span></li>
      </ol>
      <div class="dag-log" aria-live="polite"></div>
      <p class="sim-read">Click a stage to change its script and rerun the pipeline.</p>`;
    const nodes = [...box.querySelectorAll('[data-i]')], log = box.querySelector('.dag-log');
    const say = (s) => { const p = document.createElement('p'); p.textContent = s; log.append(p); };
    const mark = (n, s) => { n.dataset.s = s; n.querySelector('em').textContent = { cached: 'cached', waiting: 'waiting', running: 'running', done: 'up to date' }[s]; };
    let timer = 0;
    const run = (from) => {
      clearTimeout(timer); log.textContent = '';
      say('$ dvc repro');
      nodes.forEach((n, i) => mark(n, i < from ? 'cached' : 'waiting'));
      let i = 0;
      const next = () => {
        if (i >= nodes.length) return;
        const n = nodes[i], name = STAGES[i][0];
        if (i < from) { say(`Stage '${name}' didn't change, skipping`); i++; timer = setTimeout(next, 260); return; }
        say(`Running stage '${name}'`); mark(n, 'running');
        timer = setTimeout(() => { mark(n, 'done'); i++; next(); }, 900);
      };
      timer = setTimeout(next, 260);
    };
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i); });
    nodes.forEach((n) => mark(n, 'cached'));
    say('$ dvc repro');
    STAGES.forEach(([n]) => say(`Stage '${n}' didn't change, skipping`));
    // Runs once by itself when it comes into view.
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(0); } }, { threshold: 0.4 });
    io.observe(box);
    return { run, destroy() { io.disconnect(); clearTimeout(timer); } };
  },
});
