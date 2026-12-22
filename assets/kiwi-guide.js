/* KiwiFix V16 · one shared character, composed with the H2 content spaces.
 * The supplied V4.1 GLB, component, materials, camera presets and lights stay
 * byte-identical. Its existing public rotate() interaction supplies changing
 * views; one permanent HTML carrier supplies curved travel, scale and roll.
 * Its external 600 × 400 host supplies crisp, proportional rendering without
 * modifying the component's original camera, model, light or material values. */
(() => {
  'use strict';
  if (window.KiwiFixGuide || document.getElementById('kiwi-guide')) return;
  const ownScript = document.currentScript;
  const config = window.KiwiFixGuideConfig || {};
  const siteRoot = new URL(config.root || '../', config.root ? location.href : ownScript.src);
  const pageKey = config.page || ownScript.dataset.guidePage || 'index.html';
  const directoryPath = path => path.replace(/^\/+/, '').replace(/(^|\/)index\.html(?=[?#]|$)/, '$1');
  const pagePath = directoryPath(pageKey);
  const pageURL = new URL(pagePath, siteRoot);
  const resource = path => window.KiwiFixGuideAssets?.[path] || new URL(path, siteRoot).href;
  function pageLink(path, base) {
    const url = new URL(path, path.startsWith('#') ? location.href : base);
    if (/^https?:$/.test(url.protocol) && url.origin === siteRoot.origin) {
      url.pathname = url.pathname.replace(/\/index\.html$/, '/');
    }
    return url.href;
  }
  const route = path => pageLink(path, siteRoot);
  const pageRoute = path => pageLink(path, pageURL);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 640px)');
  const SESSION_KEY = 'kiwifix-guide-minimized-v12';
  const ASSETS = Object.freeze({
    'kiwifix.js': {bytes:11144,sha256:'7b1960bc086cadc6d44f00ce09e58704e2f9e02fab5429a7d45c9be5209a9c05'},
    'engine.js': {bytes:627476,sha256:'1c15fc3c0eff8b191ffb2ff308059e04e2c18810a588a04705f05ab5fe7cda94'},
    'kiwi-v41.glb': {bytes:2244672,sha256:'d14ee3d0c34492751d85fe6076f28bd43a6b4ad74ce29cf29863a3e4f1435e73'},
    'kiwi-v41-right.webp': {bytes:63200,sha256:'346fc0babee49f71e3497868d26f35e74b17e3c11e7a765ef94739ef24b4b34c'},
    'kiwi-v41.webp': {bytes:73700,sha256:'350653fbce78ded0ee2bafc1477f60085a57b5384d32800c06202aadeddb7e11'}
  });
  const copy = {
    en:{guide:'KiwiFix page guide',explore:'Explore',restore:'Show the KiwiFix guide',minimize:'Minimize the KiwiFix guide',close:'Close service navigation',navigation:'Find your next step',services:'Explore our services',property:'Your property',residential:'Residential',commercial:'Commercial',next:'A useful next step',inside:'Inside',outside:'Outside',outdoors:'Outdoor spaces',systems:'Property systems',all:'All services',areas:'Service areas',contact:'Project brief',cue:'Find the right service',bird:'KiwiFix kiwi guide holding a spanner. Drag to move and rotate; Shift-drag rotates in place; use arrow keys to rotate.',poster:'KiwiFix kiwi holding a spanner',open:'Open service navigation',plan:'Ask about this repair',brief:'Talk to us about repairs',scope:'Explore the service scope',home:'Explore home maintenance',workplace:'Explore commercial maintenance',kitchen:'Explore kitchen work',faq:'Read service questions'},
    zh:{guide:'KiwiFix 页面向导',explore:'服务导航',restore:'展开 KiwiFix 向导',minimize:'收起 KiwiFix 向导',close:'关闭服务导航',navigation:'找到下一步',services:'浏览我们的服务',property:'您的物业',residential:'住宅维护',commercial:'商业维护',next:'接下来可以了解',inside:'室内空间',outside:'建筑外部',outdoors:'室外空间',systems:'物业设施',all:'全部服务',areas:'服务地区',contact:'项目需求',cue:'找到所需维修服务',bird:'KiwiFix 双手握扳手的奇异鸟向导，拖动可移动并旋转，Shift 拖动原地旋转，方向键也可旋转',poster:'KiwiFix 双手握扳手的奇异鸟',open:'打开服务导航',plan:'咨询这项维修',brief:'联系我们谈维修',scope:'了解完整服务范围',home:'了解住宅维护',workplace:'了解商业维护',kitchen:'了解厨房维修翻新',faq:'查看服务常见问题'}
  };
  let language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  let minimized = false;
  try { minimized = sessionStorage.getItem(SESSION_KEY) === '1'; } catch (_) {}
  let isOpen = false, currentDock = null, activeSection = null, nextContext = null;
  let minimizeAfterClose = false;
  let componentState = 'poster', frame = 0, renderCount = 0, lastPosition = null;
  let layoutDirty = true, lastTick = 0, motionClock = 0, lastDispatch = 0, pointerHeld = false;
  let sharedPaused = document.documentElement.dataset.kiwiMotion === 'paused' || document.documentElement.classList.contains('fx-motion-paused');
  let plan = null, flight = null, flightCount = 0, autoTurns = 0, roll = null, rollBase = 0, nextTurn = 6.8;
  let roam = null, roamCount = 0, roamFlights = 0, nextRoam = 3.6, lastRoamKey = '';
  let suppression = false, contentGated = true, previewHidden = false, lastBackgroundNode = null, lastTone = '', spatialPhase = 0;
  let lastViewTime = 0, viewClock = 0, autoYaw = 0, autoTilt = 0;
  let focusedStageId = '', focusedService = '', focusedOrientation = '', focusChanges = 0, stageChanges = 0, serviceNudge = false;
  let viewTargetYaw = 0, viewTargetTilt = 0, orientationKey = '', idleViewOffset = 0;
  let viewOriginYaw=null,viewOriginTilt=null,viewManualUntil=0,nextViewChange=3.5,viewIndex=0,idleTiltOffset=0;
  let lastTonePosition=0;
  // V35: a terminal docking point is the actual bird artwork in the footer logo.
  // The supplied model and its existing camera presets are never modified.
  const footerLogo=document.querySelector('[data-guide-footer-logo]');
  const footerSection=footerLogo?.closest('[data-kf-footer]')||null;
  const footerArtwork=footerLogo?.closest('.kf-footer-logo-art');
  let footerMerged=false;
  function footerLogoPlan(view,header) {
    if(!footerLogo||!footerSection||minimized||held()||guide.contains(document.activeElement))return null;
    // The footer entrance plays first. Only dock onto its settled position.
    if(footerLogo.closest('[data-v22-motion="waiting"],[data-v22-motion="entering"]')&&!motionPaused())return null;
    const box=visibleRect(footerLogo);
    if(!box)return null;
    const width=box.width/.86,cx=box.left+box.width/2,cy=box.top+box.height/2;
    if(cx-width/2<5||cx+width/2>view.width-5||
      cy-width/3<header+14||cy+width/3>view.top+view.height-18)return null;
    return {cx,cy,width,key:'footer-logo',kind:'footer-logo',section:footerSection,compact:true};
  }
  function showFooterArrival(arriving,merged) {
    guide.classList.toggle('is-footer-arrival',arriving);
    guide.classList.toggle('is-footer-merged',merged);
    if(!merged||motionPaused())footerArtwork?.classList.remove('has-arrival-shine');
    const inactive=contentGated||arriving;
    if(guide.inert!==inactive)guide.inert=inactive;
    if(guide.getAttribute('aria-hidden')!==String(inactive))guide.setAttribute('aria-hidden',String(inactive));
  }
  const idleAngles=[[-.88,.16],[1.12,-.14],[-1.95,.21],[.35,-.27],[2.65,.22],[-.40,.04],[1.85,-.12]];
  const NATIVE_WIDTH = 600;
  const orientations = Object.freeze({right:0,'three-quarter':.72,front:Math.PI,left:-1.35});
  const viewStats = {updates:0,yawTravel:0,tiltTravel:0};
  const state = {cx:0,cy:0,width:220,vx:0,vy:0,vw:0,roll:0,speed:0,initialized:false};
  const motionStats = {maxStep:0,frames:0,lastDt:0,layoutReads:0,arc:0,travel:0,minWidth:null,maxWidth:0,entries:0};
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  const mix = (a,b,t) => a+(b-a)*t;
  const motionPaused = () => sharedPaused || reduced.matches;
  const held = () => !panel.hidden || pointerHeld;
  let drag=null,dragReleases=0,dragMoves=0,orbitMoves=0,orbitReleases=0;
  const isHome = pagePath === '';
  const homeQuote = isHome ? document.getElementById('quote-start') : null;
  let quoteBounds = null, quoteClip = '';
  const heroBoundary = isHome ? document.querySelector('.cinematic-scene') :
    document.querySelector('main [data-guide-hero-boundary]') || document.querySelector('main .p-hero');
  // Capture real page headings before constructing the guide panel's own H2.
  const contentHeadings = [...document.querySelectorAll('main h2')].filter(node => !node.closest('.cinematic-scene,.p-hero'));
  const firstContentHeading = contentHeadings[0] || null;
  const sections = [...new Set([
    ...document.querySelectorAll('[data-guide-section]'),
    ...contentHeadings.map(node => node.closest('section') || node.parentElement)
  ])].filter(node => node && !node.closest('.cinematic-scene,.p-hero'));

  function element(tag, className, parent, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    if (parent) parent.append(node);
    return node;
  }
  function button(className, parent) {
    const node = element('button', className, parent);
    node.type = 'button';
    return node;
  }
  function link(className, parent, path, text) {
    const node = element('a', className, parent, text);
    node.href = route(path);
    return node;
  }

  const guide = element('aside', 'kiwi-guide is-before-content', document.body);
  guide.id = 'kiwi-guide';
  guide.dataset.state = 'poster';
  guide.dataset.gate = 'before-h2';
  guide.dataset.motion = 'before-h2';
  guide.hidden = true;
  guide.inert = true;
  guide.setAttribute('aria-hidden','true');
  const aura = element('span', 'kiwi-guide__aura', guide);
  aura.setAttribute('aria-hidden','true');
  const character = element('div', 'kiwi-guide__character', guide);
  const bird = element('kiwi-mascot', '', null);
  bird.id = 'kiwi-guide-bird';
  bird.setAttribute('view', 'right');
  character.append(bird);
  const poster = element('img', '', bird);
  poster.src = resource('assets/kiwifix/kiwi-v41-right.webp');
  poster.width = 1536; poster.height = 1024;
  poster.loading = 'lazy'; poster.decoding = 'async';
  const cue = element('a', 'kiwi-guide__cue', guide);
  cue.href = route('services/');
  const cueText = element('span', '', cue);
  const cueArrow = element('span', 'kiwi-guide__arrow', cue, '↗');
  cueArrow.setAttribute('aria-hidden', 'true');
  const controls = element('div', 'kiwi-guide__controls', guide);
  const toggle = button('kiwi-guide__toggle', controls);
  toggle.setAttribute('aria-controls', 'kiwi-guide-panel');
  toggle.setAttribute('aria-expanded', 'false');
  const miniPoster = element('img', 'kiwi-guide__mini', toggle);
  miniPoster.src = poster.src; miniPoster.alt = ''; miniPoster.width = 45; miniPoster.height = 30;
  const toggleText = element('span', '', toggle);
  const plus = element('span', 'kiwi-guide__plus', toggle, '+');
  plus.setAttribute('aria-hidden', 'true');
  const minimize = button('kiwi-guide__minimize', controls);
  const minus = element('span', '', minimize, '−');
  minus.setAttribute('aria-hidden', 'true');

  const panel = element('nav', 'kiwi-guide-panel', document.body);
  panel.id = 'kiwi-guide-panel'; panel.hidden = true; panel.inert = true;
  panel.setAttribute('aria-labelledby', 'kiwi-guide-panel-title');
  const panelHead = element('div', 'kiwi-guide-panel__head', panel);
  const panelTitle = element('h2', 'kiwi-guide-panel__title', panelHead); panelTitle.id = 'kiwi-guide-panel-title';
  const panelActions = element('div', 'kiwi-guide-panel__actions', panelHead);
  const closeButton = button('kiwi-guide-panel__close', panelActions);
  const closeMark = element('span', '', closeButton, '×'); closeMark.setAttribute('aria-hidden','true');
  // The supplied model stays unframed. Minimise belongs to the navigation
  // panel, not a toolbar hanging underneath the character.
  panelActions.insertBefore(minimize,closeButton);
  const panelBody = element('div', 'kiwi-guide-panel__body', panel);
  const nextLink = element('a', 'kiwi-guide-panel__next', panelBody);
  const nextCopy = element('span', 'kiwi-guide-panel__next-copy', nextLink);
  const nextLabel = element('span', 'kiwi-guide-panel__next-label', nextCopy);
  const nextText = element('strong', '', nextCopy);
  const nextArrow = element('span', 'kiwi-guide-panel__next-arrow', nextLink, '↗');
  nextArrow.setAttribute('aria-hidden', 'true');
  const properties = element('div', 'kiwi-guide-panel__properties', panelBody);
  const residential = link('', properties, 'residential/');
  const commercial = link('', properties, 'commercial/');
  const categories = element('div', 'kiwi-guide-panel__tabs', panelBody);
  categories.setAttribute('role', 'tablist');
  const groups = element('div', 'kiwi-guide-panel__groups', panelBody);
  const footer = element('div', 'kiwi-guide-panel__footer', panel);
  const allServices = link('', footer, 'services/');
  const areasLink = link('', footer, 'service-areas/');
  // Reuse the page's own brief to keep its repair topic and any work already entered.
  const quotePath = document.getElementById('service-enquiry') ? '#service-enquiry'
    : document.getElementById('quote-start') ? '#quote-start'
    : document.querySelector('a.kf-footer-quote')?.getAttribute('href') || 'contact/#project-brief';
  const contactLink = link('kiwi-guide-panel__quote', footer, quotePath);
  const serviceLinks = [];
  const groupTabs = [];
  const categoryNames = {
    interiors:{en:'Interiors',zh:'室内'},
    exterior:{en:'Exterior',zh:'屋面外墙'},
    outdoors:{en:'Outdoors',zh:'户外'},
    systems:{en:'Systems',zh:'物业设施'},
  };
  const menuCopy = {
    en:{title:'Service navigator',next:'Suggested next step',categories:'Service categories',quote:'Request a quote'},
    zh:{title:'服务导航',next:'当前推荐',categories:'服务分类',quote:'申请维修报价'},
  };
  const catalog = (window.KiwiFixCatalog?.services || []).map(service => ({
    ...service, path: directoryPath(service.path)
  }));
  for (const [category, label] of Object.entries(categoryNames)) {
    const entries = catalog.filter(service => service.group === category);
    if (!entries.length) continue;
    const tab = button('kiwi-guide-panel__tab', categories);
    tab.id = 'kiwi-guide-tab-' + category;
    tab.setAttribute('role', 'tab');
    const group = element('section', 'kiwi-guide-panel__group', groups);
    group.id = 'kiwi-guide-group-' + category;
    group.setAttribute('role', 'tabpanel');
    group.setAttribute('aria-labelledby', tab.id);
    tab.setAttribute('aria-controls', group.id);
    const item = {tab, group, label, category};
    groupTabs.push(item);
    tab.addEventListener('click', () => selectCategory(item));
    for (const service of entries) {
      const anchor = link('', group, service.path);
      if (service.path === pagePath || service.path === pagePath + location.hash) anchor.setAttribute('aria-current','page');
      serviceLinks.push({node:anchor,service});
    }
  }
  function selectCategory(selected, focus = false) {
    for (const {tab, group} of groupTabs) {
      const active = tab === selected.tab;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      group.hidden = !active;
    }
    if (focus) selected.tab.focus({preventScroll:true});
  }
  if (groupTabs.length) {
    const current = catalog.find(service => service.path === pagePath + location.hash || service.path === pagePath);
    selectCategory(groupTabs.find(item => item.category === current?.group) || groupTabs[0]);
    categories.addEventListener('keydown', event => {
      const index = groupTabs.findIndex(({tab}) => tab === event.target);
      if (index < 0) return;
      const count = groupTabs.length;
      const target = {ArrowRight:(index+1)%count,ArrowLeft:(index+count-1)%count,Home:0,End:count-1}[event.key];
      if (!Number.isInteger(target)) return;
      event.preventDefault();
      selectCategory(groupTabs[target], true);
    });
  } else {
    categories.hidden = true;
    groups.hidden = true;
  }

  function pageContext() {
    const currentService = catalog.some(service => service.path === pagePath);
    if (currentService || quotePath === '#service-enquiry') return {href:contactLink.href,key:'plan'};
    if (pagePath === 'contact/') return {href:route('services/'),key:'scope'};
    if (pagePath === 'insights/kitchen-repair-or-renovation/') return {href:route('services/kitchen-renovations/'),key:'kitchen'};
    if (pagePath === 'insights/between-tenancy-repair-planning/') return {href:route('residential/#rental-maintenance'),key:'home'};
    if (pagePath === 'about-us/' || pagePath === 'insights/') return {href:route('services/'),key:'scope'};
    if (pagePath === 'residential/') return {href:route('services/'),key:'scope'};
    if (pagePath === 'commercial/') return {href:contactLink.href,key:'brief'};
    if (isHome) return {href:route('services/'),key:'cue'};
    return {href:contactLink.href,key:'brief'};
  }
  function contextFor(section) {
    if (!section?.dataset.guideHref) return pageContext();
    const en = section.dataset.guideEn || copy.en.cue;
    const zh = section.dataset.guideZh || copy.zh.cue;
    return {href:pageRoute(section.dataset.guideHref),en,zh};
  }
  function updateContext(section) {
    const context = contextFor(section);
    const signature = [context.href,context.en,context.zh,context.key].join('|');
    if (nextContext?.signature === signature && nextContext?.language === language) return;
    nextContext = {...context,signature,language};
    const text = context.key ? copy[language][context.key] : context[language];
    cueText.textContent = text; cue.href = context.href;
    nextText.textContent = text; nextLink.href = context.href;
    toggle.title = copy[language].open + ' · ' + text;
  }
  function applyLanguage() {
    language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
    const words = copy[language];
    guide.setAttribute('aria-label', words.guide);
    bird.setAttribute('aria-label', words.bird); poster.alt = words.poster;
    toggleText.textContent = words.explore;
    toggle.setAttribute('aria-label', minimized ? words.restore : words.open);
    toggle.title = minimized ? words.restore : words.open;
    minimize.setAttribute('aria-label', words.minimize); minimize.title = words.minimize;
    closeButton.setAttribute('aria-label', words.close);
    const labels = menuCopy[language];
    panelTitle.textContent = labels.title; nextLabel.textContent = labels.next;
    categories.setAttribute('aria-label', labels.categories);
    residential.textContent = words.residential; commercial.textContent = words.commercial;
    allServices.textContent = words.all; areasLink.textContent = words.areas; contactLink.textContent = labels.quote;
    for (const item of groupTabs) item.tab.textContent = item.label[language];
    for (const item of serviceLinks) item.node.textContent = item.service.title[language];
    updateContext(activeSection); schedule();
  }

  function setMinimized(value) {
    if (value && !panel.hidden) {
      minimizeAfterClose = true;
      close();
      return;
    }
    minimized = Boolean(value);
    guide.classList.toggle('is-minimized', minimized);
    try { sessionStorage.setItem(SESSION_KEY, minimized ? '1' : '0'); } catch (_) {}
    applyLanguage();
  }
  function viewport() {
    const visual = window.visualViewport;
    const width = document.documentElement.clientWidth || visual?.width || innerWidth;
    return {width,height:visual?.height || innerHeight,top:visual?.offsetTop || 0};
  }
  function headerBottom() {
    return Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0);
  }
  let panelAnchor;
  function placePanel() {
    if (!isOpen) return;
    const view = viewport();
    const compact = narrow.matches;
    const margin = compact ? 10 : 16;
    const width = Math.min(compact ? view.width : 456, view.width - margin * 2);
    const toRight = panelAnchor.left < (view.width - panelAnchor.right);
    const x = toRight ? panelAnchor.right + 12 : panelAnchor.left - width - 12;
    const safeX = compact ? margin : clamp(x, margin, view.width - width - margin);
    const viewportBottom = Math.max(margin, innerHeight - view.height - view.top + margin);
    panel.style.width = width + 'px';
    panel.style.maxHeight = Math.max(0, view.top + view.height - Math.max(view.top, headerBottom()) - margin * 2) + 'px';
    panel.style.left = safeX + 'px';
    panel.style.bottom = viewportBottom + 'px';
  }
  function setPanelRevealOrigin() {
    const bounds = panel.getBoundingClientRect();
    const anchorX = (panelAnchor.left + panelAnchor.right) / 2 - bounds.left;
    const anchorY = (panelAnchor.top + panelAnchor.bottom) / 2 - bounds.top;
    const originX = clamp(anchorX, 0, bounds.width);
    const originY = clamp(anchorY, 0, bounds.height);
    panel.style.transformOrigin = `${originX}px ${originY}px`;
    panel.style.setProperty('--panel-from-x', `${anchorX - originX}px`);
    panel.style.setProperty('--panel-from-y', `${anchorY - originY}px`);
  }
  function panelReveal() {
    return panel.getAnimations?.().find(animation => animation.animationName === 'kiwi-panel-enter');
  }
  function reversePanel(reveal) {
    for (const animation of panel.getAnimations({subtree:true})) {
      if (animation === reveal || animation.animationName === 'kiwi-panel-content') animation.reverse();
    }
  }
  function open() {
    if (isOpen || contentGated || suppression || previewHidden) return;
    const reveal = !panel.hidden && !motionPaused() ? panelReveal() : null;
    minimizeAfterClose = false;
    if (minimized) setMinimized(false);
    isOpen = true; panel.hidden = false; panel.inert = false;
    guide.classList.add('is-open'); toggle.setAttribute('aria-expanded','true');
    if (reveal) {
      reversePanel(reveal);
    } else {
      panel.classList.remove('has-unfold');
      panelAnchor = toggle.getBoundingClientRect();
      placePanel();
      panelBody.scrollTop = 0;
      if (!motionPaused()) {
        setPanelRevealOrigin();
        panel.classList.add('has-unfold','is-opening');
      }
    }
    nextLink.focus({preventScroll:true});
    schedule();
  }
  function finishPanelClose() {
    if (isOpen || panel.hidden) return;
    panel.hidden = true;
    panel.classList.remove('has-unfold');
    const minimizeGuide = minimizeAfterClose;
    minimizeAfterClose = false;
    if (minimizeGuide) setMinimized(true);
    schedule();
  }
  function close(restoreFocus = true, immediately = false) {
    if (panel.hidden || (!isOpen && !immediately)) return;
    isOpen = false;
    panel.classList.remove('is-opening');
    guide.classList.remove('is-open'); toggle.setAttribute('aria-expanded','false');
    if (restoreFocus) toggle.focus({preventScroll:true});
    panel.inert = true;
    const reveal = !immediately && !motionPaused() ? panelReveal() : null;
    if (!reveal) {
      finishPanelClose();
      return;
    }
    // Play the same curve backwards, starting at its current progress on a quick close.
    if (reveal.playState === 'finished') {
      panelAnchor = toggle.getBoundingClientRect();
      setPanelRevealOrigin();
    }
    reversePanel(reveal);
    reveal.finished.then(finishPanelClose, finishPanelClose);
    schedule();
  }
  toggle.addEventListener('click', () => isOpen ? close() : open());
  minimize.addEventListener('click', () => setMinimized(true));
  closeButton.addEventListener('click', () => close());
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== (event.shiftKey ? minimize : contactLink)) return;
    // Collapse back to the bird before Tab can reach links underneath the panel.
    event.preventDefault();
    close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && isOpen) { event.preventDefault(); close(); }
  });
  document.addEventListener('pointerdown', event => {
    if (isOpen && !panel.contains(event.target) && !guide.contains(event.target)) close(false);
  });
  panel.addEventListener('click', event => {
    if (event.target.closest('a[href]')) close(false, true);
  });
  panel.addEventListener('animationend', event => {
    if (event.animationName === 'kiwi-panel-silver') panel.classList.remove('is-opening');
  });
  bird.addEventListener('kiwi-ready', () => { componentState = guide.dataset.state = 'ready'; lastViewTime = 0; schedule(); });
  bird.addEventListener('kiwi-error', () => { componentState = guide.dataset.state = 'poster'; });

  function intersects(a,b,padding = 0) {
    return a.left < b.right + padding && a.right > b.left - padding && a.top < b.bottom + padding && a.bottom > b.top - padding;
  }
  function rect(x,y,width,height) { return {left:x,right:x+width,top:y,bottom:y+height}; }
  function visibleRect(node) {
    if (!node || node.hidden || getComputedStyle(node).visibility === 'hidden') return null;
    const bounds = node.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0 ? bounds : null;
  }
  function focusedField() {
    return document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
  }
  // Quintic easing gives a zero-velocity start/end; the following critical
  // spring preserves continuity even when a fast scroll changes the endpoint.
  function easeFlight(t) { t=clamp(t,0,1); return t*t*t*(t*(t*6-15)+10); }
  function cubicAt(a,b,c,d,t) { const q=1-t; return q*q*q*a+3*q*q*t*b+3*q*t*t*c+t*t*t*d; }
  function springAxis(position,velocity,target,omega,dt) {
    const change=position-target, impulse=(velocity+omega*change)*dt, decay=Math.exp(-omega*dt);
    return {position:target+(change+impulse)*decay,velocity:(velocity-omega*impulse)*decay};
  }
  function travelPoint(curve,end,t) {
    const dx=end.cx-curve.start.cx,dy=end.cy-curve.start.cy,length=Math.hypot(dx,dy)||1;
    const nx=-dy/length*curve.arc,ny=dx/length*curve.arc;
    return {
      cx:cubicAt(curve.start.cx,curve.start.cx+dx*(curve.lead??.27)+nx,curve.start.cx+dx*(curve.trail??.74)+nx*(curve.tail??.55),end.cx,t),
      cy:cubicAt(curve.start.cy,curve.start.cy+dy*(curve.lead??.27)+ny,curve.start.cy+dy*(curve.trail??.74)+ny*(curve.tail??.55),end.cy,t)
    };
  }
  function textObstacles(view,header) {
    // Protect actual text line boxes, not an entire column of empty space.
    const selector='main h1,main h2,main h3,main p,main a,main summary,main label,main input,main textarea,main select,main button,main dt,main dd,main address,main iframe,.p-contents,[data-guide-avoid],[data-kf-footer] h2,[data-kf-footer] a,[data-kf-footer] address,[data-kf-footer] .kf-footer-brand-name';
    const boxes=[];
    for(const node of document.querySelectorAll(selector)) {
      if(node.closest('#kiwi-guide,#kiwi-guide-panel,[data-guide-dock],[data-guide-stage]'))continue;
      const bounds=node.getBoundingClientRect();
      if(bounds.bottom<header||bounds.top>view.height||bounds.width<1||bounds.height<1)continue;
      if(getComputedStyle(node).visibility==='hidden'||node.closest('[hidden]'))continue;
      const interactive=node.matches('a,button,input,textarea,select,label,summary,dt,dd,address,iframe,.p-contents,[data-guide-avoid],.kf-footer-brand-name');
      if(interactive)boxes.push({...rect(bounds.left,bounds.top,bounds.width,bounds.height),weight:4});
      else {
        try {
          const range=document.createRange();range.selectNodeContents(node);
          for(const line of range.getClientRects()) {
            if(line.width>1&&line.height>1&&line.bottom>header&&line.top<view.height)
              boxes.push({...rect(line.left,line.top,line.width,line.height),weight:node.matches('h1,h2,h3')?3:1});
          }
        } catch (_) { boxes.push({...rect(bounds.left,bounds.top,bounds.width,bounds.height),weight:2}); }
      }
    }
    return boxes;
  }
  function collisionCost(candidate,obstacles,padding=3) {
    // The transparent source canvas has generous empty margins. Conservative
    // 88% × 88% bounds cover the rendered bird without penalising empty alpha.
    const w=candidate.width*.88,h=candidate.width*2/3*.88;
    const box=rect(candidate.cx-w/2,candidate.cy-h/2,w,h);
    let cost=0;
    for(const obstacle of obstacles) {
      if(!intersects(box,obstacle,padding))continue;
      const overlapX=Math.max(0,Math.min(box.right,obstacle.right+padding)-Math.max(box.left,obstacle.left-padding));
      const overlapY=Math.max(0,Math.min(box.bottom,obstacle.bottom+padding)-Math.max(box.top,obstacle.top-padding));
      cost+=overlapX*overlapY*obstacle.weight;
    }
    return cost;
  }
  function clampPoint(point,view,header) {
    const radius=point.width*.5;
    // Fit the complete carrier inside the content viewport, excluding the
    // scrollbar; transparent margins are not permission to overflow it.
    point.cx=clamp(point.cx,radius+5,view.width-radius-5);
    point.cy=clamp(point.cy,header+point.width/3+14,view.top+view.height-point.width/3-18);
    return point;
  }
  function stageIdentity(node) { return node.id || node.dataset.guideStage || ''; }
  function findStage(identity) {
    return [...document.querySelectorAll('[data-guide-stage]')].find(node => node.id===identity || node.dataset.guideStage===identity) || null;
  }
  function stagePlan(node,section,view,header,obstacles) {
    const box=visibleRect(node);
    if(!box||node.closest('[hidden]'))return null;
    const left=Math.max(8,box.left),right=Math.min(view.width-8,box.right);
    const top=Math.max(header+16,box.top),bottom=Math.min(view.top+view.height-22,box.bottom);
    if(right-left<110||bottom-top<80)return null;
    const size=Number(node.dataset.guideScale)||1;
    const width=Math.min(narrow.matches?220:440,(right-left)*.96,(bottom-top)*1.44)*clamp(size,.65,1.15);
    const fitted=Math.min(width,right-left,(bottom-top)*1.5);
    if(fitted<(narrow.matches?126:190))return null;
    const candidates=[];
    for(const fraction of [.5,.35,.65]) {
      const candidate=clampPoint({cx:mix(left+fitted/2,right-fitted/2,fraction),cy:mix(top+fitted/3,bottom-fitted/3,.5),width:fitted,key:'stage-'+stageIdentity(node),kind:'stage',section,compact:false,dock:node,stage:node},view,header);
      candidate.cost=collisionCost(candidate,obstacles,5);
      candidates.push(candidate);
    }
    candidates.sort((a,b)=>a.cost-b.cost);
    // A reserved area is a composition target, not permission to cover text.
    return candidates[0]?.cost<80 ? candidates[0] : null;
  }
  function orientFor(destination,requested) {
    const id=destination?.stage?.dataset.guideOrientation;
    const choice=Object.hasOwn(orientations,requested)?requested:Object.hasOwn(orientations,id)?id:null;
    const key=(destination?.key||'content')+'|'+(choice||'')+'|'+focusedService;
    if(key===orientationKey)return;
    orientationKey=key;
    const sequence=sections.indexOf(destination?.section);
    viewTargetYaw=choice?orientations[choice]:[0,.72,-.64,1.12][Math.max(sequence,0)%4];
    // A selected trade offers another side of the same supplied character.
    if(focusedService&&!choice)viewTargetYaw+=(randomPhase(focusedService.length*11+focusChanges)*2-1)*.6;
    viewTargetTilt=choice==='front'?-.10:[0,.07,-.08,.04][Math.max(sequence,0)%4];
    idleViewOffset=0;idleTiltOffset=0;nextViewChange=Math.min(nextViewChange,viewClock+4.4);
  }
  function safeTransit(view,header,obstacles,worlds,section) {
    const small=narrow.matches?88:116;
    const wantedY=header+(view.height-header)*.72;
    const candidates=[];
    // Fly inside actual spatial illustrations whenever they are visible.
    for(const world of worlds) {
      const r=world.getBoundingClientRect(),top=Math.max(header+18,r.top),bottom=Math.min(view.height-25,r.bottom);
      if(bottom-top<80)continue;
      const width=Math.min(narrow.matches?166:276,r.width*.64,(bottom-top)*1.15);
      for(const fraction of [.2,.78,.5]) {
        for(const yf of [.7,.35]) {
          const candidate=clampPoint({cx:clamp(r.left+r.width*fraction,width/2+8,view.width-width/2-8),cy:mix(top,bottom,yf),width,key:'world-'+(world.id||'page'),kind:'world',section:world.closest('[data-guide-section]')||section,compact:true},view,header);
          candidates.push(candidate);
        }
      }
    }
    // A text-free perimeter stop is used between spatial illustrations.
    // A full column is never mistaken for an empty docking place.
    for(const side of [0,1]) {
      for(const fraction of [.84,.63,.42,.23]) {
        candidates.push(clampPoint({cx:side?view.width-small*.42:small*.42,cy:header+(view.height-header)*fraction,width:small,key:'rail-'+side,kind:'rail',section,compact:true},view,header));
      }
    }
    let winner=null,bestCost=Infinity;
    for(const candidate of candidates) {
      const collisions=collisionCost(candidate,obstacles);
      const distance=state.initialized?Math.hypot(candidate.cx-state.cx,candidate.cy-state.cy):Math.abs(candidate.cy-wantedY);
      const worldBonus=candidate.kind==='world'?-2200:0;
      const continuity=plan?.key===candidate.key?-1600:0;
      const score=collisions*12+distance*2+worldBonus+continuity;
      if(score<bestCost){bestCost=score;winner=candidate;}
    }
    // Narrow text-only screens can have very little spare room. A small,
    // passive silhouette can sit in the paragraph whitespace rather than
    // covering a heading, form field or live link. It still travels visibly.
    if(winner&&collisionCost(winner,obstacles)>100) {
      const width=narrow.matches?64:84;
      let alternative=winner,score=Infinity;
      for(const side of [0,1])for(let y=header+50;y<view.height-30;y+=28) {
        const candidate=clampPoint({cx:side?view.width-width*.4:width*.4,cy:y,width,key:'rail-'+side,kind:'rail',section,compact:true},view,header);
        const cost=collisionCost(candidate,obstacles)*18+Math.abs(candidate.cy-wantedY)*.4+(plan?.key===candidate.key?-100:0);
        if(cost<score){score=cost;alternative=candidate;}
      }
      winner=alternative;
    }
    return winner||{cx:68,cy:view.height-110,width:small,key:'rail-0',kind:'rail',section,compact:true};
  }
  function updateTone(section) {
    const node=section||document.querySelector(isHome?'.cinematic-scene':'.p-hero')||document.body;
    const explicit=node.closest('[data-guide-tone]')?.dataset.guideTone;
    let dark=explicit==='dark';
    if(!explicit) {
      let parent=node;
      while(parent) {
        const color=getComputedStyle(parent).backgroundColor;
        const rgba=color.match(/[\d.]+/g)?.map(Number);
        if(rgba?.length>=3&&(rgba.length<4||rgba[3]>.6)) {
          dark=rgba[0]*.2126+rgba[1]*.7152+rgba[2]*.0722<145;
          break;
        }
        parent=parent.parentElement;
      }
    }
    if(isHome&&document.querySelector('.v19-journey')&&state.initialized){
      // Light sections have dark outer gutters; judge the painted position
      // instead of dropping the halo just because the active chapter is light.
      if(node.id==='about'){
        const r=node.querySelector('.v18-about-panel')?.getBoundingClientRect();
        if(r)dark=state.cx<r.left||state.cx>r.right||state.cy<r.top||state.cy>r.bottom;
      }else if(node.id==='approach'){
        const r=node.getBoundingClientRect(),inset=clamp(innerWidth*.0215,10,44);
        dark=state.cx<r.left+inset||state.cx>r.right-inset||state.cy<r.top||state.cy>r.bottom;
      }
    }
    if(node!==lastBackgroundNode||String(dark)!==lastTone) {
      guide.classList.toggle('is-dark',dark);lastBackgroundNode=node;lastTone=String(dark);
    }
  }

  function contentMayAppear(view) {
    // The whole H1 section must have left, including its final-render hold.
    // Merely bringing the next heading into the bottom of the viewport is
    // insufficient: the logo arrival owns the complete home H1 scene.
    const hero=heroBoundary?.getBoundingClientRect();
    const heading=firstContentHeading?.getBoundingClientRect();
    return Boolean(heading && heading.top < view.height-20 && (!hero || hero.bottom <= 0));
  }
  function setContentGated(value) {
    if (contentGated === value && guide.hidden === value) return;
    contentGated=value;
    guide.hidden=value;
    guide.inert=value;
    guide.classList.toggle('is-before-content',value);
    guide.setAttribute('aria-hidden',String(value));
    guide.dataset.gate=value?'before-h2':'content';
    if(value) {
      close(false, true);
      guide.classList.remove('is-positioned');
      guide.dataset.motion='before-h2';
      state.initialized=false;state.vx=state.vy=state.vw=state.speed=0;
      flight=roam=roll=null;plan=null;lastPosition=null;lastTick=lastViewTime=0;
      footerMerged=false;showFooterArrival(false,false);
    }
  }
  function randomPhase(index) {
    const value=Math.sin(index*127.1+19.37)*43758.5453;
    return value-Math.floor(value);
  }
  function startFlight(destination,reason='scroll') {
    const distance=Math.hypot(destination.cx-state.cx,destination.cy-state.cy);
    if(distance<8&&Math.abs(destination.width-state.width)<12)return;
    const sequence=flightCount+roamCount*13+1;
    const curve={start:{cx:state.cx,cy:state.cy,width:state.width},arc:0,clearance:0,
      duration:reason==='roam'||reason==='settle'?clamp(2.6+distance/350,2.8,4.2):clamp(1.45+distance/580,1.45,3.1),
      elapsed:0,key:destination.key,reason,
      lead:.18+randomPhase(sequence)*.19,trail:.62+randomPhase(sequence+3)*.20,tail:.28+randomPhase(sequence+8)*.78};
    const bend=Math.min(narrow.matches?74:150,Math.max(12,distance*(.14+randomPhase(sequence+5)*.18)));
    let lowest=Infinity,bestArc=0,bestClearance=0;
    for(const clearance of [0,1]) {
      for(const arc of [bend,-bend,bend*.36,-bend*.36,0]) {
        curve.arc=arc;let cost=0;
        for(let i=1;i<16;i++) {
          const progress=i/16,point=travelPoint(curve,destination,progress);
          const fullWidth=mix(state.width,destination.width,progress);
          const width=mix(fullWidth,Math.min(fullWidth,narrow.matches?108:176),Math.sin(progress*Math.PI)**2*clearance);
          cost+=collisionCost({...point,width},destination.obstacles||plan?.obstacles||[],5);
          if(point.cy<(destination.header??plan?.header??0)+width/3+6||point.cy>(destination.view||plan.view).height-width/3-10)cost+=100000000;
          if(point.cx<width*.4||point.cx>(destination.view||plan.view).width-width*.4)cost+=100000000;
        }
        cost+=clearance*120;
        if(cost<lowest){lowest=cost;bestArc=arc;bestClearance=clearance;}
      }
      if(lowest<80)break;
    }
    curve.arc=motionStats.arc=bestArc;curve.clearance=bestClearance;flight=curve;flightCount++;
    // Banking accompanies travel. A full roll is an occasional deliberate
    // gesture, never an automatic spin at every section or category switch.
    // Do not perform a full tumble in response to scrolling or a brief hover.
    if(reason==='roam'&&distance>38&&roamCount%3===0&&!roll&&motionClock>nextTurn)startTurn(destination.cx<state.cx?-1:1,'flight');
  }
  function targetPoint() {
    return roam ? {...roam,view:plan.view,header:plan.header,obstacles:plan.obstacles} : plan;
  }
  function beginRoam(reason='roam') {
    if(!plan||minimized||held()||motionPaused()||flight)return;
    const sequence=++roamCount,view=plan.view,header=plan.header;
    nextRoam=motionClock+14+randomPhase(sequence+31)*7;
    if(!['stage','dock','world','rail'].includes(plan.kind))return;
    const candidates=[];
    const excursion=narrow.matches?17:Math.min(80,Math.max(40,plan.width*.23));
    for(let i=0;i<5;i++) {
      const phase=randomPhase(sequence*17+i*11)*Math.PI*2;
      const point=clampPoint({...plan,cx:plan.cx+Math.cos(phase)*excursion,cy:plan.cy+Math.sin(phase)*excursion*.65,width:plan.width*(.97+randomPhase(sequence+i)*.045),key:plan.key+'-orbit-'+i},view,header);
      if(collisionCost(point,plan.obstacles,12)>40)continue;
      point.score=Math.abs(Math.hypot(point.cx-state.cx,point.cy-state.cy)-excursion);
      candidates.push(point);
    }
    candidates.sort((a,b)=>a.score-b.score);
    const winner=candidates[0];
    if(!winner)return;
    roam=winner;lastRoamKey=winner.key;roamFlights++;
    startFlight(targetPoint(),reason);
    roam.returnAt=motionClock+(flight?.duration||3)+2.4;
    nextRoam+=flight?.duration||0;
  }

  function initializeViewOrigin() {
    if(viewOriginYaw===null && Number.isFinite(bird.yaw)&&Number.isFinite(bird.tilt)) {
      viewOriginYaw=bird.yaw;viewOriginTilt=bird.tilt;
    }
  }
  function rotateView(timestamp) {
    if(footerMerged)return;
    if(componentState!=='ready'||typeof bird.rotate!=='function'||motionPaused()||held()||contentGated||previewHidden)return;
    initializeViewOrigin();
    if(viewOriginYaw===null)return;
    viewClock+=motionStats.lastDt;
    // Manual orbit ends with a short settle, then the same continuous auto-view resumes.
    const docking=plan?.kind==='footer-logo';
    if(!docking&&motionClock<viewManualUntil){lastViewTime=0;return;}
    if(lastViewTime&&timestamp-lastViewTime<1000/(narrow.matches?24:30))return;
    if(!docking&&viewClock>=nextViewChange){
      const angle=idleAngles[viewIndex++%idleAngles.length];
      idleViewOffset=angle[0];idleTiltOffset=angle[1];
      nextViewChange=viewClock+4.8+randomPhase(viewIndex+17)*3.7;
    }
    // The original V4.1 logo view has yaw=0 and tilt=0. Approach it using
    // the component's public rotate() method, as in ordinary guiding.
    const yaw=docking?0:viewOriginYaw+viewTargetYaw+idleViewOffset+Math.sin(viewClock*.31)*.14;
    const tilt=docking?0:clamp(viewOriginTilt+viewTargetTilt+idleTiltOffset+Math.sin(viewClock*.41)*.08,-.95,.95);
    const elapsed=lastViewTime?Math.min((timestamp-lastViewTime)/1000,.10):1/30;
    const response=1-Math.exp(-elapsed*(docking?4.8:1.35));
    const dyaw=Math.atan2(Math.sin(yaw-bird.yaw),Math.cos(yaw-bird.yaw))*response,dtilt=(tilt-bird.tilt)*response;
    // The supplied component owns the actual 3D camera, materials and model.
    bird.rotate(dyaw,dtilt);
    autoYaw=bird.yaw-viewOriginYaw;autoTilt=bird.tilt-viewOriginTilt;lastViewTime=timestamp;
    viewStats.updates++;viewStats.yawTravel+=Math.abs(dyaw);viewStats.tiltTravel+=Math.abs(dtilt);
  }
  function makePlan() {
    layoutDirty=false;motionStats.layoutReads++;
    const view=viewport(),header=headerBottom();
    const quote=narrow.matches&&homeQuote?.getBoundingClientRect();
    quoteBounds=quote&&quote.bottom>=header&&quote.top<=view.height?quote:null;
    setContentGated(!contentMayAppear(view));
    suppression=previewHidden||document.body.classList.contains('menu-open')||focusedField();
    guide.classList.toggle('is-suppressed',Boolean(suppression));
    if(contentGated||suppression){close(false, true);return;}
    let best=null,bestScore=Infinity,active=null,activeScore=Infinity;
    for(const section of sections) {
      const r=section.getBoundingClientRect();
      if(r.bottom<=header||r.top>=view.height)continue;
      const sectionScore=Math.abs((Math.max(r.top,header)+Math.min(r.bottom,view.height))/2-view.height*.55);
      if(sectionScore<activeScore){active=section;activeScore=sectionScore;}
      const dock=section.querySelector('[data-guide-dock]'),box=visibleRect(dock);
      if(!box||box.top<header+18||box.bottom>view.height-15||box.left<0||box.right>view.width+1)continue;
      const score=Math.abs((box.top+box.bottom)/2-view.height*.67)-(currentDock===dock?130:0);
      if(score<bestScore){best={node:dock,section,box};bestScore=score;}
    }
    const obstacles=textObstacles(view,header);
    const worlds=[...document.querySelectorAll('.repair-world,[data-guide-visual]')].filter(world=>{
      if(world.closest('.cinematic-scene,.p-hero'))return false;
      const r=world.getBoundingClientRect();return r.bottom>header+70&&r.top<view.height-70;
    });
    let next;
    let selectedStage=null,stageScore=Infinity;
    const footerTarget=footerLogoPlan(view,header);
    if(!minimized&&!footerTarget)for(const stage of document.querySelectorAll('[data-guide-stage]')) {
      const section=stage.closest('[data-guide-section]')||stage.closest('section')||active;
      const candidate=stagePlan(stage,section,view,header,obstacles);
      if(!candidate)continue;
      const focused=stage.id===focusedStageId||stage.dataset.guideStage===focusedStageId;
      const score=Math.abs(candidate.cy-(header+(view.height-header)*.53))-(currentDock===stage?180:0)-(focused?160:0)+(section===active?-40:0);
      if(score<stageScore){selectedStage=candidate;stageScore=score;}
    }
    if(footerTarget) {
      next=footerTarget;currentDock=footerLogo;
    } else if(selectedStage) {
      next=selectedStage;
      currentDock=selectedStage.stage;
    } else if(best&&!minimized) {
      const width=Math.min(best.box.width,narrow.matches?156:324);
      next={cx:best.box.left+best.box.width/2,cy:best.box.top+best.box.height/2,width,key:'dock-'+sections.indexOf(best.section),kind:'dock',section:best.section,compact:false,dock:best.node};
      currentDock=best.node;
    } else {
      currentDock=null;
      next=safeTransit(view,header,obstacles,worlds,active);
    }
    if(minimized) {
      next={cx:view.width-40,cy:view.height-40,width:48,key:'minimized',kind:'minimized',section:active,compact:true};
    }
    next.view=view;next.header=header;next.obstacles=obstacles;next.worlds=worlds;
    activeSection=next.section||active;
    updateContext(activeSection);updateTone(activeSection);
    guide.classList.toggle('is-tiny',minimized);
    guide.dataset.section=activeSection?.dataset.guideSection||activeSection?.id||'content-'+Math.max(0,sections.indexOf(activeSection));
    guide.dataset.stage=next.stage?stageIdentity(next.stage):'';
    const changed=plan?.key!==next.key;
    if(next.kind!=='footer-logo')footerMerged=false;
    // Cancel roaming/tumbling while joining the logo; leaving the footer
    // unmerges the same carrier and resumes the original journey.
    if(changed&&next.kind==='footer-logo'){
      roll=null;rollBase=Math.round(state.roll/360)*360;roam=null;flight=null;
    }
    const moved=plan&&(Math.hypot(next.cx-plan.cx,next.cy-plan.cy)>.5||Math.abs(next.width-plan.width)>.5||view.width!==plan.view.width||view.height!==plan.view.height);
    const returnFromRoam=Boolean(roam&&(changed||moved));
    if(changed||moved){roam=null;nextRoam=motionClock+8.5+randomPhase(roamCount+5)*3;}
    if(state.initialized&&!motionPaused()&&!held()&&!minimized) {
      const distance=Math.hypot(next.cx-state.cx,next.cy-state.cy);
      if(((changed||returnFromRoam)&&(distance>26||(next.kind==='footer-logo'&&Math.abs(next.width-state.width)>12)))||(!flight&&!roam&&distance>230))startFlight(next,next.kind==='footer-logo'?'footer-arrive':'scroll');
    }
    if(changed){stageChanges++;orientFor(next,focusedStageId&&(next.stage?.id===focusedStageId||next.stage?.dataset.guideStage===focusedStageId)?focusedOrientation:null);}
    plan=next;
  }
  function startTurn(direction,reason) {
    roll={start:state.roll,delta:Math.round(state.roll/360)*360+direction*360-state.roll,elapsed:0,duration:reason==='idle'?4.2:3.5,reason};
    autoTurns++;
    idleViewOffset+=(direction*.36);
    nextTurn=motionClock+18.5+randomPhase(autoTurns+29)*6;
  }
  function applyFrame() {
    const target=targetPoint();
    const arriving=target.kind==='footer-logo';
    if(!arriving)footerMerged=false;
    if(arriving&&!footerMerged&&!flight&&Math.hypot(state.cx-target.cx,state.cy-target.cy)<2.5&&Math.abs(state.width-target.width)<2.5){
      state.cx=target.cx;state.cy=target.cy;state.width=target.width;
      footerMerged=true;
      if(!motionPaused())footerArtwork?.classList.add('has-arrival-shine');
    }
    const width=state.width,height=minimized?44:width*2/3;
    const x=state.cx-width/2,y=state.cy-height/2;
    let clip='';
    if(quoteBounds&&intersects(rect(x,y,width,height),quoteBounds,20)) {
      // Paint the flight behind the form, clipping only the overlapping part.
      const bleed=64,padding=6;
      const left=clamp(quoteBounds.left-x-padding,-bleed,width+bleed).toFixed(1);
      const top=clamp(quoteBounds.top-y-padding,-bleed,height+bleed).toFixed(1);
      const right=clamp(quoteBounds.right-x+padding,-bleed,width+bleed).toFixed(1);
      const bottom=clamp(quoteBounds.bottom-y+padding,-bleed,height+bleed).toFixed(1);
      clip=`path(evenodd, "M -64 -64 H ${(width+bleed).toFixed(1)} V ${(height+bleed).toFixed(1)} H -64 Z M ${left} ${top} H ${right} V ${bottom} H ${left} Z")`;
    }
    if(clip!==quoteClip){guide.style.setProperty('clip-path',clip);quoteClip=clip;}
    const angle=state.roll*Math.PI/180;
    // Bring the mascot briefly back in depth during its roll. This only fits
    // the external alpha canvas into the existing reserved area.
    const cosine=Math.abs(Math.cos(angle)),sine=Math.abs(Math.sin(angle));
    const rollFit=Math.min(1,1/(cosine+sine*2/3),(2/3)/(sine+cosine*2/3));
    const breath=target?.kind==='footer-logo'||motionPaused()||held()?1:1+Math.sin(spatialPhase||motionClock*.9)*.009;
    const modelScale=width/NATIVE_WIDTH*rollFit*breath;
    guide.style.setProperty('--guide-x',x.toFixed(2)+'px');
    guide.style.setProperty('--guide-y',y.toFixed(2)+'px');
    guide.style.setProperty('--guide-width',width.toFixed(2)+'px');
    guide.style.setProperty('--guide-height',height.toFixed(2)+'px');
    guide.style.setProperty('--guide-roll',state.roll.toFixed(2)+'deg');
    guide.style.setProperty('--guide-scale',modelScale.toFixed(5));
    guide.style.setProperty('--guide-speed',Math.min(state.speed/500,1).toFixed(3));
    guide.classList.toggle('is-compact',Boolean(target?.compact));
    const moving=!motionPaused()&&!held()&&(Boolean(flight)||state.speed>55||Boolean(roll));
    guide.classList.toggle('is-in-flight',moving);
    guide.classList.toggle('is-rail',target?.kind==='rail');
    guide.classList.toggle('is-staged',target?.kind==='stage');
    guide.classList.toggle('motion-is-paused',motionPaused());
    guide.classList.toggle('cue-on-left',state.cx>plan.view.width*.5);
    guide.classList.add('is-positioned');
    showFooterArrival(arriving,footerMerged);
    guide.dataset.placement=arriving?(footerMerged?'footer-logo-merged':'footer-logo-arrival'):roam?'content-orbit':target.kind==='stage'?'content-stage':target.kind==='dock'?'reserved-dock':'continuous-flight';
    lastPosition={x,y,width,height,scale:modelScale,compact:Boolean(target?.compact),tiny:minimized,section:guide.dataset.section,stage:guide.dataset.stage};
    guide.dataset.motion=footerMerged?'footer-merged':motionPaused()?'paused':held()?'held':moving?'flying':'hovering';
    if(isHome&&activeSection&&['about','approach'].includes(activeSection.id)&&performance.now()-lastTonePosition>200){
      lastTonePosition=performance.now();updateTone(activeSection);
    }
    if(motionClock-lastDispatch>.075||motionPaused()) {
      lastDispatch=motionClock;
      document.dispatchEvent(new CustomEvent('kiwifix:guide-position',{detail:{x:state.cx,y:state.cy,width,scale:modelScale,roll:state.roll,moving,section:guide.dataset.section,paused:motionPaused(),roaming:Boolean(roam)}}));
    }
  }
  function update(timestamp) {
    frame=0;if(document.hidden||previewHidden){lastTick=lastViewTime=0;return;}
    renderCount++;motionStats.frames++;
    const dt=lastTick?Math.min((timestamp-lastTick)/1000,.035):1/60;lastTick=timestamp;
    motionStats.lastDt=dt;
    if(layoutDirty||!plan)makePlan();
    if(contentGated||suppression||!plan){lastTick=lastViewTime=0;return;}
    if(!state.initialized) {
      // The first entrance starts near its destination; subsequent changes
      // always start at the currently painted position, never at a new dock.
      const entry=clampPoint({cx:plan.cx+(motionPaused()?0:plan.cx>plan.view.width*.5?-54:54),cy:plan.cy+(motionPaused()?0:38),width:motionPaused()?plan.width:Math.min(plan.width*.78,narrow.matches?148:250)},plan.view,plan.header);
      state.cx=entry.cx;state.cy=entry.cy;state.width=entry.width;state.initialized=true;
      motionStats.entries++;
      nextRoam=motionClock+10.2;nextTurn=motionClock+13.5;
      if(!motionPaused()&&!minimized)startFlight(plan,'entry');
    }
    if(footerMerged&&plan.kind==='footer-logo'){
      // The overlay is transparent after merging; keep it precisely anchored
      // during continued scrolling so its next departure starts at the logo.
      state.cx=plan.cx;state.cy=plan.cy;state.width=plan.width;
      state.vx=state.vy=state.vw=state.speed=0;flight=roll=roam=null;
      applyFrame();lastTick=lastViewTime=0;return;
    }
    if(drag?.active) {
      state.vx=state.vy=state.vw=state.speed=0;applyFrame();lastTick=0;return;
    }
    if(motionPaused()||minimized) {
      state.cx=plan.cx;state.cy=plan.cy;state.width=plan.width;
      state.vx=state.vy=state.vw=state.speed=0;
      state.roll=rollBase=Math.round(state.roll/360)*360;flight=roll=roam=null;
      applyFrame();lastTick=0;return;
    }
    if(held()) {
      state.vx=state.vy=state.vw=state.speed=0;
      applyFrame();lastTick=0;return;
    }
    motionClock+=dt;
    if(roam&&!flight&&motionClock>=roam.returnAt) {
      roam=null;startFlight(plan,'settle');
    }
    if(serviceNudge&&!flight&&plan.stage&&(stageIdentity(plan.stage)===focusedStageId||plan.stage.dataset.guideStage===focusedStageId)) {
      serviceNudge=false;beginRoam('category');
    }
    if(!flight&&motionClock>=nextRoam)beginRoam();
    const target=targetPoint();
    let destination={cx:target.cx,cy:target.cy},flightWidth=null;
    if(flight) {
      flight.elapsed+=dt;
      const progress=clamp(flight.elapsed/flight.duration,0,1);
      const eased=easeFlight(progress);
      destination=travelPoint(flight,target,eased);
      const fullWidth=mix(flight.start.width,target.width,eased);
      flightWidth=mix(fullWidth,Math.min(fullWidth,narrow.matches?108:176),Math.sin(progress*Math.PI)**2*flight.clearance);
      if(progress>=1)flight=null;
    }
    const travelling=Boolean(flight);
    const idleAmplitude=target.kind==='footer-logo'?0:target.kind==='stage'?(narrow.matches?3:5):target.kind==='dock'?(narrow.matches?3:6):target.kind==='rail'?1:7;
    if(!travelling) {
      destination.cx+=(Math.sin(motionClock*.71)+Math.sin(motionClock*.27+1.4)*.42)*idleAmplitude;
      destination.cy+=(Math.sin(motionClock*.93+.8)+Math.sin(motionClock*.39)*.35)*idleAmplitude*.62;
    }
    const depthPulse=target.kind==='footer-logo'||target.kind==='rail'?1:.99+Math.sin(motionClock*.26+roamCount*.7)*.01;
    const targetWidth=flightWidth??target.width*depthPulse;
    destination=clampPoint({...destination,width:targetWidth},plan.view,plan.header);
    const sx=springAxis(state.cx,state.vx,destination.cx,9,dt),sy=springAxis(state.cy,state.vy,destination.cy,9,dt);
    let dx=sx.position-state.cx,dy=sy.position-state.cy;
    const maxStep=(narrow.matches?720:1150)*dt,step=Math.hypot(dx,dy);
    if(step>maxStep){dx*=maxStep/step;dy*=maxStep/step;sx.velocity=dx/dt;sy.velocity=dy/dt;}
    state.cx+=dx;state.cy+=dy;state.vx=sx.velocity;state.vy=sy.velocity;state.speed=Math.hypot(dx,dy)/dt;
    const sw=springAxis(state.width,state.vw,targetWidth,9,dt);state.width=sw.position;state.vw=sw.velocity;
    motionStats.maxStep=Math.max(motionStats.maxStep,Math.hypot(dx,dy));motionStats.travel+=Math.hypot(dx,dy);
    motionStats.minWidth=motionStats.minWidth===null?state.width:Math.min(motionStats.minWidth,state.width);
    motionStats.maxWidth=Math.max(motionStats.maxWidth,state.width);
    // Idle presence is a slight bank and changing 3D view; full roll is reserved for an autonomous journey.
    if(target.kind==='footer-logo'){
      roll=null;state.roll+=(rollBase-state.roll)*(1-Math.exp(-dt*9));
    } else if(roll) {
      roll.elapsed+=dt;
      const progress=clamp(roll.elapsed/roll.duration,0,1);
      state.roll=roll.start+roll.delta*easeFlight(progress);
      if(progress>=1){rollBase=state.roll;roll=null;}
    } else state.roll=rollBase+clamp(state.vx*.015,-8,8)+Math.sin(motionClock*.43)*1.3;
    rotateView(timestamp);applyFrame();
    if(footerMerged){lastTick=lastViewTime=0;return;}
    frame=requestAnimationFrame(update);
  }
  function schedule() {
    layoutDirty=true;
    if(!frame&&!document.hidden&&!previewHidden)frame=requestAnimationFrame(update);
  }
  function setMotionPaused(value) {
    sharedPaused=Boolean(value);
    if (motionPaused()) panel.classList.remove('is-opening');
    lastTick=0;schedule();
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',placePanel,{passive:true});
  window.visualViewport?.addEventListener('resize',placePanel,{passive:true});
  window.visualViewport?.addEventListener('scroll',placePanel,{passive:true});
  document.addEventListener('focusin', event => {
    if (isOpen && !panel.contains(event.target) && !guide.contains(event.target)) close(false);
    schedule();
  });
  document.addEventListener('focusout',schedule);
  // Footer animation geometry is now final, including on a fast scroll.
  document.addEventListener('animationend',event=>{if(event.target.closest?.('[data-kf-footer]'))schedule();});
  if(footerSection&&window.ResizeObserver){new ResizeObserver(schedule).observe(footerSection);}
  // V22 has a timer fallback when an animationend is skipped (e.g. offscreen).
  if(footerSection){new MutationObserver(schedule).observe(footerSection,{subtree:true,attributes:true,attributeFilter:['data-v22-motion']});}
  document.addEventListener('visibilitychange',()=>{
    lastTick=0;
    if(document.hidden){cancelAnimationFrame(frame);frame=0;}
    else schedule();
  });
  document.addEventListener('kiwifix:language',applyLanguage);
  document.addEventListener('kiwifix:motion',event=>setMotionPaused(Boolean(event.detail?.paused)));
  document.addEventListener('kiwifix:preview-visibility',event=>{
    previewHidden=Boolean(event.detail?.hidden);
    lastTick=lastViewTime=0;
    if(previewHidden){close(false, true);cancelAnimationFrame(frame);frame=0;guide.classList.add('is-suppressed');}
    else schedule();
  });
  document.addEventListener('kiwifix:spatial-progress',event=>{
    if(Number.isFinite(event.detail?.phase))spatialPhase=event.detail.phase;
  });
  document.addEventListener('kiwifix:service-focus',event=>{
    const detail=event.detail||{};
    const stage=findStage(String(detail.stageId||''));
    if(!stage)return;
    focusedStageId=stageIdentity(stage);
    focusedService=String(detail.id||'service');
    focusedOrientation=Object.hasOwn(orientations,detail.orientation)?detail.orientation:'';
    focusChanges++;serviceNudge=true;roam=null;
    orientationKey='';
    if(plan?.stage===stage)orientFor(plan,focusedOrientation);
    schedule();
  });
  function releaseDrag(event=null) {
    if(!drag || (event?.pointerId!=null && drag.id!==event.pointerId))return;
    const was=drag;drag=null;pointerHeld=false;guide.classList.remove('is-dragging');
    try{if(bird.hasPointerCapture(was.id))bird.releasePointerCapture(was.id);}catch(_){}
    if(was.active){dragReleases++;guide.dataset.dragReleases=String(dragReleases);
      if(was.rotated){orbitReleases++;guide.dataset.orbitReleases=String(orbitReleases);viewManualUntil=motionClock+1.65;lastViewTime=0;}
      roam=null;flight=null;roll=null;state.vx=state.vy=state.vw=0;
      if(plan&&!motionPaused()&&!minimized){startFlight(plan,'drag-return');nextRoam=motionClock+(flight?.duration||0)+4.5;}
    }else if(plan&&!motionPaused()&&!minimized&&!flight){nextRoam=Math.min(nextRoam,motionClock+2);}
    lastTick=0;schedule();
  }
  bird.addEventListener('pointerdown',event=>{
    if(event.button!==0||contentGated||suppression||minimized||!state.initialized)return;
    close(false, true);
    initializeViewOrigin();
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,offsetX:state.cx-event.clientX,offsetY:state.cy-event.clientY,active:false,orbitOnly:event.shiftKey,rotated:false};
    pointerHeld=true;event.preventDefault();event.stopImmediatePropagation();
    try{bird.setPointerCapture(event.pointerId);}catch(_){}
    schedule();
  },true);
  bird.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    if(!drag.active&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;
    if(!drag.active){drag.active=true;flight=null;roam=null;roll=null;guide.classList.add('is-dragging');}
    event.preventDefault();event.stopImmediatePropagation();
    if(!plan)return;
    // Normal drag translates the guide and orbits the real 3D view; Shift allows
    // focused inspection without translation. No CSS fake rotation or GLB edits.
    const deltaX=event.clientX-drag.lastX,deltaY=event.clientY-drag.lastY;
    drag.lastX=event.clientX;drag.lastY=event.clientY;
    if(componentState==='ready'&&typeof bird.rotate==='function'){
      const sensitivity=clamp(2.0/Math.max(120,state.width),.006,.017);
      const yawBefore=bird.yaw,tiltBefore=bird.tilt;
      bird.rotate(-deltaX*sensitivity,deltaY*sensitivity*.82);
      drag.rotated=true;orbitMoves++;guide.dataset.orbitMoves=String(orbitMoves);
      viewStats.yawTravel+=Math.abs(bird.yaw-yawBefore);viewStats.tiltTravel+=Math.abs(bird.tilt-tiltBefore);
    }
    if(!drag.orbitOnly){
      const point=clampPoint({cx:event.clientX+drag.offsetX,cy:event.clientY+drag.offsetY,width:state.width},plan.view,plan.header);
      state.cx=point.cx;state.cy=point.cy;
    }
    dragMoves++;guide.dataset.dragMoves=String(dragMoves);applyFrame();
  },true);
  bird.addEventListener('pointerup',e=>{if(drag){e.preventDefault();e.stopImmediatePropagation();releaseDrag(e);}},true);
  bird.addEventListener('keydown',event=>{
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){viewManualUntil=motionClock+2.2;lastViewTime=0;}
  });
  bird.addEventListener('pointercancel',releaseDrag,true);
  bird.addEventListener('lostpointercapture',releaseDrag,true);
  window.addEventListener('blur',()=>releaseDrag());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseDrag();});
  reduced.addEventListener?.('change',()=>setMotionPaused(sharedPaused));
  narrow.addEventListener?.('change',schedule);
  const languageObserver=new MutationObserver(applyLanguage);
  languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const bodyObserver=new MutationObserver(schedule);
  bodyObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
  if(window.ResizeObserver) {
    const layoutObserver=new ResizeObserver(schedule);
    for(const section of sections)layoutObserver.observe(section);
  }
  window.KiwiFixGuide = Object.freeze({
    open,close,minimize:()=>setMinimized(true),restore:()=>setMinimized(false),refresh:schedule,setMotionPaused,
    stats:()=>({version:'V4.1',guideVersion:'V35',page:pageKey,view:bird.getAttribute('view'),componentState,open:isOpen,minimized,position:lastPosition,layoutUpdates:renderCount,
      gate:{contentOnly:true,visible:!contentGated&&!suppression&&!previewHidden&&!guide.hidden&&!footerMerged,reason:contentGated?'before-h2':previewHidden?'preview-hidden':suppression?'interaction':'content',heading:firstContentHeading?.id||firstContentHeading?.textContent.trim().slice(0,90)||null,heroBottom:heroBoundary?.getBoundingClientRect().bottom??null},
      orientation:{method:'unchanged-component public rotate()',clock:viewClock,yaw:typeof bird.yaw==='number'?bird.yaw:null,tilt:typeof bird.tilt==='number'?bird.tilt:null,targetYaw:viewTargetYaw,targetTilt:viewTargetTilt,autonomousViewChanges:viewIndex,orbitMoves,orbitReleases,manualHold:Math.max(0,viewManualUntil-motionClock),...viewStats},
      composition:{nativeWidth:NATIVE_WIDTH,nativeHeight:NATIVE_WIDTH*2/3,stage:guide.dataset.stage,stageChanges,footerDock:{available:Boolean(footerLogo),merged:footerMerged,placement:guide.dataset.placement},service:focusedService,categoryChanges:focusChanges},
      motion:{dragging:Boolean(drag?.active),dragMoves,dragReleases,path:'stable content anchors + eased curved travel + critically damped follow + autonomous waypoint visits',paused:motionPaused(),reduced:reduced.matches,held:held(),phase:guide.dataset.motion,clock:motionClock,roll:state.roll,speed:state.speed,flights:flightCount,autonomousTurns:autoTurns,autonomousWaypoints:roamFlights,roamAttempts:roamCount,roaming:Boolean(roam),nextRoam,flightReason:flight?.reason||null,flightProgress:flight?Math.min(1,flight.elapsed/flight.duration):1,target:plan?(()=>{const point=targetPoint();return{x:point.cx,y:point.cy,width:point.width,kind:point.kind,key:point.key};})():null,...motionStats},assets:ASSETS})
  });
  guide.classList.toggle('is-minimized',minimized);
  applyLanguage(); schedule();
})();
