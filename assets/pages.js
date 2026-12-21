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
    menuOpen = !!open;
    document.body.classList.toggle('menu-open',menuOpen);
    menuButton?.setAttribute('aria-expanded',String(menuOpen));
    menuButton?.setAttribute('aria-label',words[language][menuOpen ? 'close' : 'open']);
  }
  function setLanguage(next,save=true) {
    language = next === 'zh' ? 'zh' : 'en';
    root.lang = language === 'zh' ? 'zh-CN' : 'en-NZ';
    document.querySelectorAll('[data-en][data-zh]').forEach(node => {node.textContent = node.dataset[language];});
    document.querySelectorAll('[data-label-en][data-label-zh]').forEach(node => {node.setAttribute('aria-label',language === 'zh' ? node.dataset.labelZh : node.dataset.labelEn);});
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
    if(service&&Array.from(form.elements.service.options).some(o=>o.value===service))form.elements.service.value=service;
    else if(type==='commercial')form.elements.service.value='commercial-maintenance';
    if(location)form.elements.address.value=location.slice(0,300);
  }

  languageButton?.addEventListener('click',() => setLanguage(language === 'en' ? 'zh' : 'en'));
  menuButton?.addEventListener('click',() => setMenu(!menuOpen));
  navigation?.addEventListener('click',event => {if (event.target.closest('a')) setMenu(false);});
  document.addEventListener('keydown',event => {if (event.key === 'Escape' && menuOpen) {setMenu(false);menuButton?.focus();}});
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
      const target = locationForm.dataset.contactUrl+'?location='+encodeURIComponent(value);
      if (typeof window.KiwiFixNavigate === 'function') window.KiwiFixNavigate(target);
      else window.location.href = target;
    });
    locationSubmitReady = true;
  }

  window.KiwiFixPage = Object.freeze({setLanguage,applyQuery,getLanguage:() => language});
  setLanguage(language,false);
  applyQuery(window.KiwiFixPreviewQuery ?? window.KiwiFixInitialQuery ?? window.location.search);
  // HTML starts disabled. Enable only after native submit is intercepted and setup succeeds.
  if (locationSubmitReady) locationButton.disabled = false;
})();
