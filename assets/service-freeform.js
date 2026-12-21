(() => {
  'use strict';
  const section = document.querySelector('.kf-freeform');
  if (!section) return;

  const stage = section.querySelector('.kf-freeform-stage');
  const cards = [...stage.querySelectorAll('.kf-freeform-card')];
  const photos = cards.map(card => card.querySelector('button'));
  const directory = section.querySelector('.kf-freeform-panels');
  const panels = [...directory.querySelectorAll('.kf-freeform-panel')];
  const nav = section.querySelector('.kf-freeform-nav');
  const choices = [...nav.querySelectorAll('button')];
  const artwork = cards.map(card => card.querySelector('.kf-service-photo'));
  const controls = cards.map(card => card.querySelectorAll('.kf-freeform-caption,.kf-freeform-photo-link,.kf-freeform-grip'));
  const reflows = new Map();
  const narrow = matchMedia('(max-width: 760px)');
  const pointer = matchMedia('(pointer: fine) and (hover: hover)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Each row is a separate composition: x, y, width, height, rotation.
  const wideLayouts = [
    [[.24,.07,.46,.67,-1.1],[.725,.028,.27,.365,2.8],[.015,.055,.192,.77,-3.1],[.686,.425,.305,.52,-1.5],[.225,.747,.393,.234,2.4]],
    [[.018,.565,.367,.382,-2.35],[.135,.03,.605,.522,-.65],[.768,.105,.212,.645,2.6],[.414,.635,.30,.338,2.1],[.742,.766,.249,.211,-2.2]],
    [[.025,.055,.36,.415,-2.6],[.07,.51,.307,.419,1.9],[.411,.025,.315,.926,-1.25],[.756,.045,.237,.527,2.9],[.733,.652,.254,.309,-2.1]],
    [[.751,.03,.238,.408,2.6],[.685,.636,.31,.35,-2.3],[.012,.077,.209,.791,-2.55],[.245,.019,.477,.745,1.3],[.245,.812,.365,.174,-1.4]],
    [[.02,.435,.322,.535,1.9],[.024,.035,.345,.341,-2.45],[.572,.715,.189,.26,2.6],[.788,.705,.197,.275,-1.8],[.393,.055,.577,.607,-.9]]
  ];
  const narrowSlots = [
    [.018,.025,.963,.37,-.9],
    [.018,.426,.44,.30,-2.2],
    [.516,.42,.466,.23,2.2],
    [.06,.765,.43,.21,1.1],
    [.535,.69,.445,.30,-1.6]
  ];

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const allowsDrag = () => !narrow.matches && pointer.matches;
  const allowsMotion = () => !reduced.matches && !document.documentElement.classList.contains('fx-motion-paused');
  const entryDelay = 2200;
  const rotationInterval = 4200;
  const initialPanel = panels.findIndex(panel => '#' + panel.id === location.hash);
  let selected = Math.max(0, initialPanel);
  let manualLayout = initialPanel >= 0;
  let stageInView = false;
  let stagePresent = false;
  let pointerInControls = false;
  let previewHidden = false;
  let rotationTimer = 0;
  let hovered = null;
  let gesture = null;
  let pointerMoved = false;
  let layout;
  let width = 0;
  let height = 0;
  let frame = 0;
  let shouldRecompose = false;
  let settlingUntil = 0;

  function composition(index) {
    let smallSlot = 1;
    return cards.map((card, i) => {
      const [x, y, w, h, angle] = narrow.matches
        ? narrowSlots[i === index ? 0 : smallSlot++]
        : wideLayouts[index][i];
      return { x, y, w, h, angle };
    });
  }

  function updateSelection() {
    const visible = hovered ?? selected;
    panels.forEach((panel, i) => {
      panel.toggleAttribute('data-visible', i === visible);
      panel.inert = i !== visible;
      photos[i].setAttribute('aria-pressed', String(i === selected));
      choices[i].setAttribute('aria-pressed', String(i === selected));
    });
  }

  function cancelReflow(card) {
    const animations = reflows.get(card);
    if (!animations) return;
    reflows.delete(card);
    animations.forEach(animation => animation.cancel());
    card.removeAttribute('data-recomposing');
  }

  function currentPose(card) {
    const style = card.style;
    const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform);
    return {
      x: matrix.e, y: matrix.f, w: parseFloat(style.width), h: parseFloat(style.height),
      angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI,
      sx: Math.hypot(matrix.a, matrix.b), sy: Math.hypot(matrix.c, matrix.d)
    };
  }

  function transform({ x, y, angle, sx, sy }) {
    return `translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${sx},${sy})`;
  }

  function animateReflow(card, index, before, after) {
    const startX = before.sx * before.w / after.w;
    const startY = before.sy * before.h / after.h;
    const first = {
      x: before.x + (before.w - after.w) / 2,
      y: before.y + (before.h - after.h) / 2,
      angle: before.angle, sx: startX, sy: startY
    };
    // Keep the image proportional and overfill the crop as the frame changes shape.
    // Counter-scale the fixed-size controls around their pinned corners.
    const imageScales = [], controlScales = [];
    for (let i = 0; i <= 12; i++) {
      const p = i / 12;
      const sx = startX + (after.sx - startX) * p;
      const sy = startY + (after.sy - startY) * p;
      const common = Math.max(sx, sy);
      imageScales.push({ transform: `scale(${common / sx},${common / sy})` });
      controlScales.push({ transform: `scale(${1 / sx},${1 / sy})` });
    }
    const timing = { duration: 640, easing: 'cubic-bezier(.21,.85,.23,1)' };
    const flight = card.animate([{ transform: transform(first) }, { transform: transform(after) }], timing);
    const animations = [
      flight, artwork[index].animate(imageScales, timing),
      ...[...controls[index]].map(control => control.animate(controlScales, timing))
    ];
    reflows.set(card, animations);
    flight.onfinish = () => {
      if (reflows.get(card) !== animations) return;
      cancelReflow(card);
    };
  }

  function paint() {
    frame = 0;
    const resetNeighbors = gesture?.resetNeighbors;
    if (resetNeighbors) gesture.resetNeighbors = false;
    const hot = hovered === null ? null : layout[hovered];
    const lift = hot && allowsMotion() && !gesture;
    const recompose = shouldRecompose && allowsMotion() && !previewHidden && !document.hidden &&
      typeof cards[0].animate === 'function';
    shouldRecompose = false;
    // Read all current transforms together only when starting a new composition.
    const previous = recompose ? cards.map(currentPose) : [];
    cards.forEach((card, i) => {
      if (gesture?.moved && !resetNeighbors && i !== gesture.index) return;
      const { x, y, w, h, angle } = layout[i];
      let shiftX = 0, shiftY = 0, scale = 1, rotation = angle;
      if (lift && hovered === i) {
        scale = 1.052;
        rotation *= .42;
      } else if (lift) {
        const dx = (x + w / 2 - hot.x - hot.w / 2) * width;
        const dy = (y + h / 2 - hot.y - hot.h / 2) * height;
        const distance = Math.hypot(dx, dy) || 1;
        const force = clamp(19 * (1 - distance / (width * .70)), 3, 15);
        shiftX = dx / distance * force;
        shiftY = dy / distance * force * .65;
        scale = .982;
      }
      const target = { x: x * width + shiftX, y: y * height + shiftY, w: w * width, h: h * height,
        angle: rotation, sx: scale, sy: scale };
      const before = previous[i];
      const sizeChanged = !!before && (Math.abs(target.w - before.w * before.sx) > .5 ||
        Math.abs(target.h - before.h * before.sy) > .5);
      if (recompose) cancelReflow(card);
      if (sizeChanged) card.setAttribute('data-recomposing', '');
      card.style.width = `${target.w}px`;
      card.style.height = `${target.h}px`;
      card.style.transform = transform(target);
      card.style.zIndex = hovered === i ? '25' : selected === i ? '20' : String(4 + i);
      card.toggleAttribute('data-compact', target.h < 126 || target.w < 210);
      card.toggleAttribute('data-selected', selected === i);
      card.toggleAttribute('data-peek', hovered === i);
      if (sizeChanged) animateReflow(card, i, before, target);
    });
  }

  function queuePaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function choose(index) {
    selected = index;
    hovered = null;
    layout = composition(index);
    shouldRecompose = stagePresent;
    settlingUntil = allowsMotion() ? performance.now() + 660 : 0;
    updateSelection();
    queuePaint();
  }

  function canRotate() {
    const focus = document.activeElement;
    const keyboardInSection = section.contains(focus) && focus.matches(':focus-visible');
    return stageInView && !manualLayout && !gesture && !pointerInControls &&
      !keyboardInSection && !previewHidden && !document.hidden && allowsMotion();
  }

  function scheduleRotation(delay = rotationInterval) {
    clearTimeout(rotationTimer);
    if (!canRotate()) return;
    rotationTimer = setTimeout(() => {
      if (!canRotate()) return;
      choose((selected + 1) % cards.length);
      scheduleRotation();
    }, delay);
  }

  function selectManually(index) {
    manualLayout = true;
    choose(index);
    scheduleRotation();
  }

  function setPointerInControls(inside) {
    if (inside === pointerInControls) return;
    pointerInControls = inside;
    scheduleRotation();
  }

  function onStageVisibility([entry]) {
    if (stagePresent && !entry.isIntersecting) {
      manualLayout = false;
      pointerInControls = false;
      peek(null);
    }
    stagePresent = entry.isIntersecting;
    const visible = entry.isIntersecting && entry.intersectionRatio >= .32;
    if (visible === stageInView) return;
    stageInView = visible;
    scheduleRotation(entryDelay);
  }

  function peek(index) {
    if (hovered === index) return;
    if (index !== null && (gesture || performance.now() < settlingUntil ||
        panels.some(panel => panel.contains(document.activeElement)))) return;
    hovered = index;
    updateSelection();
    queuePaint();
  }

  function begin(event, index, resize) {
    if (!allowsDrag() || event.pointerType !== 'mouse' || event.button !== 0 || gesture) return;
    if (resize) event.preventDefault();
    gesture = {
      index, resize, id: event.pointerId, x: event.clientX, y: event.clientY,
      original: { ...layout[index] }, moved: false
    };
    pointerMoved = false;
    scheduleRotation();
  }

  function move(event) {
    const g = gesture;
    if (!g || g.id !== event.pointerId) {
      if (!g && allowsDrag() && event.pointerType === 'mouse') {
        const index = cards.indexOf(event.target.closest('.kf-freeform-card'));
        if (index >= 0) peek(index);
      }
      return;
    }
    const dx = event.clientX - g.x, dy = event.clientY - g.y;
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 7 || performance.now() < settlingUntil) return;
      g.moved = true;
      pointerMoved = true;
      hovered = g.index;
      cancelReflow(cards[g.index]);
      cards[g.index].setAttribute('data-gesture', '');
      stage.setPointerCapture(event.pointerId);
      updateSelection();
      g.resetNeighbors = true;
    }

    const original = g.original;
    const position = layout[g.index];
    if (g.resize) {
      position.w = clamp(original.w + dx / width, Math.min(125 / width, 1 - original.x), 1 - original.x);
      position.h = clamp(original.h + dy / height, Math.min(100 / height, 1 - original.y), 1 - original.y);
    } else {
      position.x = clamp(original.x + dx / width, 0, 1 - original.w);
      position.y = clamp(original.y + dy / height, 0, 1 - original.h);
    }
    queuePaint();
  }

  function finish(cancel = false) {
    const g = gesture;
    if (!g) return;
    gesture = null;
    if (stage.hasPointerCapture(g.id)) stage.releasePointerCapture(g.id);
    if (g.moved) {
      cards[g.index].removeAttribute('data-gesture');
      if (cancel) layout[g.index] = g.original;
      else {
        selected = g.index;
        manualLayout = true;
      }
      if (allowsMotion()) settlingUntil = performance.now() + 260;
      hovered = null;
      updateSelection();
      queuePaint();
    }
    scheduleRotation();
  }

  function followAnchor(id) {
    const index = panels.findIndex(panel => panel.id === id);
    if (index >= 0) selectManually(index);
  }

  function updateLabels() {
    nav.setAttribute('aria-label', section.matches(':lang(zh)') ? '服务分类' : 'Service categories');
  }

  function updateDimensions() {
    const nextWidth = stage.clientWidth, nextHeight = stage.clientHeight;
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    cards.forEach(cancelReflow);
    queuePaint();
  }

  section.setAttribute('data-freeform', '');
  width = stage.clientWidth;
  height = stage.clientHeight;
  layout = composition(selected);
  updateSelection();
  paint();
  photos.forEach((photo, i) => {
    photo.disabled = false;
    photo.addEventListener('click', event => {
      if (!pointerMoved || event.detail === 0) selectManually(i);
    });
    photo.addEventListener('pointerdown', event => begin(event, i, false));
    cards[i].querySelector('.kf-freeform-grip').addEventListener('pointerdown', event => begin(event, i, true));
    choices[i].addEventListener('click', () => selectManually(i));
    choices[i].addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && allowsDrag()) peek(i);
    });
    choices[i].addEventListener('pointerleave', () => {
      if (hovered === i && !gesture) peek(null);
    });
  });
  nav.hidden = false;
  updateLabels();
  section.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    setPointerInControls(!!event.target.closest('.kf-freeform-stage,.kf-freeform-panels,.kf-freeform-nav'));
  }, { passive: true });
  section.addEventListener('pointerleave', () => setPointerInControls(false));
  section.addEventListener('focusin', () => scheduleRotation());
  section.addEventListener('focusout', () => queueMicrotask(() => scheduleRotation()));
  stage.addEventListener('pointerdown', () => { if (!gesture) pointerMoved = false; }, { capture: true });
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', () => { if (!gesture) peek(null); });
  stage.addEventListener('lostpointercapture', () => finish(true));
  window.addEventListener('pointerup', event => { if (gesture?.id === event.pointerId) finish(); });
  window.addEventListener('pointercancel', event => { if (gesture?.id === event.pointerId) finish(true); });
  window.addEventListener('blur', () => {
    finish(true);
    peek(null);
    setPointerInControls(false);
  });
  window.addEventListener('hashchange', () => followAnchor(location.hash.slice(1)));
  document.addEventListener('kiwifix:preview-home-anchor', event => followAnchor(event.detail.id));
  document.addEventListener('kiwifix:language', updateLabels);
  function syncMotion() {
    if (!allowsMotion()) cards.forEach(cancelReflow);
    queuePaint();
    scheduleRotation();
  }
  document.addEventListener('kiwifix:motion', syncMotion);
  document.addEventListener('visibilitychange', () => scheduleRotation());
  document.addEventListener('kiwifix:preview-visibility', event => {
    previewHidden = !!event.detail?.hidden;
    if (previewHidden) cards.forEach(cancelReflow);
    scheduleRotation();
  });
  reduced.addEventListener('change', syncMotion);
  narrow.addEventListener('change', () => {
    finish(true);
    updateDimensions();
    choose(selected);
  });
  pointer.addEventListener('change', () => {
    if (!allowsDrag()) {
      finish(true);
      peek(null);
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(onStageVisibility, { rootMargin: '-70px 0px -7% 0px', threshold: [0, .32] }).observe(stage);
  }
  if ('ResizeObserver' in window) new ResizeObserver(updateDimensions).observe(stage);
  else window.addEventListener('resize', updateDimensions);
})();
