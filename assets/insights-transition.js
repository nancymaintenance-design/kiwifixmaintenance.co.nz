(() => {
  'use strict';

  const view = document.getElementById('insights-view');
  const hero = view.querySelector('.ka-photo-hero');
  const field = hero.querySelector('.ka-hero-photo-field');
  const archive = view.querySelector('.ka-workspace');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = matchMedia('(min-width: 951px)');
  const finePointer = matchMedia('(pointer: fine)');
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let pointer = null;
  let frame = 0;

  function positionPhoto() {
    frame = 0;
    const bounds = hero.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
    const area = field.getBoundingClientRect();
    const x = pointer ? clamp((pointer.clientX - area.left) / area.width - .5, -.5, .5) : 0;
    const y = pointer ? clamp((pointer.clientY - area.top) / area.height - .5, -.5, .5) : 0;
    const lift = -13 * clamp(window.scrollY / bounds.height, 0, 1);

    hero.style.setProperty('--photo-x', `${x * 7}px`);
    hero.style.setProperty('--photo-y', `${y * 5}px`);
    hero.style.setProperty('--photo-rx', `${-y * 1.8}deg`);
    hero.style.setProperty('--photo-ry', `${x * 2}deg`);
    hero.style.setProperty('--photo-scroll', `${lift}px`);
  }

  function queuePhoto() {
    if (!frame && desktop.matches && !reducedMotion.matches) {
      frame = requestAnimationFrame(positionPhoto);
    }
  }

  field.addEventListener('pointermove', event => {
    if (!finePointer.matches) return;
    pointer = event;
    queuePhoto();
  }, {passive: true});
  field.addEventListener('pointerleave', () => {
    pointer = null;
    queuePhoto();
  });
  window.addEventListener('scroll', queuePhoto, {passive: true});
  desktop.addEventListener('change', queuePhoto);
  reducedMotion.addEventListener('change', queuePhoto);

  if ('IntersectionObserver' in window && !reducedMotion.matches) {
    const foldEntrance = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      archive.setAttribute('data-fold-entered', '');
      foldEntrance.disconnect();
    }, {rootMargin: '0px 0px -16% 0px'});
    foldEntrance.observe(archive);
  }
  queuePhoto();
})();
