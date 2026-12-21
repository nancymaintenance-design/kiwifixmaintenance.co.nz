/* City pins fall in order. Each landing sends a ring across the terrain. */
(() => {
  'use strict';
  const stage = document.querySelector('.kiwifix-home #areas .kf-nz-terrain-stage');
  const plot = stage?.querySelector('.kf-nz-relief-plot');
  const terrain = plot?.querySelector('.kf-nz-relief');
  const office = plot?.querySelector('.kf-nz-office');
  if (!office || !terrain || !('IntersectionObserver' in window)) return;

  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 960px)');
  let ready = false, inFrame = false, previewHidden = false;
  let timer = 0, quake = null;
  const disabled = () => reduced.matches || document.hidden || previewHidden ||
    root.classList.contains('fx-motion-paused') || root.classList.contains('fx-reduced-motion');

  function settle() {
    clearTimeout(timer);
    timer = 0;
    quake?.cancel();
    quake = null;
    stage.dataset.kfImpact = 'shown';
  }

  function start() {
    if (stage.dataset.kfImpact !== 'waiting' || !ready) return;
    if (disabled() || stage.contains(document.activeElement)) { settle(); return; }
    stage.dataset.kfImpact = 'playing';
    // The ninth marker lands at 3020ms; its ring ends at 3570ms.
    timer = setTimeout(settle, 3680);
  }

  stage.addEventListener('animationstart', event => {
    if (event.animationName !== 'kf41-impact-ring' || event.target !== office ||
        stage.dataset.kfImpact !== 'playing' || disabled() || quake ||
        typeof plot.animate !== 'function') return;
    // The Auckland landing is the single terrain tremor in each pass.
    const strength = (narrow.matches ? .53 : 1) * 1.18;
    const offsets = [
      [0,0,0], [.11,.9,3.6], [.27,-1.7,-1.7], [.45,1.15,1.3],
      [.64,-.48,-.7], [.82,.26,.35], [1,0,0]
    ];
    quake = plot.animate(offsets.map(([offset,x,y]) => ({
      offset,
      transform: `translate3d(${(x*strength).toFixed(2)}px,${(y*strength).toFixed(2)}px,0)`
    })), {duration:205, easing:'linear'});
  });

  stage.dataset.kfImpact = disabled() ? 'shown' : 'waiting';
  function imageReady() {
    ready = true;
    if (inFrame) start();
  }
  if (terrain.complete) {
    if (terrain.naturalWidth) imageReady();
    else settle();
  } else {
    terrain.addEventListener('load', imageReady, {once:true});
    terrain.addEventListener('error', settle, {once:true});
  }

  const trigger = new IntersectionObserver(entries => {
    for (const entry of entries) {
      inFrame = entry.isIntersecting && entry.intersectionRatio >= .28;
      if (inFrame) start();
    }
  }, {rootMargin:'-64px 0px -8% 0px', threshold:[0,.28]});
  const buffer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) continue;
      inFrame = false;
      if (!ready || disabled() || stage.contains(document.activeElement)) continue;
      if (stage.dataset.kfImpact !== 'waiting') settle();
      stage.dataset.kfImpact = 'waiting';
    }
  }, {rootMargin:'180px 0px 180px 0px', threshold:0});
  trigger.observe(plot);
  buffer.observe(stage);

  function syncMotion() {
    if (disabled()) {
      if (stage.dataset.kfImpact !== 'shown') settle();
    } else if (inFrame) start();
  }
  stage.addEventListener('focusin', settle);
  reduced.addEventListener?.('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  document.addEventListener('kiwifix:motion', syncMotion);
  document.addEventListener('kiwifix:preview-visibility', event => {
    previewHidden = Boolean(event.detail?.hidden);
    syncMotion();
  });
  addEventListener('pagehide', settle);
})();
