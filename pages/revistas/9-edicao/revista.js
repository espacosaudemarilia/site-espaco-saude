/* Revista Espaço Saúde · Edição 009 — animações e interações */
{
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WHATS = '5514998112025';
  const wa = (text) => 'https://wa.me/' + WHATS + '?text=' + encodeURIComponent(text);
  document.querySelectorAll('[data-wa-avaliacao]').forEach((a) => {
    a.href = wa('Olá! Li a Revista Espaço Saúde (edição 9) e quero agendar a Avaliação Multifuncional LONGEV 60+.');
  });
  document.querySelectorAll('[data-wa-info]').forEach((a) => {
    a.href = wa('Olá! Li a Revista Espaço Saúde (edição 9) e quero saber mais sobre a agenda de 2027.');
  });

  // Entrada dos blocos ao rolar
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if (reduce || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  // Barra de progresso, parallax e botão de voltar ao topo
  const nav = document.querySelector('.mag-nav');
  const toTop = document.querySelector('[data-to-top]');
  const parallax = Array.from(document.querySelectorAll('[data-parallax]'));
  let ticking = false;
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const y = window.scrollY;
    nav?.style.setProperty('--p', max > 0 ? Math.min(1, y / max) : 0);
    toTop?.classList.toggle('is-on', y > window.innerHeight * 1.2);
    if (!reduce) {
      parallax.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > window.innerHeight + 200) return;
        const center = r.top + r.height / 2 - window.innerHeight / 2;
        el.style.setProperty('--py', (center * parseFloat(el.dataset.parallax)).toFixed(1) + 'px');
      });
    }
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
  toTop?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

  // Menu: destaca a parte que está na tela
  const links = Array.from(document.querySelectorAll('.mag-nav__menu a[href^="#"]'));
  const sections = links.map((link) => [link, document.getElementById(link.getAttribute('href').slice(1))]).filter(([, s]) => s);
  const activate = () => {
    const line = window.innerHeight * 0.3;
    let current = sections[0];
    sections.forEach((pair) => { if (pair[1].getBoundingClientRect().top <= line) current = pair; });
    sections.forEach(([link]) => {
      const on = link === current[0];
      link.classList.toggle('is-current', on);
      if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
    const menu = document.querySelector('.mag-nav__menu');
    const a = current[0];
    if (menu && a) {
      const left = a.offsetLeft - menu.clientWidth / 2 + a.clientWidth / 2;
      menu.scrollTo({ left, behavior: 'auto' });
    }
  };
  let navTick = false;
  window.addEventListener('scroll', () => {
    if (!navTick) { navTick = true; requestAnimationFrame(() => { activate(); navTick = false; }); }
  }, { passive: true });
  activate();

  // Artigos: abre um por vez
  const cards = Array.from(document.querySelectorAll('[data-article-card]'));
  const setCard = (card, open) => {
    card.classList.toggle('is-open', open);
    card.querySelector('.article-reader')?.setAttribute('aria-hidden', open ? 'false' : 'true');
    card.querySelectorAll('[data-open-article]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  };
  document.querySelectorAll('[data-open-article]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = document.querySelector('[data-article-card="' + button.dataset.openArticle + '"]');
      cards.forEach((c) => setCard(c, c === target));
      requestAnimationFrame(() => target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
    });
  });
  document.querySelectorAll('[data-close-article]').forEach((button) => {
    button.addEventListener('click', () => {
      const card = button.closest('[data-article-card]');
      if (!card) return;
      setCard(card, false);
      requestAnimationFrame(() => card.scrollIntoView({ behavior: 'auto', block: 'start' }));
    });
  });
  // Links do índice que apontam para um artigo já abrem o texto
  ['artigo-fernanda', 'artigo-mauro'].forEach((id) => {
    document.querySelectorAll('a[href="#' + id + '"]').forEach((a) => {
      a.addEventListener('click', () => {
        const card = document.getElementById(id);
        if (card) cards.forEach((c) => setCard(c, c === card));
      });
    });
  });

  // Vídeo: capa com play, carrega o YouTube só ao clicar
  document.querySelectorAll('[data-yt]').forEach((box) => {
    const id = box.dataset.yt;
    const title = box.dataset.ytTitle || 'Vídeo';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-play';
    btn.setAttribute('aria-label', 'Assistir: ' + title);
    btn.innerHTML = '<img alt="" loading="lazy" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg"><span class="yt-play__btn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></span>';
    const img = btn.querySelector('img');
    const capa = box.dataset.ytCapa;
    const reserva = () => { if (capa && !img.classList.contains('is-fallback')) { img.src = capa; img.classList.add('is-fallback'); } };
    // Sem miniatura no YouTube (vídeo ainda não publicado): o YouTube devolve uma imagem cinza de 120 px.
    img.addEventListener('error', reserva, { once: true });
    img.addEventListener('load', () => { if (img.naturalWidth <= 120) reserva(); });
    btn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = title;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      f.allowFullscreen = true;
      box.replaceChildren(f);
    });
    box.appendChild(btn);
  });

  // Serviços do Estúdio: cartões que crescem com foto e lista "E tem mais"
  const svcs = Array.from(document.querySelectorAll('.svc:not(.svc--more)'));
  const setSvc = (li, open) => {
    li.classList.toggle('is-open', open);
    li.querySelector('.svc__card')?.setAttribute('aria-expanded', String(open));
  };
  svcs.forEach((li) => {
    li.querySelector('.svc__card')?.addEventListener('click', () => {
      const open = !li.classList.contains('is-open');
      svcs.forEach((x) => setSvc(x, x === li && open));
      if (open && window.matchMedia('(max-width: 900px)').matches) {
        requestAnimationFrame(() => li.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }));
      }
    });
  });
  // No computador, ao tirar o mouse o cartão volta ao normal
  svcs.forEach((li) => li.addEventListener('mouseleave', () => {
    if (window.matchMedia('(hover: hover) and (min-width: 901px)').matches) setSvc(li, false);
  }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') svcs.forEach((x) => setSvc(x, false)); });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.svc')) svcs.forEach((x) => setSvc(x, false));
  });
  const moreBtn = document.querySelector('[data-more]');
  const morePanel = document.getElementById('svc-mais');
  const setMore = (open) => {
    if (!moreBtn || !morePanel) return;
    morePanel.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      morePanel.querySelectorAll('.svc-more__list li').forEach((li, k) => li.style.setProperty('--k', k));
      requestAnimationFrame(() => morePanel.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }));
    }
  };
  moreBtn?.addEventListener('click', () => setMore(morePanel.hidden));
  document.querySelector('[data-more-close]')?.addEventListener('click', () => { setMore(false); moreBtn?.focus(); });

  // Agenda: meses com setas
  const months = document.querySelector('[data-months]');
  const step = () => {
    const first = months?.querySelector('.month');
    return first ? first.getBoundingClientRect().width + 16 : 300;
  };
  document.querySelector('[data-months-prev]')?.addEventListener('click', () => months.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
  document.querySelector('[data-months-next]')?.addEventListener('click', () => months.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
  months?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); months.scrollBy({ left: step(), behavior: 'smooth' }); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); months.scrollBy({ left: -step(), behavior: 'smooth' }); }
  });

  // Checklist de autonomia
  const list = document.querySelector('[data-checklist]');
  if (list) {
    const items = Array.from(list.querySelectorAll('.check__item'));
    const done = document.querySelector('[data-count-done]');
    const sim = document.querySelector('[data-count-sim]');
    const nao = document.querySelector('[data-count-nao]');
    const msg = document.querySelector('[data-checklist-msg]');
    const ring = document.querySelector('[data-ring]');
    const C = 2 * Math.PI * 70;
    if (ring) { ring.style.strokeDasharray = C; ring.style.strokeDashoffset = C; }
    const update = () => {
      let s = 0, n = 0;
      items.forEach((item) => {
        if (item.dataset.answer === 'sim') s++;
        else if (item.dataset.answer === 'nao') n++;
      });
      done.textContent = s + n; sim.textContent = s; nao.textContent = n;
      msg.hidden = n === 0;
      if (ring) ring.style.strokeDashoffset = C * (1 - (s + n) / items.length);
    };
    items.forEach((item) => {
      item.querySelectorAll('button').forEach((b) => {
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => {
          const same = item.dataset.answer === b.dataset.v;
          item.dataset.answer = same ? '' : b.dataset.v;
          item.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(!same && x === b)));
          update();
        });
      });
    });
    document.querySelector('[data-checklist-reset]')?.addEventListener('click', () => {
      items.forEach((item) => {
        item.dataset.answer = '';
        item.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
      });
      update();
    });
    update();
  }

  // Retrospectiva 2026: a seção fica presa e a rolagem vertical anda com a linha na horizontal
  const retro = document.querySelector('[data-retro]');
  if (retro) {
    const section = retro.closest('.retro');
    const pin = section.querySelector('[data-retro-pin]');
    const stage = section.querySelector('.retro__stage');
    const viewport = section.querySelector('[data-retro-viewport]');
    const bar = section.querySelector('[data-retro-bar]');
    const grad = section.querySelector('[data-retro-grad]');
    const pts = Array.from(retro.querySelectorAll('.retro__pt'));
    const cards = pts.map((li) => li.querySelector('.retro__card'));
    const base = retro.querySelector('[data-retro-base]');
    const line = retro.querySelector('[data-retro-line]');
    const end = retro.querySelector('[data-retro-end]');
    const NAV = 62;
    section.classList.add('retro--pinned');
    let xs = [], total = 0, samples = [], maxShift = 0, trackW = 0, vw = 0, endX = 0, range = 0, shift = 0;
    const lenAtX = (x) => {
      if (!samples.length) return 0;
      if (x <= samples[0][0]) return 0;
      for (let k = 1; k < samples.length; k++) {
        if (samples[k][0] >= x) {
          const [x0, l0] = samples[k - 1], [x1, l1] = samples[k];
          return l0 + (l1 - l0) * ((x - x0) / Math.max(1, x1 - x0));
        }
      }
      return total;
    };
    const layout = () => {
      vw = viewport.clientWidth;
      const H = viewport.clientHeight;
      const narrow = vw < 640;
      const dot = narrow ? 50 : 58, stem = narrow ? 12 : 18, cw = narrow ? 190 : 236;
      retro.style.setProperty('--dot', dot + 'px');
      retro.style.setProperty('--stem', stem + 'px');
      retro.style.setProperty('--cw', cw + 'px');
      const cardH = Math.max(...cards.map((c) => c.offsetHeight));
      const mid = H / 2;
      const amp = Math.max(8, Math.min(narrow ? 44 : 74, mid - 8 - cardH - stem - dot / 2));
      const S = Math.max((cw + 26) / 2, narrow ? 150 : 205);
      const padL = Math.max(cw / 2 + 18, narrow ? 0 : vw * 0.06);
      xs = pts.map((_, i) => padL + S * i);
      const P = pts.map((li, i) => {
        const y = li.dataset.side === 'up' ? mid - amp : mid + amp;
        li.style.left = xs[i] + 'px'; li.style.top = y + 'px';
        return [xs[i], y];
      });
      const [lx, ly] = P[P.length - 1];
      endX = lx + S * 0.95;
      end.style.left = (endX + 4) + 'px'; end.style.top = mid + 'px';
      trackW = endX + end.offsetWidth + (narrow ? 24 : 48);
      retro.style.width = trackW + 'px';
      maxShift = Math.max(0, trackW - vw);
      pin.style.height = (stage.offsetHeight + maxShift) + 'px';
      range = maxShift;
      let d = 'M 0 ' + mid + ' C ' + (P[0][0] * 0.5) + ' ' + mid + ' ' + (P[0][0] * 0.5) + ' ' + P[0][1] + ' ' + P[0][0] + ' ' + P[0][1];
      for (let i = 1; i < P.length; i++) {
        const [x0, y0] = P[i - 1], [x1, y1] = P[i];
        d += ' C ' + (x0 + S / 2) + ' ' + y0 + ' ' + (x1 - S / 2) + ' ' + y1 + ' ' + x1 + ' ' + y1;
      }
      d += ' C ' + (lx + S / 2) + ' ' + ly + ' ' + (endX - S / 2) + ' ' + mid + ' ' + (endX - 16) + ' ' + mid;
      base.setAttribute('d', d); line.setAttribute('d', d);
      grad.setAttribute('x2', trackW);
      total = line.getTotalLength();
      line.style.strokeDasharray = total;
      samples = [];
      for (let k = 0; k <= 240; k++) { const l = total * k / 240; samples.push([line.getPointAtLength(l).x, l]); }
      update();
    };
    const update = () => {
      const r = pin.getBoundingClientRect();
      const p = range > 0 ? Math.min(1, Math.max(0, (NAV - r.top) / range)) : 0;
      shift = p * maxShift;
      retro.style.transform = 'translate3d(' + (-shift) + 'px,0,0)';
      bar.style.setProperty('--rp', p.toFixed(4));
      const tip = p > 0.995 ? trackW : shift + vw * 0.74;
      line.style.strokeDashoffset = total - lenAtX(tip);
      pts.forEach((li, i) => li.classList.toggle('is-in', xs[i] <= tip + 12));
      const done = tip >= endX - 24;
      end.classList.toggle('is-in', done);
      retro.classList.toggle('is-done', done);
    };
    // Navegação pelo teclado: leva a página até o ponto focado
    viewport.addEventListener('scroll', () => { viewport.scrollLeft = 0; });
    section.addEventListener('focusin', (ev) => {
      const li = ev.target.closest('.retro__pt');
      if (!li || !range) return;
      const i = +li.dataset.i;
      const target = Math.min(maxShift, Math.max(0, xs[i] - vw / 2));
      const top = window.scrollY + pin.getBoundingClientRect().top - NAV + (target / maxShift) * range;
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    });
    new ResizeObserver(layout).observe(viewport);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    window.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });

    // Janela de cada evento
    const data = JSON.parse(document.getElementById('retro-data').textContent);
    const modal = document.querySelector('[data-retro-modal]');
    const track = modal.querySelector('[data-retro-track]');
    const arrows = modal.querySelector('[data-retro-arrows]');
    const count = modal.querySelector('[data-retro-count]');
    let cur = 0, lastFocus = null;
    const photoIndex = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const updCount = () => { const n = track.children.length; count.textContent = (photoIndex() + 1) + ' / ' + n; };
    const show = (i) => {
      cur = (i + data.length) % data.length;
      const e = data[cur];
      modal.querySelector('[data-retro-month]').textContent = e.m + ' 2026';
      modal.querySelector('[data-retro-title]').textContent = e.t;
      modal.querySelector('[data-retro-text]').textContent = e.d;
      track.replaceChildren();
      if (e.f.length) {
        e.f.forEach((f, k) => {
          const fig = document.createElement('figure');
          const pic = document.createElement('picture');
          const src = document.createElement('source'); src.type = 'image/webp'; src.srcset = 'assets/retro/' + f + '.webp';
          const img = document.createElement('img'); img.src = 'assets/retro/' + f + '.jpg'; img.alt = e.t + (e.f.length > 1 ? ' (foto ' + (k + 1) + ')' : '');
          if (k > 0) img.loading = 'lazy';
          pic.append(src, img); fig.append(pic); track.append(fig);
        });
      } else {
        const empty = document.createElement('div'); empty.className = 'retro-modal__empty'; empty.textContent = e.t;
        track.append(empty);
      }
      track.scrollLeft = 0;
      arrows.hidden = e.f.length < 2;
      updCount();
      modal.querySelector('[data-retro-prev]').disabled = cur === 0;
      modal.querySelector('[data-retro-next]').disabled = cur === data.length - 1;
    };
    const open = (i) => {
      lastFocus = document.activeElement;
      modal.hidden = false; document.body.style.overflow = 'hidden';
      show(i);
      modal.querySelector('[data-retro-close]').focus();
    };
    const close = () => {
      modal.hidden = true; document.body.style.overflow = '';
      lastFocus?.focus?.();
    };
    retro.querySelectorAll('[data-retro-open]').forEach((el) => el.addEventListener('click', () => open(+el.dataset.retroOpen)));
    modal.querySelector('[data-retro-close]').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('[data-retro-prev]').addEventListener('click', () => show(cur - 1));
    modal.querySelector('[data-retro-next]').addEventListener('click', () => show(cur + 1));
    const stepPhoto = (dir) => track.scrollTo({ left: (photoIndex() + dir) * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
    modal.querySelector('[data-retro-prevph]').addEventListener('click', () => stepPhoto(-1));
    modal.querySelector('[data-retro-nextph]').addEventListener('click', () => stepPhoto(1));
    track.addEventListener('scroll', () => requestAnimationFrame(updCount), { passive: true });
    document.addEventListener('keydown', (e) => {
      if (modal.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') stepPhoto(1);
      if (e.key === 'ArrowLeft') stepPhoto(-1);
    });
  }
}
