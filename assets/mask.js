/* Nine switches that build the number the Raspberry Pi sends to the Arduino.
   Bit 0 is the top left actuator and bit 8 is the bottom right, as in the project code. */
window.Sims.add('mask', {
  mount(el) {
    const box = el.querySelector('.sim-stage') || el;
    const PRESETS = [['Center', 16], ['Cross', 186], ['Ring', 495], ['Row 1', 7], ['All', 511], ['Clear', 0]];
    let mask = 186;
    box.classList.add('mask');
    box.innerHTML = `
      <div class="mask-grid" role="group" aria-label="Nine actuators">${Array.from({ length: 9 }, (_, i) => `<button type="button" data-i="${i}"><b>${2 ** i}</b><span>bit ${i}</span></button>`).join('')}</div>
      <div class="mask-out">
        <p class="sim-lab">The Pi sends</p>
        <p class="mask-num"><output></output></p>
        <p class="mask-bin"></p>
        <p class="mask-sum"></p>
        <div class="sim-row">${PRESETS.map(([n, m]) => `<button type="button" data-m="${m}">${n}</button>`).join('')}</div>
      </div>`;
    const cells = [...box.querySelectorAll('[data-i]')], presets = [...box.querySelectorAll('[data-m]')];
    const show = () => {
      const on = cells.map((_, i) => (mask >> i) & 1);
      cells.forEach((b, i) => { b.setAttribute('aria-pressed', !!on[i]); b.setAttribute('aria-label', `Actuator ${i}, worth ${2 ** i}`); });
      presets.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === mask));
      box.querySelector('output').textContent = mask;
      box.querySelector('.mask-bin').innerHTML = `<span>binary</span> ${mask.toString(2).padStart(9, '0')}`;
      const parts = on.map((v, i) => v && 2 ** i).filter(Boolean);
      box.querySelector('.mask-sum').textContent = parts.length > 1 ? `${parts.join(' + ')} = ${mask}` : parts.length ? 'One actuator up' : 'Every actuator down';
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      mask = b.dataset.i ? mask ^ (1 << +b.dataset.i) : +b.dataset.m;
      show();
    });
    show();
  },
});
