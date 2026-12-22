/* KiwiFix V9 local supporting-page behaviour. No remote requests or enquiry submission. */
(() => {
  'use strict';
  const root = document.documentElement;
  let language = root.lang === 'zh-CN' ? 'zh' : 'en';
  try { if (localStorage.getItem('kiwifix-language') === 'zh') language = 'zh'; } catch (_) {}
  let menuOpen = false;
  const languageButton = document.getElementById('language-toggle');
  const menuButton = document.getElementById('menu-toggle');
  const navigation = document.getElementById('main-nav');
  let locationSubmitReady = false;
  const words = {
    en:{open:'Open navigation',close:'Close navigation',switch:'Switch to Chinese'},
    zh:{open:'展开导航',close:'收起导航',switch:'Switch to English'}
  };

  function setMenu(open) {
    if (menuOpen === !!open) return;
    menuOpen = !!open;
    document.body.classList.toggle('menu-open',menuOpen);
    menuButton?.setAttribute('aria-expanded',String(menuOpen));
    menuButton?.setAttribute('aria-label',words[language][menuOpen ? 'close' : 'open']);
    if (menuOpen && navigation) {
      navigation.scrollTop = 0;
      navigation.querySelector('a[href]')?.focus({preventScroll:true});
    }
  }
  function setLanguage(next,save=true) {
    language = next === 'zh' ? 'zh' : 'en';
    root.lang = language === 'zh' ? 'zh-CN' : 'en-NZ';
    document.querySelectorAll('[data-en][data-zh]').forEach(node => {node.textContent = node.dataset[language];});
    document.querySelectorAll('[data-label-en][data-label-zh]').forEach(node => {node.setAttribute('aria-label',language === 'zh' ? node.dataset.labelZh : node.dataset.labelEn);});
    document.querySelectorAll('img[data-static-alt-en][data-static-alt-zh]').forEach(img => {img.alt = language === 'zh' ? img.dataset.staticAltZh : img.dataset.staticAltEn;});
    document.querySelectorAll('[data-placeholder-en][data-placeholder-zh]').forEach(node => {node.setAttribute('placeholder',language === 'zh' ? node.dataset.placeholderZh : node.dataset.placeholderEn);});
    document.getElementById('language-en')?.classList.toggle('active',language === 'en');
    document.getElementById('language-zh')?.classList.toggle('active',language === 'zh');
    languageButton?.setAttribute('aria-label',words[language].switch);
    menuButton?.setAttribute('aria-label',words[language][menuOpen ? 'close' : 'open']);
    const title = language === 'zh' ? root.dataset.titleZh : root.dataset.titleEn;
    const description = language === 'zh' ? root.dataset.descriptionZh : root.dataset.descriptionEn;
    if (title) {document.title = title;document.querySelector('meta[property="og:title"]')?.setAttribute('content',title);}
    if (description) {document.querySelector('meta[name="description"]')?.setAttribute('content',description);document.querySelector('meta[property="og:description"]')?.setAttribute('content',description);}
    if (save) {try {localStorage.setItem('kiwifix-language',language);} catch (_) {}}
    document.dispatchEvent(new CustomEvent('kiwifix:language',{detail:{language,source:'supporting-page'}}));
  }
  function applyQuery(query) {
    const form=document.querySelector('[data-kf-enquiry]');
    if(!form)return;
    const p=new URLSearchParams(query||'');
    const service=p.get('service'),location=p.get('location'),type=p.get('type');
    const select = form.elements.service;
    const matched = service && Array.from(select.options).find(option =>
      option.value === service || option.dataset.serviceSlugs?.split(' ').includes(service));
    const preferred = type === 'commercial' ? 'commercial-maintenance' : matched?.value;
    if (preferred) {
      for (const option of select.options) option.defaultSelected = option.value === preferred;
      select.value = preferred;
    }
    if (location) form.elements.address.value = location.slice(0, 300);
  }

  languageButton?.addEventListener('click',() => setLanguage(language === 'en' ? 'zh' : 'en'));
  menuButton?.addEventListener('click',() => setMenu(!menuOpen));
  // The navigation precedes its disclosure button in DOM order. Close on exit
  // so the next keyboard target can never be hidden underneath the panel.
  const header = document.getElementById('site-header');
  function leaveMenu(event) {
    if (menuOpen && !header?.contains(event.target)) setMenu(false);
  }
  document.addEventListener('focusin',leaveMenu);
  document.addEventListener('pointerdown',leaveMenu,{passive:true});
  header?.addEventListener('click',event => {if (event.target.closest('a')) setMenu(false);});
  window.addEventListener('pagehide',() => setMenu(false));
  document.addEventListener('keydown',event => {if (event.key === 'Escape' && menuOpen) {setMenu(false);menuButton?.focus({preventScroll:true});}});
  window.matchMedia('(min-width:1121px)').addEventListener?.('change',event => {if (event.matches) setMenu(false);});
  document.addEventListener('kiwifix:language',event => {const next = event.detail?.language;if (next && next !== language && ['en','zh'].includes(next)) setLanguage(next,false);});

  const locationForm = document.getElementById('location-form');
  const locationButton = document.getElementById('location-continue');
  if (locationForm && locationButton) {
    locationForm.addEventListener('submit',event => {
      event.preventDefault();
      if (!locationForm.reportValidity()) return;
      const value = document.getElementById('property-location').value.trim();
      if (!value) return;
      const target = locationForm.dataset.contactUrl+'?location='+encodeURIComponent(value)+'#project-brief';
      if (typeof window.KiwiFixNavigate === 'function') window.KiwiFixNavigate(target);
      else window.location.href = target;
    });
    locationSubmitReady = true;
  }

  window.KiwiFixPage = Object.freeze({setLanguage,applyQuery,getLanguage:() => language});
  setLanguage(language,false);
  applyQuery(window.KiwiFixPreviewQuery ?? window.KiwiFixInitialQuery ?? window.location.search);
  // City links and older enquiry URLs carry the location or service without a fragment.
  if (document.body.classList.contains('contact-page') && !window.location.hash &&
      document.getElementById('project-brief') && !window.KiwiFixOfflineAssets &&
      performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('location') || params.get('type') === 'commercial' ||
        (params.get('service') && document.getElementById('brief-service')?.value)) {
      window.location.replace('#project-brief');
    }
  }
  // HTML starts disabled. Enable only after native submit is intercepted and setup succeeds.
  if (locationSubmitReady) locationButton.disabled = false;
})();
