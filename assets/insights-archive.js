(() => {
  'use strict';
  const archive = document.getElementById('research-archive');
  const find = selector => archive.querySelector(selector);
  const list = find('#ka-list');
  const rows = Array.from(list.children);
  const folders = Array.from(archive.querySelectorAll('[data-archive-folder]'));
  const filters = Array.from(archive.querySelectorAll('[data-archive-filter]'));
  const input = find('#ka-search-input');
  const clear = find('#ka-search-clear');
  const heading = find('#ka-catalog-title');
  const pagination = find('#ka-pagination');
  const empty = find('#ka-empty');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 950px)');
  const pageSize = 7;
  const angles = [-2.6, -.6, 1.4, -2, 3.4];
  let topic = 'all';
  let page = 1;

  const chinese = () => document.documentElement.lang.startsWith('zh');
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}]+/gu, ' ').trim();
  const searchable = new Map(rows.map(row => [row, normalize(
    Array.from(row.querySelectorAll('[data-en][data-zh]'))
      .flatMap(element => [element.dataset.en, element.dataset.zh]).join(' ')
  )]));

  function pageButton(text, destination, last, direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ka-page-button';
    button.textContent = text;
    button.disabled = destination < 1 || destination > last;
    if (direction) button.dataset.direction = direction;
    else if (page === destination) button.setAttribute('aria-current', 'page');
    button.addEventListener('click', () => {
      page = destination;
      render();
      pagination.querySelector('[aria-current="page"]')?.focus({preventScroll: true});
    });
    return button;
  }

  function render() {
    const query = normalize(input.value);
    const terms = query.split(/\s+/u).filter(Boolean);
    const matching = rows.filter(row => {
      if (topic !== 'all' && row.dataset.topic !== topic) return false;
      const text = searchable.get(row);
      return terms.every(term => /^[a-z0-9]+$/u.test(term) ?
        text.split(/\s+/u).some(word => word.startsWith(term)) : text.includes(term));
    });
    const last = Math.max(1, Math.ceil(matching.length / pageSize));
    page = Math.min(page, last);
    const visible = matching.slice((page - 1) * pageSize, page * pageSize);
    rows.forEach(row => {
      row.hidden = !visible.includes(row);
      row.firstElementChild.classList.toggle('is-lead', row === visible[0]);
    });
    const zh = chinese();
    const activeFolder = folders.find(folder => folder.dataset.archiveFolder === topic);
    heading.textContent = query ? (zh ? '搜索结果' : 'Search results') :
      activeFolder?.getAttribute('aria-label') || (zh ? '全部文章' : 'All articles');
    empty.hidden = visible.length > 0;
    find('#ka-empty-msg').textContent = query ?
      (zh ? '没有找到相关文章。' : 'No articles match your search.') :
      (zh ? '这个分类暂无资讯。' : 'There are no articles in this topic yet.');
    find('#ka-outdoor-service').hidden = topic !== 'outdoor' || Boolean(query);
    clear.hidden = !input.value;
    find('#ka-result-count').textContent = zh ? `${matching.length} 篇文章 · ${page}/${last} 页` :
      `${matching.length} ${matching.length === 1 ? 'article' : 'articles'} · ${page}/${last}`;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.archiveFilter === topic)));
    const front = activeFolder || folders[0];
    [front, ...folders.filter(folder => folder !== front)].forEach((folder, index) => {
      folder.dataset.front = String(index === 0);
      folder.style.setProperty('--depth', index);
      folder.style.setProperty('--angle', `${angles[index]}deg`);
      folder.setAttribute('aria-pressed', String(folder === activeFolder));
    });
    const pageNumbers = Array.from({length: last}, (_, index) => pageButton(index + 1, index + 1, last));
    pagination.replaceChildren(
      pageButton(zh ? '‹ 上一页' : '‹ Prev', page - 1, last, 'prev'),
      ...pageNumbers,
      pageButton(zh ? '下一页 ›' : 'Next ›', page + 1, last, 'next')
    );
  }

  [...filters, ...folders].forEach(button => button.addEventListener('click', () => {
    topic = button.dataset.archiveFolder || button.dataset.archiveFilter;
    if (button.classList.contains('ka-all')) input.value = '';
    page = 1;
    render();
    if (mobile.matches && (button.dataset.archiveFolder || button.classList.contains('ka-all'))) {
      heading.scrollIntoView({block: 'start', behavior: reduced.matches ? 'instant' : 'smooth'});
    }
  }));
  input.addEventListener('input', () => { page = 1; render(); });
  clear.addEventListener('click', () => { input.value = ''; page = 1; render(); input.focus(); });
  find('#ka-reset').addEventListener('click', () => {
    input.value = ''; topic = 'all'; page = 1; render(); filters.find(button => button.classList.contains('ka-filter')).focus();
  });
  function applyLanguage() {
    document.querySelectorAll('.kn-reader img[data-alt-en]').forEach(img => {
      img.alt = chinese() ? img.dataset.altZh : img.dataset.altEn;
    });
    render();
  }
  document.addEventListener('kiwifix:language', applyLanguage);

  list.addEventListener('click', event => {
    const link = event.target.closest('a[data-read]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const reader = document.getElementById(`reader-${link.dataset.read}`);
    if (!reader?.showModal) return;
    event.preventDefault();
    reader.showModal();
    reader.scrollTop = 0;
  });

  if (matchMedia('(pointer: fine)').matches && !reduced.matches) {
    const deck = find('.ka-deck');
    let pointer;
    let frame = 0;
    const tilt = () => {
      const bounds = deck.getBoundingClientRect();
      const x = pointer ? Math.max(-.5, Math.min(.5, (pointer.clientX - bounds.left) / bounds.width - .5)) : 0;
      const y = pointer ? Math.max(-.5, Math.min(.5, (pointer.clientY - bounds.top) / bounds.height - .5)) : 0;
      deck.style.setProperty('--my', `${x * 7}deg`);
      deck.style.setProperty('--mx', `${y * -5}deg`);
      frame = 0;
    };
    const update = event => {
      pointer = event.type === 'pointermove' ? event : null;
      if (!frame) frame = requestAnimationFrame(tilt);
    };
    deck.addEventListener('pointermove', update, {passive: true});
    deck.addEventListener('pointerleave', update);
  }
  applyLanguage();
})();
