(function () {
  'use strict';

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const settle = 'cubic-bezier(.19,.76,.25,1)';

  function arrive(element, distance, delay = 0, duration = 650) {
    if (!element || motion.matches) return;
    element.animate([
      { opacity: .52, translate: `0 ${distance}px` },
      { opacity: 1, translate: '0 0' },
    ], { duration, delay, easing: settle, fill: 'backwards' });
  }

  function initMotion(root, hero) {
    const media = hero.querySelector('.rc-hero-media');
    const mainPhoto = media.querySelector('.rc-feature-photo');
    const detailPhoto = media.querySelector('.rc-feature-detail');
    if (hero.getBoundingClientRect().bottom > 0 && !location.hash) {
      arrive(hero.querySelector('.rc-project-mast'), 12, 0, 570);
      arrive(hero.querySelector('h1'), 21, 85, 670);
      arrive(hero.querySelector('.rc-lead'), 16, 170);
      arrive(hero.querySelector('.rc-actions'), 12, 220);
      arrive(mainPhoto, 34, 80, 840);
      arrive(detailPhoto, 54, 185, 895);
    }

    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let rect;
      let task = 0;
      let point;
      media.addEventListener('pointerenter', () => { rect = media.getBoundingClientRect(); });
      media.addEventListener('pointermove', event => {
        if (!rect || motion.matches || event.pointerType === 'touch') return;
        point = event;
        if (task) return;
        task = requestAnimationFrame(() => {
          task = 0;
          media.style.setProperty('--rc-look-x', `${((point.clientX - rect.left) / rect.width - .5) * 24}px`);
          media.style.setProperty('--rc-look-y', `${((point.clientY - rect.top) / rect.height - .5) * 18}px`);
        });
      });
      const reset = () => {
        cancelAnimationFrame(task);
        task = 0;
        media.style.removeProperty('--rc-look-x');
        media.style.removeProperty('--rc-look-y');
      };
      media.addEventListener('pointerleave', reset);
      motion.addEventListener('change', reset);
    }

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const movingParts = entry.target.querySelectorAll('.rc-compare-copy, .rc-compare-media, .rc-study-frame, .rc-study-panel, .rc-services, .rc-bottom');
        movingParts.forEach((part, i) => arrive(part, 30 + i * 12, 65 * i, 720));
      }
    }, { threshold: .06 });
    root.querySelectorAll('.rc-compare, .rc-study, .rc-project-close').forEach(block => observer.observe(block));
  }

  function initDust(hero) {
    const dust = hero.querySelector('.rc-silver-dust');
    if (!dust) return;

    const count = matchMedia('(max-width: 800px)').matches ? 24 : 50;
    const particles = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('i');
      const size = i % 13 === 0 ? 3 : i % 3 === 0 ? 2 : 1;
      dot.style.cssText = `--x:${(i * 53 % 97) + 1}%;--y:${(i * 23 % 87) + 2}%;--size:${size}px;` +
        `--light:${(.35 + (i * 7 % 10) / 18).toFixed(2)};--time:${7 + i % 7}s;--delay:-${i % 11}s;--drift:${(i % 10 - 4) * 4}px`;
      particles.append(dot);
    }
    dust.append(particles);

    let onScreen = false;
    const update = () => hero.classList.toggle('rc-dust-visible', onScreen && !document.hidden && !motion.matches);
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    observer.observe(hero);
    document.addEventListener('visibilitychange', update);
    motion.addEventListener('change', update);
  }

  function initStory(story) {
    const buttons = [...story.querySelectorAll('[data-rc-study-step]')];
    const frame = story.querySelector('.rc-study-image');
    const notes = [...story.querySelectorAll('.rc-study-note')];
    const caption = story.querySelector('figcaption span');
    const count = story.querySelector('.rc-study-count');
    const next = story.querySelector('.rc-study-next');
    const nextText = next?.querySelector('span');
    const track = story.querySelector('.rc-study-steps');
    const controls = story.querySelector('.rc-study-controls');
    if (!buttons.length) return;

    let current = 0;
    let requested = 0;
    let request = 0;
    let activeLayer = frame.firstElementChild;
    const localCaption = () => caption.dataset[document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'];

    function syncLanguage() {
      caption.textContent = localCaption();
      activeLayer.querySelector('img').alt = caption.textContent;
      if (nextText) {
        const restart = current === buttons.length - 1;
        nextText.dataset.en = restart ? 'Back to first photo' : 'Next photo';
        nextText.dataset.zh = restart ? '回到第一张' : '看下一张';
        nextText.textContent = document.documentElement.lang.startsWith('zh') ? nextText.dataset.zh : nextText.dataset.en;
      }
    }

    async function select(index) {
      requested = index;
      const id = ++request;
      if (current === index) return;
      const button = buttons[index];
      const preview = button.querySelector('img');
      const photo = preview.cloneNode(false);
      photo.removeAttribute('loading');
      photo.style.setProperty('--rc-crop', button.dataset.crop || '50% 50%');
      if (button.dataset.fullSrc) {
        photo.src = button.dataset.fullSrc;
        photo.width = Number(button.dataset.fullWidth);
        photo.height = Number(button.dataset.fullHeight);
      }
      try {
        await photo.decode();
      } catch {
        if (id !== request) return;
        if (!button.dataset.fullSrc) {
          requested = current;
          return;
        }
        photo.src = preview.src;
        photo.width = preview.width;
        photo.height = preview.height;
        try {
          await photo.decode();
        } catch {
          if (id === request) requested = current;
          return;
        }
      }
      if (id !== request) return;

      const direction = index >= current ? 1 : -1;
      current = index;
      for (let i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(i === index));
      notes.forEach(note => { note.hidden = note.id !== button.getAttribute('aria-controls'); });
      count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(buttons.length).padStart(2, '0')}`;
      controls.style.setProperty('--rc-progress', (index + 1) / buttons.length);
      if (track.scrollWidth > track.clientWidth) {
        const offset = button.getBoundingClientRect().left - track.getBoundingClientRect().left;
        const end = offset + button.offsetWidth - track.clientWidth;
        if (offset < 0 || end > 0) track.scrollBy({ left: offset < 0 ? offset : end, behavior: motion.matches ? 'instant' : 'smooth' });
      }
      caption.dataset.en = button.dataset.capEn;
      caption.dataset.zh = button.dataset.capZh;

      const previous = activeLayer;
      for (const child of [...frame.children]) if (child !== previous) child.remove();
      previous.setAttribute('aria-hidden', 'true');
      activeLayer = document.createElement('div');
      activeLayer.className = 'rc-study-layer';
      activeLayer.append(photo);
      frame.append(activeLayer);
      syncLanguage();

      if (motion.matches) {
        previous.remove();
        return;
      }
      const note = notes.find(item => !item.hidden);
      arrive(note, 10, 25, 410);
      const transition = activeLayer.animate([
        { opacity: .28, clipPath: direction > 0 ? 'inset(0 0 0 55%)' : 'inset(0 55% 0 0)', transform: `translateX(${direction * 20}px) scale(1.025)` },
        { opacity: 1, clipPath: 'inset(0)', transform: 'translateX(0) scale(1)' },
      ], { duration: 535, easing: settle });
      transition.finished.then(() => previous.remove(), () => previous.remove());
    }

    notes.forEach(note => { note.hidden = note.id !== buttons[0].getAttribute('aria-controls'); });
    controls.style.setProperty('--rc-progress', 1 / buttons.length);
    if (next) {
      next.hidden = false;
      next.addEventListener('click', () => select((requested + 1) % buttons.length));
    }
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
        if (target == null) return;
        event.preventDefault();
        const next = Math.max(0, Math.min(buttons.length - 1, target));
        buttons[next].focus();
        buttons[next].click();
      });
    });
    document.addEventListener('kiwifix:language', syncLanguage);
    syncLanguage();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.querySelector('.rc-case-layout');
    if (!root) return;
    const hero = root.querySelector('.rc-hero');
    initMotion(root, hero);
    initDust(hero);
    initStory(root.querySelector('.rc-story'));
  });
})();
