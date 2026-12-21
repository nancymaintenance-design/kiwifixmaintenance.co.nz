(() => {
  'use strict';

  const archive = document.querySelector('.if-archive');
  const reader = document.querySelector('#if-reader');
  if (!archive || !reader?.showModal) return;

  const content = reader.querySelector('.if-reader-article');
  const status = reader.querySelector('.if-reader-status');
  let request;
  let opener;

  function changeHeading(original, tag) {
    const heading = document.createElement(tag);
    for (const {name, value} of original.attributes) heading.setAttribute(name, value);
    heading.append(...original.childNodes);
    original.replaceWith(heading);
    return heading;
  }

  function buildArticle(html, url) {
    const template = document.createElement('template');
    template.innerHTML = html;
    const article = template.content.querySelector('article.kf-research-article');
    const intro = article?.querySelector('.p-hero-copy');
    const title = intro?.querySelector('h1');
    const photo = article?.querySelector('.p-hero-photographic img');
    const body = article?.querySelector('.p-guide-copy');
    if (!title || !photo || !body || !intro.querySelector('address') || !body.querySelector('footer address')) {
      throw new Error('Article is incomplete');
    }

    changeHeading(title, 'h2').id = 'if-reader-title';
    body.querySelectorAll('h2').forEach(heading => changeHeading(heading, 'h3'));
    intro.className = 'if-reader-intro';
    body.className = 'if-reader-copy';
    photo.src = new URL(photo.getAttribute('src'), url).href;
    const cover = document.createElement('div');
    cover.className = 'kn-reader-hero';
    cover.append(photo);
    const paper = document.createElement('div');
    paper.className = 'kn-reader-content';
    paper.append(intro, body);
    article.replaceChildren(cover, paper);

    const language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
    for (const node of article.querySelectorAll('[data-en][data-zh]')) node.textContent = node.dataset[language];
    return article;
  }

  async function openArticle(event) {
    const link = event.target.closest('a.if-read-link, a.if-paper-read');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || link.origin !== location.origin) return;

    event.preventDefault();
    request?.abort();
    const current = new AbortController();
    request = current;
    opener = link;
    const url = link.href;
    reader.removeAttribute('aria-labelledby');
    reader.setAttribute('aria-label', document.documentElement.lang.startsWith('zh') ? '阅读文章' : 'Read article');
    content.replaceChildren();
    status.hidden = false;
    reader.showModal();
    reader.scrollTop = 0;

    try {
      const response = await fetch(url, {signal: current.signal, cache: 'no-cache'});
      if (!response.ok) throw new Error(`Article returned HTTP ${response.status}`);
      const html = await response.text();
      if (request !== current || !reader.open) return;
      content.replaceChildren(buildArticle(html, response.url || url));
      reader.setAttribute('aria-labelledby', 'if-reader-title');
      status.hidden = true;
      reader.scrollTop = 0;
    } catch (error) {
      if (request !== current || !reader.open || current.signal.aborted) return;
      console.warn('Could not open the article in the reading window.', error);
      location.assign(url);
    }
  }

  archive.addEventListener('click', openArticle);
  reader.addEventListener('click', event => {
    if (event.target !== reader) return;
    const bounds = reader.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) reader.close();
  });
  reader.addEventListener('close', () => {
    if (reader.open) return;
    request?.abort();
    content.replaceChildren();
    status.hidden = true;
    if (opener?.isConnected) opener.focus({preventScroll: true});
  });
})();
