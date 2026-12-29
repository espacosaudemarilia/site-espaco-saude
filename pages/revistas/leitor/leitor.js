/* Leitor das edições anteriores da Revista Espaço Saúde */
(() => {
  const root = document.querySelector('[data-leitor]');
  if (!root) return;
  const n = root.dataset.n, total = +root.dataset.pages;
  const ratios = root.dataset.ratios.split(',').map(Number);
  const ratio = Math.max(...ratios);
  const ar = (i) => 'aspect-ratio:1000 / ' + Math.round(1000 * ratios[i - 1]);
  const book = root.querySelector('[data-book]');
  const prev = root.querySelector('[data-prev]'), next = root.querySelector('[data-next]');
  const count = document.querySelector('[data-count]'), thumbs = document.querySelector('[data-thumbs]');
  const pad = (i) => String(i).padStart(2, '0');
  const src = (i) => 'leitor/revista' + n + '/' + pad(i) + '.webp';
  let page = Math.min(total, Math.max(1, parseInt(location.hash.slice(1), 10) || 1));
  // Em telas largas mostra duas páginas lado a lado (capa e contracapa sozinhas)
  const spread = () => {
    const r = root.getBoundingClientRect();
    return r.width > 2 * (r.height - 40) / ratio * 0.98 && window.innerWidth >= 900;
  };
  const view = (p) => {
    if (!spread() || p === 1 || (p === total && total % 2 === 0)) return [p];
    const left = p % 2 === 0 ? p : p - 1;
    return left + 1 <= total ? [left, left + 1] : [left];
  };
  const render = () => {
    const v = view(page);
    book.classList.toggle('is-spread', v.length === 2);
    const W = book.clientWidth / v.length, H = book.clientHeight;
    const h = Math.min(H, ...v.map((i) => W * ratios[i - 1]));
    const size = (i) => 'height:' + h + 'px;width:' + (h / ratios[i - 1]) + 'px';
    book.innerHTML = v.map((i) => '<div class="lt-page" style="' + size(i) + '"><img alt="Página ' + i + ' de ' + total + '" src="' + src(i) + '"/></div>').join('');
    count.textContent = (v.length === 2 ? v[0] + '–' + v[1] : v[0]) + ' / ' + total;
    prev.disabled = v[0] === 1;
    next.disabled = v[v.length - 1] === total;
    thumbs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', v.includes(+b.dataset.p)));
    const on = thumbs.querySelector('.is-on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    history.replaceState(null, '', '#' + v[0]);
    // pré-carrega as próximas
    [v[v.length - 1] + 1, v[v.length - 1] + 2].forEach((i) => { if (i <= total) { const im = new Image(); im.src = src(i); } });
  };
  const go = (dir) => {
    const v = view(page);
    page = dir > 0 ? Math.min(total, v[v.length - 1] + 1) : Math.max(1, v[0] - 1);
    render();
  };
  for (let i = 1; i <= total; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.p = i; b.setAttribute('aria-label', 'Ir para a página ' + i);
    b.style.cssText = 'background-image:url(leitor/revista' + n + '/thumbs.webp);background-size:' + (41 * total) + 'px 58px;background-position:-' + (41 * (i - 1)) + 'px 0';
    b.addEventListener('click', () => { page = i; render(); });
    thumbs.appendChild(b);
  }
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { go(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { go(-1); e.preventDefault(); }
    if (e.key === 'Home') { page = 1; render(); }
    if (e.key === 'End') { page = total; render(); }
  });
  let x0 = null;
  root.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
  render();
})();
