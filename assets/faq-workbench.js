(() => {
  'use strict';

  const faq = document.getElementById('faq-view');
  if (!faq) return;

  const find = selector => faq.querySelector(selector);
  const track = find('.fq-shutter-track');
  const cards = [...track.children];
  const allQuestions = find('.fq-all');
  const header = document.getElementById('site-header');
  const search = find('#kn-faq-search');
  const clear = find('#kn-search-clear');
  const answers = find('#faq-answers');
  const group = find('#kn-faq-group');
  const count = find('#kn-faq-count');
  const empty = find('#kn-no-result');
  const index = find('.fq-question-index');
  const rail = find('.fq-index-items');
  const context = find('.kn-context');
  const photo = find('#kn-context-img');
  const contextTitle = find('#kn-context-title');
  const contextCopy = find('#kn-context-copy');
  const serviceLink = find('#kn-context-service');
  const gallery = find('.fq-shutter-wrap');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 800px)');
  const topics = new Map(cards.map(card => [card.dataset.qfilter, card]));
  const language = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const normalise = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const aliases = new Map([
    ['屋顶漏水', '屋面 漏水'], ['屋面漏水', '屋面 漏水'], ['淋浴漏水', '淋浴间 漏水'],
    ['淋浴间漏水', '淋浴间 漏水'], ['浴室防水', '浴室 防水'], ['雨水槽', '天沟'],
    ['热泵空调', '热泵'], ['申请报价', '报价'], ['regrouting', 'regrout'], ['spouting', 'gutter'],
  ]);
  const questions = [...faq.querySelectorAll('details[data-qcat]')].map(node => ({
    node,
    label: node.querySelector('summary span'),
    copy: node.querySelector('.kn-faq-answer p'),
    corpus: normalise([node.dataset.kw, ...[...node.querySelectorAll('[data-en][data-zh]')]
      .flatMap(el => [el.dataset.en, el.dataset.zh])].join(' ')),
  }));

  let category = 'roof';
  let shown = [];
  let active;
  let quickTerm;
  let seriesAnimation;
  let photoAnimation;
  let beamFrame = 0;
  let scrollTimer = 0;
  let railSignature = '';

  const words = (en, zh) => language() === 'zh' ? zh : en;
  const scrollBehaviour = () => reduced.matches ? 'instant' : 'smooth';
  const localise = (node, stem) => node.dataset[stem + words('En', 'Zh')];

  const dock = document.createElement('div');
  const dockNav = document.createElement('nav');
  const dockList = document.createElement('div');
  const morphLayer = document.createElement('div');
  const fallDuration = 1540;
  const dropInterval = 54;
  let dockMotion;
  dock.className = 'fq-topic-dock';
  dock.inert = true;
  dock.style.setProperty('--fq-fall-duration', `${fallDuration}ms`);
  dockNav.className = 'fq-topic-dock-nav';
  dockList.className = 'fq-topic-dock-list';
  morphLayer.className = 'fq-dock-morphs';
  morphLayer.setAttribute('aria-hidden', 'true');
  const dockButtons = cards.map((card, index) => {
    const button = document.createElement('button');
    const drop = document.createElement('span');
    const label = document.createElement('span');
    const image = card.querySelector('img');
    const thumbnail = image.getAttribute('srcset')?.trim().split(/\s+/)[0] || image.getAttribute('src');
    button.type = 'button';
    button.className = 'fq-dock-button';
    button.dataset.qfilter = card.dataset.qfilter;
    button.setAttribute('aria-controls', answers.id);
    button.style.setProperty('--fq-drop-delay', `${index * dropInterval}ms`);
    drop.className = 'fq-dock-drop';
    drop.setAttribute('aria-hidden', 'true');
    drop.style.setProperty('--fq-drop-photo', `url("${thumbnail}")`);
    label.className = 'fq-dock-label';
    button.append(drop, label);
    dockList.append(button);
    return button;
  });
  dockNav.append(dockList);
  dock.append(dockNav, morphLayer);
  answers.prepend(dock);
  const filters = [...cards, ...dockButtons, allQuestions];

  function settleDock() {
    if (!dockMotion) return;
    const animations = dockMotion;
    dockMotion = undefined;
    dock.classList.remove('is-settling');
    animations.forEach(animation => animation.cancel());
    morphLayer.replaceChildren();
  }

  function morphCards(headerBottom) {
    if (reduced.matches || !morphLayer.animate) return;

    const origin = dock.getBoundingClientRect();
    const viewport = dockList.getBoundingClientRect();
    const destinations = dockButtons.map(button => ({
      pill: button.getBoundingClientRect(),
      bead: button.querySelector('.fq-dock-drop').getBoundingClientRect(),
    }));
    const sources = cards.map(card => card.getBoundingClientRect());
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const top = headerBottom - origin.top;
    const animations = [];
    dockMotion = animations;
    dock.classList.add('is-settling');

    cards.forEach((card, i) => {
      const {pill, bead} = destinations[i];
      // The horizontal rail may have additional categories beyond the phone's viewport.
      if (pill.right <= viewport.left || pill.left >= viewport.right) return;

      const source = sources[i];
      const width = clamp(source.width * .7, 63, 168);
      const height = clamp(source.height * .33, 72, 116);
      const startX = clamp(source.left + source.width / 2, origin.left, origin.right) - origin.left;
      const beadX = bead.left + bead.width / 2 - origin.left;
      const beadY = bead.top + bead.height / 2 - origin.top;
      const pillX = pill.left + pill.width / 2 - origin.left;
      const pillY = pill.top + pill.height / 2 - origin.top;
      const face = document.createElement('div');
      const image = card.querySelector('img');
      face.className = 'fq-card-morph';
      face.dataset.sourceTopic = card.dataset.qfilter;
      face.dataset.active = card.getAttribute('aria-pressed');
      face.style.width = `${width}px`;
      face.style.height = `${height}px`;
      face.style.backgroundImage = `url("${image.currentSrc || image.src}")`;
      face.append(card.querySelector('.fq-topic-label').textContent);
      morphLayer.append(face);

      const pose = (x, y, w, h, angle = 0) =>
        `translate(${x - width / 2}px, ${y - height / 2}px) rotate(${angle}deg) scale(${w / width}, ${h / height})`;
      const round = '50%';
      const point = '65% 14% 65% 65%';

      const animation = face.animate([
        {offset: 0, opacity: .24, color: '#f4f9f8', borderRadius: '21px',
          transform: pose(startX, top - height * .24, width, height), easing: 'ease-out'},
        {offset: .19, opacity: .96, color: '#f4f9f8', borderRadius: '23px',
          transform: pose(startX, top + 3, width * .87, height * .9), easing: 'cubic-bezier(.56,.02,.72,.42)'},
        {offset: .44, opacity: 1, color: 'transparent', borderRadius: point,
          transform: pose(startX + (beadX - startX) * .47, top + 15, 35, 49, -40), easing: 'ease-in'},
        {offset: .64, opacity: 1, color: 'transparent', borderRadius: point,
          transform: pose(beadX, beadY - 9, 22, 32, -45), easing: 'cubic-bezier(.4,0,.8,.45)'},
        {offset: .73, opacity: 1, color: 'transparent', borderRadius: round,
          transform: pose(beadX + 4, beadY + 7, 33, 15), easing: 'cubic-bezier(.12,.7,.25,1)'},
        {offset: .88, opacity: .67, color: 'transparent', borderRadius: round,
          transform: pose(pillX, pillY + 3, pill.width * .94, pill.height * .64), easing: 'ease-out'},
        {offset: 1, opacity: 0, color: 'transparent', borderRadius: '12px',
          transform: pose(pillX, pillY, pill.width, pill.height)},
      ], {duration: fallDuration, delay: i * dropInterval, fill: 'both'});
      animations.push(animation);
    });

    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (dockMotion === animations) settleDock();
    });
  }

  function keepTopicInView(button, behavior) {
    if (!button || dock.inert) return;
    const bounds = dockList.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    const left = item.left - bounds.left - 7;
    const right = item.right - bounds.right + 7;
    if (left < 0 || right > 0) dockList.scrollBy({left: left < 0 ? left : right, behavior});
  }

  function syncDock(cardBounds) {
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    const visible = cardBounds.bottom <= headerBottom + 1
      && answers.getBoundingClientRect().bottom > headerBottom + dock.offsetHeight;
    if (visible === !dock.inert) return;

    if (!visible && dock.contains(document.activeElement)) {
      topics.get(document.activeElement.dataset.qfilter)?.focus({preventScroll: true});
    }
    dock.inert = !visible;
    dock.classList.toggle('is-docked', visible);
    if (visible) {
      keepTopicInView(dockButtons.find(button => button.dataset.qfilter === category), 'instant');
      morphCards(headerBottom);
    } else if (cardBounds.bottom > headerBottom && narrow.matches) {
      const selected = topics.get(category);
      if (selected?.getAttribute('aria-pressed') === 'true') {
        track.scrollTo({left: selected.offsetLeft - 2, behavior: 'instant'});
      }
    }
    if (!visible) settleDock();
  }

  function jumpToAnswers(behavior = scrollBehaviour(), keyboard = false) {
    clearTimeout(scrollTimer);
    if (keyboard) {
      // Move the keyboard with the jump. Keep the existing scroll and dock animation in charge.
      const result = shown.length ? rail.querySelector('[aria-pressed="true"]') : empty;
      if (result === empty) empty.tabIndex = -1;
      result?.focus({preventScroll: true});
    }
    const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
    const answerTop = answers.getBoundingClientRect().top - 4;
    const cardBottom = track.getBoundingClientRect().bottom + 2;
    window.scrollTo({top: window.scrollY + Math.max(answerTop, cardBottom) - headerBottom, behavior});
  }

  function updateBeam() {
    if (beamFrame) return;
    beamFrame = requestAnimationFrame(() => {
      beamFrame = 0;
      const selected = cards.find(card => card.getAttribute('aria-pressed') === 'true');
      const bounds = track.getBoundingClientRect();
      syncDock(bounds);
      if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
      const edge = selected?.getBoundingClientRect() ?? bounds;
      const left = Math.max(0, edge.left - bounds.left);
      const right = Math.min(bounds.width, edge.right - bounds.left);
      const depth = reduced.matches ? 0 : Math.max(0, Math.min(1, (innerHeight * .55 - bounds.top) / (innerHeight * .65)));
      gallery.style.setProperty('--beam-x', `${left}px`);
      gallery.style.setProperty('--beam-w', `${Math.max(0, right - left)}px`);
      gallery.style.setProperty('--scroll-depth', depth.toFixed(3));
    });
  }

  function paintAnswer(animate) {
    if (!active) return;
    const section = topics.get(active.node.dataset.qcat);
    const text = active.copy.dataset[language()];
    const lead = text.match(/^(.+?[。！？.!?])([\s\S]*)$/);
    if (lead && lead[2].trim() && lead[1].length <= words(45, 20)) {
      const title = document.createElement('span');
      const rest = document.createElement('span');
      title.className = 'fq-answer-lead';
      rest.className = 'fq-answer-rest';
      title.textContent = lead[1];
      rest.textContent = lead[2];
      active.copy.replaceChildren(title, rest);
    } else {
      active.copy.textContent = text;
    }

    contextTitle.textContent = localise(section, 'contextTitle');
    contextCopy.textContent = localise(section, 'contextCopy');
    photo.alt = localise(section, 'contextAlt');
    serviceLink.href = section.dataset.contextHref;
    serviceLink.firstElementChild.textContent = section.dataset.contextHref === '/contact/'
      ? words('Contact our team', '联系我们') : words('View service', '查看相关服务');
    if (photo.getAttribute('src') !== section.dataset.contextPhoto) {
      photo.src = section.dataset.contextPhoto;
      photoAnimation?.cancel();
      if (animate && !reduced.matches) {
        photoAnimation = photo.animate([{opacity: .65}, {opacity: 1}], {duration: 360, easing: 'ease-out'});
      }
    }
    if (animate && !reduced.matches) {
      seriesAnimation?.cancel();
      seriesAnimation = active.node.animate(
        [{opacity: .55, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}],
        {duration: 310, easing: 'cubic-bezier(.2,.75,.3,1)'},
      );
    }
  }

  function select(question, animate = true) {
    const changed = question !== active;
    active = question;
    for (const item of questions) item.node.open = item === active;
    for (const button of rail.children) {
      button.setAttribute('aria-pressed', String(button.dataset.fqTarget === active?.node.id));
    }
    paintAnswer(animate && changed);
  }

  function render(preferred = active, animate = true) {
    const query = normalise(search.value);
    const term = aliases.get(query) ?? query;
    const filter = term ? 'all' : category;
    shown = questions.filter(item => {
      const matches = term.split(' ').every(part => item.corpus.includes(part));
      const visible = matches && (filter === 'all' || filter === item.node.dataset.qcat);
      item.node.hidden = !visible;
      return visible;
    });
    filters.forEach(button => button.setAttribute('aria-pressed', String(!term && button.dataset.qfilter === filter)));
    dockNav.setAttribute('aria-label', words('FAQ topics', '常见问题分类'));
    dockButtons.forEach((button, i) => {
      button.querySelector('.fq-dock-label').textContent = cards[i].querySelector('.fq-topic-label').dataset[language()];
    });
    const selected = cards.findIndex(card => card.dataset.qfilter === filter);
    cards.forEach((card, i) => {
      card.dataset.fqFold = selected < 0 ? 'flat' : i < selected ? 'before' : i > selected ? 'after' : 'active';
    });
    group.textContent = term ? words('Search results', '搜索结果') : filter === 'all' ? words('All questions', '全部问题')
      : topics.get(filter).querySelector('.fq-topic-label').dataset[language()];
    count.textContent = words(`${shown.length} ${shown.length === 1 ? 'question' : 'questions'}`, `${shown.length} 个问题`);
    faq.dataset.noResults = String(shown.length === 0);
    index.hidden = context.hidden = !shown.length;
    empty.hidden = shown.length > 0;
    clear.disabled = !search.value;

    const signature = `${language()}|${shown.map(item => item.node.id).join(' ')}`;
    if (railSignature !== signature) {
      railSignature = signature;
      rail.replaceChildren(...shown.map(item => {
        const button = document.createElement('button');
        const label = document.createElement('span');
        button.type = 'button';
        button.dataset.fqTarget = item.node.id;
        button.setAttribute('aria-controls', item.node.id);
        label.textContent = item.label.dataset[language()];
        button.append(label);
        return button;
      }));
    }
    select(shown.includes(preferred) ? preferred : shown[0], animate);
    updateBeam();
  }

  filters.forEach(button => button.addEventListener('click', event => {
    clearTimeout(scrollTimer);
    category = button.dataset.qfilter;
    search.value = '';
    quickTerm = undefined;
    render(undefined);
    if (dockButtons.includes(button)) {
      keepTopicInView(button, scrollBehaviour());
      jumpToAnswers();
      return;
    }
    if (!cards.includes(button)) return;
    const keyboard = event.detail === 0 && document.activeElement === button;
    scrollTimer = setTimeout(() => {
      if (keyboard && document.activeElement !== button) return;
      if (narrow.matches) track.scrollTo({left: button.offsetLeft - 2, behavior: scrollBehaviour()});
      jumpToAnswers(scrollBehaviour(), keyboard);
    }, reduced.matches ? 0 : 400);
  }));

  dockNav.addEventListener('keydown', event => {
    const index = dockButtons.indexOf(event.target);
    if (index < 0) return;
    const next = {Home: 0, End: dockButtons.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const button = dockButtons[Math.max(0, Math.min(dockButtons.length - 1, next))];
    button.focus({preventScroll: true});
    keepTopicInView(button, scrollBehaviour());
  });
  dockNav.addEventListener('pointerdown', settleDock);
  dockNav.addEventListener('focusin', settleDock);

  search.addEventListener('input', () => {
    clearTimeout(scrollTimer);
    quickTerm = undefined;
    render();
  });
  search.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) jumpToAnswers(scrollBehaviour(), true);
  });
  clear.addEventListener('click', () => {
    clearTimeout(scrollTimer);
    quickTerm = undefined;
    search.value = '';
    render();
    search.focus();
  });
  faq.querySelectorAll('[data-quick-en]').forEach(button => button.addEventListener('click', event => {
    quickTerm = button;
    search.value = localise(button, 'quick');
    render();
    jumpToAnswers(scrollBehaviour(), event.detail === 0);
  }));

  // Reveal keyboard focus inside the phone's horizontal rail or the desktop question list.
  rail.addEventListener('focusin', event => {
    const button = event.target;
    if (!button.matches('button:focus-visible')) return;
    const bounds = rail.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    const left = item.left - bounds.left;
    const top = item.top - bounds.top;
    const inset = 5; // 2px focus outline plus its 3px offset
    const dx = left < inset ? left - inset : Math.max(0, left + item.width + inset - rail.clientWidth);
    const dy = top < inset ? top - inset : Math.max(0, top + item.height + inset - rail.clientHeight);
    if (dx || dy) rail.scrollBy({left: dx, top: dy, behavior: 'instant'});
  });
  rail.addEventListener('click', event => {
    const button = event.target.closest('[data-fq-target]');
    if (button) select(shown.find(item => item.node.id === button.dataset.fqTarget));
  });
  rail.addEventListener('keydown', event => {
    const buttons = [...rail.children];
    const at = buttons.indexOf(event.target);
    if (at < 0) return;
    const moves = {Home: 0, End: buttons.length - 1, ArrowUp: at - 1, ArrowLeft: at - 1, ArrowDown: at + 1, ArrowRight: at + 1};
    if (!Object.hasOwn(moves, event.key)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(buttons.length - 1, moves[event.key]));
    buttons[next].focus();
    select(shown[next]);
  });

  questions.forEach(({node}) => {
    node.querySelector('summary').addEventListener('click', event => event.preventDefault());
  });

  function openFragment() {
    const item = questions.find(({node}) => `#${node.id}` === location.hash);
    if (!item) return false;
    search.value = '';
    quickTerm = undefined;
    category = item.node.dataset.qcat;
    render(item, false);
    requestAnimationFrame(() => jumpToAnswers('instant'));
    return true;
  }

  document.addEventListener('kiwifix:language', () => {
    settleDock();
    if (quickTerm) search.value = localise(quickTerm, 'quick');
    render(active, false);
    keepTopicInView(dockButtons.find(button => button.dataset.qfilter === category), 'instant');
  });
  window.addEventListener('hashchange', openFragment);
  track.addEventListener('scroll', updateBeam, {passive: true});
  window.addEventListener('scroll', updateBeam, {passive: true});
  window.addEventListener('resize', () => {
    settleDock();
    updateBeam();
  }, {passive: true});
  reduced.addEventListener('change', settleDock);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(updateBeam);
    cards.forEach(card => observer.observe(card));
    observer.observe(answers);
    if (header) observer.observe(header);
  }

  faq.classList.add('fq-read-enhanced');
  if (!openFragment()) render(undefined, false);
})();
