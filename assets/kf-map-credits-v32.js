/* Native anchor navigation with the footer disclosure opened when requested. */
(() => {
  const disclosure = document.getElementById('map-credits');
  if (!disclosure) return;
  const link = document.querySelector('[data-kf-map-credit-link]');
  link?.addEventListener('click', () => { disclosure.open = true; });
  const reveal = () => { if (location.hash === '#map-credits') disclosure.open = true; };
  window.addEventListener('hashchange', reveal);
  reveal();
})();
