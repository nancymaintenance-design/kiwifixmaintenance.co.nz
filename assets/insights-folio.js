(() => {
  'use strict';

  const archive = document.querySelector('.if-archive');
  if (!archive) return;
  const find = selector => archive.querySelector(selector);
  const book = find('#if-book');
  const list = find('#ka-list');
  const catalogue = find('.if-catalogue');
  const catalogueTitle = find('#ka-catalog-title');
  const pagination = find('.if-pagination');
  const cataloguePrevious = find('.if-catalogue-prev');
  const catalogueNext = find('.if-catalogue-next');
  const paginationStatus = find('.if-pagination-status');
  const search = find('#if-search');
  const clear = find('.if-clear');
  const status = find('.if-status');
  const previous = find('.if-prev');
  const next = find('.if-next');
  const filters = [...archive.querySelectorAll('.if-filter')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 780px)');
  const gallery = new URL('../assets/gallery/large/', document.baseURI);
  const detailPhoto = find('.if-detail img');
  const option = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
  const words = text => text.toLowerCase().normalize('NFKC').replace(/[\p{P}\p{S}]+/gu, ' ').trim();
  const localized = element => element.dataset[option('en', 'zh')];
  const format = number => String(number).padStart(2, '0');

  const articles = [...list.querySelectorAll('[data-article]')].map(row => ({
    row,
    id: row.dataset.article,
    category: row.dataset.topic,
    title: row.querySelector('.if-item-title'),
    topic: row.querySelector('.if-item-topic'),
    summary: row.querySelector('.if-item-summary'),
    read: row.querySelector('.if-read-link'),
    thumb: row.querySelector('img').src,
    image: new URL(`${row.dataset.photo}.webp`, gallery).href,
    search: words([...row.querySelectorAll('[data-en][data-zh]')].flatMap(elem =>
      [elem.dataset.en, elem.dataset.zh]).concat([row.dataset.altEn, row.dataset.altZh]).join(' ')),
  }));

  let results = articles;
  let category = 'all';
  let cataloguePage = 0;
  let catalogueOpener = null;
  let index = 0;
  let intended = 0;
  let direction = 1;
  let active = null;
  let spread = book.firstElementChild;
  const prepared = new Map();

  function element(tag, css, content) {
    const item = document.createElement(tag);
    item.className = css;
    if (content !== undefined) item.textContent = content;
    return item;
  }

  function image(src, alt) {
    const photo = new Image();
    photo.src = src;
    photo.alt = alt;
    photo.decoding = 'async';
    photo.draggable = false;
    return photo;
  }

  function warm(src) {
    if (!prepared.has(src)) {
      const photo = image(src, '');
      const ready = photo.decode().catch(() => {});
      if (prepared.size >= 6) prepared.delete(prepared.keys().next().value);
      prepared.set(src, {photo, ready});
    }
    return prepared.get(src);
  }

  function wrap(position) {
    return (position + results.length) % results.length;
  }

  function warmNeighbours() {
    if (results.length < 2 || navigator.connection?.saveData) return;
    // Keep a light preview ready for a quick first turn in either direction.
    for (const offset of [-1, 1]) {
      const article = results[wrap(index + offset)];
      if (!prepared.has(article.image)) warm(article.thumb);
    }
  }

  function pages(article, pageIndex) {
    const group = element('div', 'if-spread');
    const left = element('div', 'if-paper if-left');
    const right = element('div', 'if-paper if-right');
    left.dataset.side = 'prev';
    right.dataset.side = 'next';
    const topic = article ? localized(article.topic) : option('KiwiFix insights', 'KiwiFix 资讯');
    const title = article ? localized(article.title).replace(/：\s*/, '：\n') : option('No articles to display', '暂无相关文章');
    const summary = article ? localized(article.summary) : option('Try a different search or browse all articles.', '您可以试试其他关键词，或浏览全部文章。');
    const footer = element('div', 'if-paper-footer');
    if (article) {
      const read = element('a', 'if-paper-read', option('Read full article', '阅读全文'));
      const arrow = element('span', '', '↗');
      arrow.setAttribute('aria-hidden', 'true');
      read.append(arrow);
      read.href = article.read.href;
      footer.append(read, element('span', 'if-count', `${format(pageIndex + 1)} / ${format(results.length)}`));

      const figure = element('figure', 'if-photo');
      const photo = image(article.image, article.row.dataset[option('altEn', 'altZh')]);
      const preview = prepared.get(article.thumb)?.photo;
      if (preview?.naturalWidth && !photo.complete) {
        // Cover a slow full-image fetch during the existing page turn.
        figure.style.background = 'url("' + preview.src + '") center 54% / cover';
        photo.addEventListener('load', () => figure.style.removeProperty('background'), {once: true});
      }
      figure.append(photo);
      const below = element('div', 'if-visual-footer');
      if (article.id === 'roof-path') {
        const detail = element('div', 'if-detail');
        const inset = detailPhoto.cloneNode(false);
        inset.alt = option('Metal roofing screw and sealing washer', '金属屋面固定螺丝与密封垫圈');
        inset.draggable = false;
        detail.append(inset);
        below.append(detail, element('p', 'if-caption', option('Metal roofing & junctions', '金属屋面与连接节点')));
      } else {
        below.append(element('p', 'if-caption', article.row.dataset[option('altEn', 'altZh')]));
      }
      right.append(figure, below);
    } else {
      const reset = element('button', 'if-paper-read', option('View all articles', '查看全部文章'));
      reset.type = 'button';
      reset.dataset.reset = '';
      footer.append(reset);
      right.append(element('div', 'if-blank'));
    }
    left.append(element('p', 'if-paper-topic', topic), element('h2', 'if-paper-title', title),
      element('p', 'if-paper-summary', summary), footer);
    group.append(left, right);
    return group;
  }

  function markSelection() {
    const current = results[index];
    articles.forEach(article => article.row.toggleAttribute('data-current', article === current));
    const count = results.length;
    const total = option(`${count} ${count === 1 ? 'article' : 'articles'}`, `${count} 篇文章`);
    status.textContent = count > 1 ? `${total} · ${index + 1}/${count}` : total;
  }

  function renderCatalogue(keepVisible) {
    const pageSize = narrow.matches ? 4 : 6;
    const position = keepVisible ? results.findIndex(article => article.read === keepVisible) : -1;
    if (position >= 0) cataloguePage = Math.floor(position / pageSize);
    const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
    cataloguePage = Math.min(cataloguePage, pageCount - 1);
    const start = cataloguePage * pageSize;
    const visible = new Set(results.slice(start, start + pageSize));
    for (const article of articles) article.row.hidden = !visible.has(article);
    pagination.hidden = pageCount === 1;
    cataloguePrevious.disabled = cataloguePage === 0;
    catalogueNext.disabled = cataloguePage === pageCount - 1;
    paginationStatus.textContent = option(`Page ${cataloguePage + 1} of ${pageCount}`, `第 ${cataloguePage + 1} / ${pageCount} 页`);
  }

  function moveCatalogue(step) {
    cataloguePage += step;
    renderCatalogue();
    catalogueTitle.focus({preventScroll: true});
    catalogue.scrollIntoView({block: 'start', behavior: 'instant'});
  }

  function replace(group) {
    spread = group;
    spread.inert = false;
    book.replaceChildren(group);
    book.removeAttribute('aria-busy');
    markSelection();
    warmNeighbours();
  }

  function cancelTurn() {
    if (!active) return;
    const turn = active;
    active = null;
    turn.effects?.forEach(effect => effect.cancel());
    turn.sheet?.remove();
    cancelAnimationFrame(turn.dustFrame);
    turn.dust?.remove();
  }

  function filter(keepCurrent = false) {
    const current = keepCurrent ? results[intended] : null;
    cancelTurn();
    const terms = words(search.value).split(/\s+/u).filter(Boolean);
    results = articles.filter(article => (category === 'all' || article.category === category) &&
      terms.every(term => article.search.includes(term)));
    index = intended = Math.max(0, results.indexOf(current));
    if (!keepCurrent) cataloguePage = 0;
    renderCatalogue();
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
    book.toggleAttribute('data-turnable', results.length > 1);
    previous.disabled = next.disabled = results.length < 2;
    clear.hidden = !search.value;
    find('.if-empty').hidden = results.length !== 0;
    find('.if-empty-message').textContent = terms.length ? option('No articles match your search.', '没有找到相关文章。') :
      option('There are no articles in this topic yet.', '这个分类暂无资讯。');
    find('.if-outdoor').hidden = category !== 'outdoor' || terms.length > 0;
    replace(pages(results[index], index));
  }

  function reset() {
    category = 'all';
    search.value = '';
    filter();
  }

  // Sample the changing curve once. Each strip's transform then runs on the browser animation timeline.
  function turnPoses(width, strips, turnDirection, single) {
    const timings = Array.from({length: strips}, () => []);
    const step = width / strips;
    const samples = single ? 24 : 32;
    const sweep = single ? 112 : 180;
    const curvature = single ? 78 : 70;
    const perspective = single ? parseFloat(getComputedStyle(book).perspective) : Infinity;
    for (let frame = 0; frame <= samples; frame++) {
      const progress = frame / samples;
      const eased = progress * progress * (3 - 2 * progress);
      const lift = Math.sin(Math.PI * eased);
      // The crease starts near the free edge and travels back towards the spine.
      const fold = .85 - .62 * eased;
      const poses = [];
      let x = 0;
      let z = 0;
      let nearest = 0;
      for (let strip = 0; strip < strips; strip++) {
        const edge = strip / (strips - 1);
        const crease = Math.exp(-(((edge - fold) / .23) ** 2));
        const curl = lift * (curvature * (edge - .48) + (single ? 15 : 19) * crease);
        const angle = turnDirection * (-sweep * eased + curl);
        const radians = angle * Math.PI / 180;
        poses.push({x, z, angle});
        x += turnDirection * step * Math.cos(radians);
        z -= turnDirection * step * Math.sin(radians);
        nearest = Math.max(nearest, z);
      }
      // Use one height scale so neighbouring strips meet at their projected edges.
      const heightScale = (1 - nearest / perspective).toFixed(4);
      const rise = (-lift * (single ? 2 : 7)).toFixed(2);
      poses.forEach(({x, z, angle}, strip) => {
        timings[strip].push({transform: `translate3d(${x.toFixed(2)}px,${rise}px,${z.toFixed(2)}px) rotateY(${angle.toFixed(2)}deg) scaleY(${heightScale})`});
      });
    }
    return timings;
  }

  function cutFace(original, stripIndex, width, step, back) {
    const face = element('div', `if-turn-face${back ? ' is-back' : ''}`);
    const copy = original.cloneNode(true);
    copy.removeAttribute('data-side');
    copy.style.width = `${width}px`;
    copy.style.left = `${-step * stripIndex}px`;
    face.append(copy);
    return face;
  }

  function finish(turn) {
    if (active !== turn) return;
    index = turn.target;
    cancelTurn();
    replace(turn.pages);
    run();
  }

  function buildLeaf(turn, front, back, width, single) {
    const strips = single ? 6 : 10;
    const step = width / strips;
    const sheet = element('div', 'if-turn');
    sheet.dataset.dir = String(turn.direction);
    if (single) sheet.dataset.layout = 'single';
    sheet.setAttribute('aria-hidden', 'true');
    sheet.inert = true;
    const timings = turnPoses(width, strips, turn.direction, single);
    const pieces = timings.map((_, number) => {
      const strip = element('div', 'if-turn-strip');
      const edge = strips - 1 - number;
      const stripWidth = step + (number === strips - 1 ? 0 : .65);
      strip.style.setProperty('--if-strip', `${stripWidth}px`);
      strip.style.width = `${stripWidth}px`;
      const forward = turn.direction > 0;
      strip.append(cutFace(front, forward ? number : edge, width, step, false),
        cutFace(back, forward ? edge : number, width, step, true));
      sheet.append(strip);
      return strip;
    });
    return {sheet, timings, pieces};
  }

  function dustSprite(flare) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 36;
    const ink = sprite.getContext('2d');
    const glow = ink.createRadialGradient(18, 18, 0, 18, 18, 16);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(.19, '#f8faff');
    glow.addColorStop(.42, '#c5cdd5e8');
    glow.addColorStop(.69, '#a9b3bf58');
    glow.addColorStop(1, '#a9b3bf00');
    ink.fillStyle = glow;
    ink.fillRect(0, 0, 36, 36);
    if (flare) {
      const beam = ink.createLinearGradient(2, 18, 34, 18);
      beam.addColorStop(0, '#cadaef00');
      beam.addColorStop(.46, '#edf5ffe0');
      beam.addColorStop(.5, '#fff');
      beam.addColorStop(.54, '#edf5ffe0');
      beam.addColorStop(1, '#cadaef00');
      ink.fillStyle = beam;
      ink.translate(18, 18);
      ink.rotate(Math.PI / 10);
      ink.translate(-18, -18);
      ink.fillRect(2, 17, 32, 2);
      ink.translate(18, 18);
      ink.rotate(Math.PI / 2);
      ink.translate(-18, -18);
      ink.fillRect(2, 17, 32, 2);
    }
    return sprite;
  }

  let silverSprites;

  function playDust(turn, duration) {
    const canvas = element('canvas', 'if-turn-dust');
    canvas.setAttribute('aria-hidden', 'true');
    book.append(canvas);
    const {width, height} = canvas.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio, 1.35);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ink = canvas.getContext('2d');
    if (!ink) {
      canvas.remove();
      return;
    }
    ink.scale(scale, scale);
    silverSprites ??= [dustSprite(false), dustSprite(true)];
    const mobile = narrow.matches;
    const grains = Array.from({length: mobile ? 232 : 425}, (_, index) => {
      const random = Math.random;
      const vertical = random();
      const flare = index % 23 === 0;
      return {
        x: width * (.64 + random() * .28 - Math.abs(vertical - .42) * .15),
        y: height * (.027 + vertical * .68),
        sweep: width * (.17 + .64 * random()),
        fall: height * (.115 + .27 * random()),
        delay: .055 + random() * .29,
        life: .56 + random() * .25,
        opacity: .58 + random() * .42,
        size: flare ? 9 + random() * (mobile ? 5 : 8) : 2.8 + random() ** 2 * (mobile ? 4.4 : 6.3),
        aspect: flare ? 1 : .56 + random() * .48,
        phase: 6.28 * random(),
        sprite: silverSprites[Number(flare)],
      };
    });

    function draw() {
      if (active !== turn) return;
      const progress = (turn.effects[0].currentTime ?? 0) / duration;
      if (progress >= 1) return;
      ink.clearRect(0, 0, width, height);
      const exitFade = Math.min(1, (1 - progress) / .22);
      for (const grain of grains) {
        const age = (progress - grain.delay) / grain.life;
        if (age <= 0 || age >= 1) continue;
        const drift = 1 - (1 - age) ** 2;
        const across = grain.x - grain.sweep * drift;
        const x = turn.direction > 0 ? across : width - across;
        const y = grain.y + grain.fall * age ** 1.65 + Math.sin(grain.phase + age * 5) * age * 13;
        const twinkle = .62 + .38 * Math.sin(grain.phase + age * 14) ** 2;
        const size = grain.size * (.81 + age * .31);
        const thin = size * grain.aspect;
        ink.globalAlpha = Math.min(age * 10, (1 - age) * 2.5, 1, exitFade) * grain.opacity * twinkle;
        ink.drawImage(grain.sprite, x - size / 2, y - thin / 2, size, thin);
      }
      turn.dustFrame = requestAnimationFrame(draw);
    }

    turn.dust = canvas;
    turn.dustFrame = requestAnimationFrame(draw);
  }

  function playLeaf(turn, leaf, duration, bookWidth) {
    turn.sheet = leaf.sheet;
    turn.bookWidth = bookWidth;
    leaf.sheet.style.setProperty('--if-turn-duration', `${duration}ms`);
    book.setAttribute('aria-busy', 'true');
    turn.effects = leaf.pieces.map((piece, number) => piece.animate(leaf.timings[number], {duration, fill: 'both'}));
    turn.effects[0].finished.then(() => finish(turn), () => {});
    playDust(turn, duration);
  }

  function animateTurn(turn) {
    if (active !== turn) return;
    if (reduced.matches || !book.animate) {
      finish(turn);
      return;
    }
    if (narrow.matches) {
      const {width} = spread.getBoundingClientRect();
      if (!width) {
        finish(turn);
        return;
      }
      const leaf = buildLeaf(turn, spread, element('div', 'if-mobile-paper-back'), width, true);
      turn.pages.inert = true;
      book.replaceChildren(turn.pages, leaf.sheet);
      playLeaf(turn, leaf, 780, width);
      return;
    }
    const [oldLeft, oldRight] = spread.children;
    const [newLeft, newRight] = turn.pages.children;
    const forward = turn.direction > 0;
    const front = forward ? oldRight : oldLeft;
    const back = forward ? newLeft : newRight;
    const width = oldLeft.getBoundingClientRect().width;
    if (!width) {
      finish(turn);
      return;
    }
    const leaf = buildLeaf(turn, front, back, width, false);
    const under = element('div', 'if-spread');
    under.inert = true;
    under.setAttribute('aria-hidden', 'true');
    under.append(forward ? oldLeft : newLeft.cloneNode(true), forward ? newRight.cloneNode(true) : oldRight);
    book.replaceChildren(under, leaf.sheet);
    playLeaf(turn, leaf, 940, width * 2);
  }

  function run() {
    if (active || intended === index || results.length < 2) return;
    const article = results[intended];
    const turn = {target: intended, direction, pages: pages(article, intended)};
    active = turn;
    const incoming = warm(article.image);
    if (incoming.photo.complete || reduced.matches) {
      animateTurn(turn);
    } else {
      const deadline = new Promise(resolve => setTimeout(resolve, 115));
      Promise.race([incoming.ready, deadline]).then(() => animateTurn(turn));
    }
  }

  function move(step) {
    if (results.length < 2) return;
    intended = wrap(intended + step);
    direction = step;
    run();
  }

  // Fetch a full neighbour only when a reader approaches that side or its control.
  function prepareTurn(event) {
    if (results.length < 2 || navigator.connection?.saveData) return;
    const target = event.target.closest('.if-prev, .if-next, [data-side]');
    if (!target || target.contains(event.relatedTarget) || event.target.closest('a')) return;
    const step = target.matches('.if-prev, [data-side="prev"]') ? -1 : 1;
    warm(results[wrap(intended + step)].image);
  }
  archive.addEventListener('pointerover', prepareTurn);
  archive.addEventListener('focusin', prepareTurn);
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  cataloguePrevious.addEventListener('click', () => moveCatalogue(-1));
  catalogueNext.addEventListener('click', () => moveCatalogue(1));
  find('.if-arrows').addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  archive.addEventListener('click', event => {
    catalogueOpener = event.target.closest('a.if-read-link');
    if (event.target.closest('[data-reset],.if-reset')) {
      reset();
      search.focus({preventScroll: true});
    }
  });
  book.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        event.target.closest('a, button') || event.defaultPrevented) return;
    const paper = event.target.closest('[data-side]');
    const selection = getSelection();
    if (paper && (selection?.isCollapsed !== false || !paper.contains(selection.anchorNode))) {
      move(paper.dataset.side === 'next' ? 1 : -1);
    } else if (active?.sheet && selection?.isCollapsed !== false) {
      const bounds = book.getBoundingClientRect();
      const forwardHalf = narrow.matches ? event.clientY >= bounds.top + bounds.height / 2 :
        event.clientX >= bounds.left + bounds.width / 2;
      move(forwardHalf ? 1 : -1);
    }
  });
  filters.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.filter;
    if (category === 'all') search.value = '';
    filter();
  }));
  search.addEventListener('input', () => filter());
  clear.addEventListener('click', () => { search.value = ''; filter(); search.focus(); });
  document.addEventListener('kiwifix:language', () => filter(true));
  narrow.addEventListener('change', () => {
    if (active) finish(active);
    // Keep the original link on the current page when the reader changes orientation.
    renderCatalogue(document.querySelector('#if-reader[open]') ? catalogueOpener : document.activeElement);
  });
  reduced.addEventListener('change', () => { if (active) finish(active); });
  window.addEventListener('resize', () => {
    if (active?.sheet && Math.abs(book.getBoundingClientRect().width - active.bookWidth) > 1) finish(active);
  }, {passive: true});

  filter();
  const preload = () => {
    if (narrow.matches) return; // Mobile paper has no desktop leaf textures.
    for (const side of ['left', 'right']) warm(new URL(`../assets/insights/folio-top-${side}.webp`, document.baseURI).href);
  };
  if (!navigator.connection?.saveData) {
    narrow.addEventListener('change', preload);
    if ('requestIdleCallback' in window) requestIdleCallback(preload, {timeout: 1000});
    else window.addEventListener('load', preload, {once: true});
  }
})();
