/* Only offline presentation and accessible language; the map uses Google's free iframe. */
(() => {
  'use strict';
  const panels = [...document.querySelectorAll('.kf-location')];
  function sync() {
    const zh = document.documentElement.lang.startsWith('zh');
    panels.forEach(panel => {
      const frame = panel.querySelector('.kf-location-map');
      const fallback = panel.querySelector('.kf-location-offline');
      if (!frame || !fallback) return;
      frame.title = zh ? frame.dataset.mapTitleZh : frame.dataset.mapTitleEn;
      frame.hidden = navigator.onLine === false;
      fallback.hidden = !frame.hidden;
      panel.dataset.mapConnection = frame.hidden ? 'offline' : 'online';
    });
  }
  addEventListener('online',sync);
  addEventListener('offline',sync);
  document.addEventListener('kiwifix:language',sync);
  sync();
})();
