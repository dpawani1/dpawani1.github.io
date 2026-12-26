/* Replays the report from a real GameClean run. The items and totals are the ones in the project's README. */
window.Sims.add('terminal', {
  mount(el) {
    const box = el.querySelector('.sim-stage') || el;
    const LINES = [
      ['cmd', 'gameclean'],
      ['row', 'NVIDIA DXCache', '8.3 GB'],
      ['row', 'Ubisoft Connect cache', '286.5 MB'],
      ['row', 'FortniteGame Saved/Logs', '258.6 MB'],
      ['row', 'discord Cache', '143.8 MB'],
      ['row', 'Steam appcache', '128.8 MB'],
      ['row', 'Local Battle.net Cache', '86.6 MB'],
      ['gap'],
      ['head', 'Final report:'],
      ['out', 'Folders selected: 36'],
      ['out', 'Files deleted: 9405'],
      ['out', 'Folders deleted: 3346'],
      ['out', 'Skipped/failed items: 87'],
      ['big', 'Estimated space cleaned: 9.4 GB'],
    ];
    box.classList.add('term');
    box.innerHTML = `<div class="term-body">${LINES.map(([k, a = '', b = '']) => `<p class="term-${k}">${k === 'cmd' ? `<i>&gt;</i> <span>${a}</span>` : k === 'row' ? `<span>${a}</span><span>${b}</span>` : a || '&nbsp;'}</p>`).join('')}</div><button type="button" class="sim-replay">Replay</button>`;
    const lines = [...box.querySelectorAll('.term-body p')], cmd = box.querySelector('.term-cmd span');
    let timer = 0;
    const all = () => { clearTimeout(timer); lines.forEach((p) => p.classList.add('on')); cmd.textContent = LINES[0][1]; };
    const play = () => {
      clearTimeout(timer);
      lines.forEach((p, i) => p.classList.toggle('on', i === 0)); cmd.textContent = '';
      let i = 0;
      const type = () => { cmd.textContent = LINES[0][1].slice(0, ++i); timer = setTimeout(i < LINES[0][1].length ? type : () => next(1), i < LINES[0][1].length ? 65 : 420); };
      const next = (n) => { if (n >= lines.length) { timer = setTimeout(play, 9000); return; } lines[n].classList.add('on'); timer = setTimeout(() => next(n + 1), LINES[n][0] === 'row' ? 170 : LINES[n][0] === 'gap' ? 380 : 90); };
      type();
    };
    box.querySelector('.sim-replay').addEventListener('click', play);
    all();
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play(); } }, { threshold: 0.4 });
    io.observe(box);
    return { destroy() { io.disconnect(); clearTimeout(timer); } };
  },
});
