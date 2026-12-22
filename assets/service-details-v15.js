(() => {
  'use strict';

  const root = document.querySelector('[data-kf-v15-page]');
  if (!root) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const all = selector => [...root.querySelectorAll(selector)];
  const hotspots = all('[data-kfd-hotspot]');

  function tabs(tabSelector, panelSelector, onSelect = () => {}) {
    const buttons = all(tabSelector);
    const panels = all(panelSelector);

    function select(index, focus = false) {
      if (!buttons[index] || !panels[index]) return;
      buttons.forEach((button, i) => {
        const selected = i === index;
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
      });
      if (focus) buttons[index].focus({preventScroll: true});
      onSelect(index, panels[index]);
    }

    buttons.forEach((button, index) => {
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        const destinations = {
          ArrowRight: (index + 1) % buttons.length,
          ArrowDown: (index + 1) % buttons.length,
          ArrowLeft: (index + buttons.length - 1) % buttons.length,
          ArrowUp: (index + buttons.length - 1) % buttons.length,
          Home: 0,
          End: buttons.length - 1,
        };
        if (!Object.hasOwn(destinations, event.key)) return;
        event.preventDefault();
        select(destinations[event.key], true);
      });
    });
    select(0);
    return {select, panels};
  }

  const problems = root.querySelector('#problems');
  const issues = tabs('[data-kfd-issue-tab]', '[data-kfd-issue-panel]', (index, panel) => {
    hotspots.forEach((hotspot, i) => hotspot.setAttribute('aria-pressed', String(i === index)));
    if (problems.getBoundingClientRect().top < innerHeight + 480 || index !== 0) {
      panel.querySelectorAll('img[loading="lazy"]').forEach(image => { image.loading = 'eager'; });
    }
  });
  if ('IntersectionObserver' in window) {
    const prewarm = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      problems.querySelectorAll('img[loading="lazy"]').forEach(image => { image.loading = 'eager'; });
      prewarm.disconnect();
    }, {rootMargin: '480px'});
    prewarm.observe(problems);
  }
  hotspots.forEach((hotspot, index) => hotspot.addEventListener('click', event => {
    event.preventDefault();
    issues.select(index);
    problems.scrollIntoView({behavior: reducedMotion.matches ? 'instant' : 'smooth'});
  }));

  function showDeepLink() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    if (!target || !root.contains(target)) return;
    target.closest('details')?.setAttribute('open', '');
    const index = issues.panels.findIndex(panel => panel.contains(target));
    if (index >= 0 && issues.panels[index].hidden) {
      issues.select(index);
      target.scrollIntoView({block: 'start', behavior: 'instant'});
    }
  }
  showDeepLink();
  window.addEventListener('hashchange', showDeepLink);

  const images = all('img[data-alt-en][data-alt-zh]');
  function localiseImages() {
    const language = document.documentElement.lang.startsWith('zh') ? 'altZh' : 'altEn';
    images.forEach(image => { image.alt = image.dataset[language]; });
  }
  localiseImages();
  document.addEventListener('kiwifix:language', localiseImages);

  const faqs = all('.kfe-faq-list details, .kfd-faq-list details, .kf-topic-faq details, .kf-roof-faq details');
  faqs.forEach(item => item.addEventListener('toggle', () => {
    if (item.open) faqs.forEach(other => { if (other !== item) other.open = false; });
  }));

  const nav = all('.kfd-toc a[href^="#"]');
  const sections = nav.map(link => document.getElementById(link.hash.slice(1)));
  const header = document.getElementById('site-header');
  const rail = root.querySelector('.kfd-toc');
  let active = -1;
  let pending = -1;
  let idle = 0;
  let frame = 0;
  let resized = false;

  // Move only the horizontal rail. scrollIntoView would also move the document.
  function revealLink(link) {
    if (!rail || !link || rail.scrollWidth <= rail.clientWidth) return;
    const bounds = rail.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    const inset = rail.clientLeft + parseFloat(getComputedStyle(rail).paddingLeft);
    const left = item.left - bounds.left - inset;
    const right = item.right - bounds.right + inset;
    if (left < -0.5 || right > 0.5) {
      rail.scrollLeft += left < -0.5 ? Math.floor(left) : Math.ceil(right);
    }
  }

  function markSection(index, reveal = false) {
    if (index !== active) {
      active = index;
      nav.forEach((link, i) => {
        link.classList.toggle('is-current', i === active);
        if (i === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      reveal = true;
    }
    // Leave the user's horizontal swipe alone between section changes.
    if (reveal) revealLink(nav[index]);
  }

  function resumeTracking() {
    if (pending < 0) return;
    clearTimeout(idle);
    pending = -1;
    updateNavigation();
  }

  function followLink(index) {
    if (!sections[index]) return resumeTracking();
    pending = index;
    // Fallback for a cancelled jump with no scroll event. A slow frame while
    // loading a long article must not release the selection mid-animation.
    clearTimeout(idle);
    idle = setTimeout(resumeTracking, 2500);
    markSection(index, true);
    updateNavigation();
  }

  function interruptJump(event) {
    if (pending < 0 || (event.type === 'pointerdown' && rail.contains(event.target))) return;
    if (event.type === 'keydown' && !['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape', 'Tab'].includes(event.key)) return;
    // Chrome can keep animating the anchor jump after the user's first scroll.
    window.scrollTo({top: window.scrollY, behavior: 'instant'});
    resumeTracking();
  }

  function updateNavigation() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const top = (header?.offsetHeight || 80) + 120;
      let current = 0;
      sections.forEach((section, index) => {
        if (section && section.getBoundingClientRect().top <= top) current = index;
      });
      // A native smooth anchor jump can pass several sections. Keep its destination
      // selected until arrival or interruption.
      if (current === pending) {
        clearTimeout(idle);
        pending = -1;
      }
      markSection(pending >= 0 ? pending : current, resized);
      resized = false;
    });
  }

  function refreshRail() {
    resized = true;
    updateNavigation();
  }

  nav.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (pending >= 0 && pending !== index) {
        window.scrollTo({top: window.scrollY, behavior: 'instant'});
      }
      followLink(index);
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) revealLink(link);
    });
  });
  window.addEventListener('hashchange', () => followLink(nav.findIndex(link => link.hash === location.hash)));
  for (const type of ['pointerdown', 'wheel', 'keydown']) {
    window.addEventListener(type, interruptJump, {passive: true});
  }
  window.addEventListener('scroll', updateNavigation, {passive: true});
  window.addEventListener('resize', refreshRail, {passive: true});
  document.addEventListener('kiwifix:language', refreshRail);
  document.fonts?.ready.then(refreshRail);
  if ('ResizeObserver' in window) new ResizeObserver(updateNavigation).observe(root);
  refreshRail();

  const view = root.querySelector('.kfd-photo-view');
  const slider = root.querySelector('[data-kfd-zoom]');
  const photo = view?.querySelector('img');
  if (view && slider && photo) {
    const thumbs = all('[data-kfd-thumb]');
    const updateZoom = () => view.style.setProperty('--zoom', String(Number(slider.value) / 100));
    slider.addEventListener('input', updateZoom);
    view.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return;
      const bounds = view.getBoundingClientRect();
      view.style.setProperty('--mx', `${100 * (event.clientX - bounds.left) / bounds.width}%`);
      view.style.setProperty('--my', `${100 * (event.clientY - bounds.top) / bounds.height}%`);
    }, {passive: true});
    view.addEventListener('pointerleave', () => {
      view.style.removeProperty('--mx');
      view.style.removeProperty('--my');
    });
    thumbs.forEach(button => button.addEventListener('click', () => {
      const image = button.querySelector('img');
      photo.src = image.src;
      photo.dataset.altEn = image.dataset.altEn;
      photo.dataset.altZh = image.dataset.altZh;
      localiseImages();
      thumbs.forEach(thumb => thumb.setAttribute('aria-pressed', String(thumb === button)));
      slider.value = '100';
      updateZoom();
    }));
    updateZoom();
  }
})();
