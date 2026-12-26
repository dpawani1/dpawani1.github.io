/* The phone menu, the animations, and page switching for the one-file preview. */
(function () {
  const menu = document.querySelector('.menu'), list = document.getElementById('menu');
  const toggle = (open) => menu.setAttribute('aria-expanded', open);
  menu.addEventListener('click', () => toggle(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { toggle(false); menu.focus(); } });
  list.addEventListener('click', (e) => { if (e.target.closest('a')) toggle(false); });

  // Clips loop like a GIF. The button swaps in a still picture.
  for (const img of document.querySelectorAll('.clip img')) {
    const moving = img.src, button = document.createElement('button');
    let playing = true;
    const show = () => { img.src = playing ? moving : img.dataset.still; button.dataset.playing = playing; button.setAttribute('aria-label', playing ? 'Pause clip' : 'Play clip'); };
    button.type = 'button'; button.className = 'sim-play';
    button.addEventListener('click', () => { playing = !playing; show(); });
    img.after(button); show();
  }

  const mount = (el) => window.Sims && window.Sims.mount(el);
  const pages = [...document.querySelectorAll('main[data-page]')];
  if (pages.length < 2) { mount(document); return; }

  // Every page of the preview is in this file. The part of the address after # says which one to show.
  const home = document.title;
  function show(first) {
    const id = decodeURIComponent(location.hash.slice(1)) || 'home';
    const page = pages.find((p) => p.dataset.page === id);
    if (!page) return;
    for (const p of pages) p.hidden = p !== page;
    document.title = id === 'home' ? home : `${page.dataset.title} | ${home}`;
    for (const a of list.querySelectorAll('a')) {
      const to = a.getAttribute('href').slice(1);
      if (to === id || (to !== 'home' && id.startsWith(`${to}-`))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    mount(page);
    if (!first) { scrollTo(0, 0); document.getElementById('content').focus({ preventScroll: true }); }
  }
  addEventListener('hashchange', () => show(false));
  show(true);
})();
