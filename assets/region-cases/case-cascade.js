(() => {
  'use strict';

  const root = document.querySelector('.kfo-case');
  if (!root) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = [...root.querySelectorAll('[data-stage]')];
  const photos = [...root.querySelectorAll('[data-work-photo]')];
  const photoGroups = [...root.querySelectorAll('[data-stage-photos]')];
  const caption = root.querySelector('[data-current-caption]');
  const workbench = root.querySelector('[data-workbench]');
  let active = 0;
  let pendingPhoto = 0;

  function activePhoto() {
    return photos.length === 1 ? photos[0] : photos[active];
  }

  function syncLanguage() {
    const zh = document.documentElement.lang.startsWith('zh');
    root.querySelectorAll('img[data-label-en]').forEach(img => {
      img.alt = zh ? img.dataset.labelZh : img.dataset.labelEn;
    });
    const image = activePhoto().querySelector('img');
    caption.dataset.en = image.dataset.labelEn;
    caption.dataset.zh = image.dataset.labelZh;
    caption.textContent = zh ? caption.dataset.zh : caption.dataset.en;
  }

  function select(index) {
    pendingPhoto++;
    active = index;
    workbench.dataset.active = String(index);
    buttons.forEach((button, current) => button.setAttribute('aria-pressed', String(current === index)));
    photos.forEach(photo => photo.classList.toggle('is-active', photo === activePhoto()));
    photoGroups.forEach(group => { group.hidden = Number(group.dataset.stagePhotos) !== index; });
    syncLanguage();
  }

  async function selectPhoto(button, group) {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const version = ++pendingPhoto;
    const frame = activePhoto();
    const original = frame.querySelector('img');
    const image = new Image(Number(button.dataset.width), Number(button.dataset.height));
    image.src = button.dataset.fullSrc;
    image.dataset.labelEn = button.dataset.labelEn;
    image.dataset.labelZh = button.dataset.labelZh;
    try {
      await image.decode();
    } catch {
      return;
    }
    if (version !== pendingPhoto) return;
    original.replaceWith(image);
    group.querySelectorAll('button').forEach(choice => choice.setAttribute('aria-pressed', String(choice === button)));
    syncLanguage();
    if (!motion.matches) image.animate([{opacity: .45}, {opacity: 1}], {duration: 310, easing: 'ease-out'});
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', event => {
      const next = { ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (next == null) return;
      event.preventDefault();
      const target = Math.max(0, Math.min(next, buttons.length - 1));
      buttons[target].focus();
      select(target);
    });
  });
  root.querySelectorAll('[data-open-stage]').forEach(link => link.addEventListener('click', () => select(Number(link.dataset.openStage))));
  photoGroups.forEach(group => group.addEventListener('click', event => {
    const choice = event.target.closest('[data-full-src]');
    if (choice) selectPhoto(choice, group);
  }));
  document.addEventListener('kiwifix:language', syncLanguage);
  syncLanguage();

  const fern = root.querySelector('.kfo-fern');
  const dust = fern.querySelector('.kfo-fern-particles');
  const stars = document.createDocumentFragment();
  const particleCount = matchMedia('(max-width: 690px)').matches ? 24 : 34;
  for (let i = 0; i < particleCount; i++) {
    const star = document.createElement('i');
    const x = 3 + i * 19 % 92;
    const y = Math.round(77 - x * .55 + (i * 23 % 45) - 22);
    const size = i % 8 === 0 ? 2.6 : i % 3 === 0 ? 1.8 : 1.1;
    star.style.cssText = `--x:${x}%;--y:${y}%;--size:${size}px;--delay:-${(i * 1.17) % 9}s;--time:${5.5 + i % 6}s;--glow:${i % 3 === 0 ? '.92' : '.63'}`;
    stars.append(star);
  }
  dust.append(stars);
  let fernVisible = false;
  const updateDust = () => fern.classList.toggle('has-drift', fernVisible && !document.hidden && !motion.matches);
  new IntersectionObserver(([entry]) => {
    fernVisible = entry.isIntersecting;
    updateDust();
  }).observe(fern);
  document.addEventListener('visibilitychange', updateDust);
  motion.addEventListener('change', updateDust);

  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      if (motion.matches) return;
      const arrival = target.dataset.arrive === 'lead' ? 42 : 64;
      target.animate([
        { opacity: .32, transform: `translate3d(0, ${arrival}px, 0) scale(.96)` },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ], { duration: 790, easing: 'cubic-bezier(.2,.64,.21,1)' });
    });
  }, { threshold: .13 });
  root.querySelectorAll('[data-arrive]').forEach(target => observer.observe(target));
})();
