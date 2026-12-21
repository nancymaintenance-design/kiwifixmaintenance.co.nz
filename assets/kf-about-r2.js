/* About R2: page-local, bounded interactions. No network calls or new permanent animation loop. */
(() => {
  'use strict';
  const root = document.querySelector('.kf-about-r2 .kb-about-body');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const gallery = root.querySelector('[data-kb-capability]');
  if (gallery) {
    const keys = Array.from(gallery.querySelectorAll('[data-kb-select]'), el => el.dataset.kbSelect);
    const controls = Array.from(gallery.querySelectorAll('[data-kb-select]'));
    const cards = Array.from(gallery.querySelectorAll('[data-kb-photo]'));
    const details = Array.from(gallery.querySelectorAll('[data-kb-detail]'));
    let active = '', hoverTimer = 0, animations = [];
    function stopAnimations() {
      animations.forEach(an => an.cancel()); animations = [];
    }
    function select(key, animate = true) {
      if (!keys.includes(key) || active === key) return;
      const moved = animate && !reduce.matches;
      const before = new Map(moved ? cards.filter(el => !el.hidden).map(el => [el.dataset.kbPhoto, el.getBoundingClientRect()]) : []);
      stopAnimations();
      active = key;
      const idx = keys.indexOf(key);
      const order = [...keys.slice(idx), ...keys.slice(0, idx)];
      gallery.dataset.enhanced = 'true';
      gallery.dataset.active = key;
      cards.forEach(el => {
        const slot = order.indexOf(el.dataset.kbPhoto);
        el.dataset.slot = String(slot);
        el.hidden = slot > 2;
        el.setAttribute('aria-pressed',String(slot === 0));
      });
      controls.forEach(el => el.setAttribute('aria-pressed',String(el.dataset.kbSelect === key)));
      details.forEach(el => { el.hidden = el.dataset.kbDetail !== key; });
      if (moved) cards.filter(el => !el.hidden).forEach(el => {
        if (typeof el.animate !== 'function') return;
        const from = before.get(el.dataset.kbPhoto), to = el.getBoundingClientRect();
        if (!to.width || !to.height) return;
        let keyframes = [{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}];
        if (from && from.width && from.height) {
          keyframes = [{transformOrigin:'top left',transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`},{transformOrigin:'top left',transform:'none'}];
        }
        const animation = el.animate(keyframes,{duration:570,easing:'cubic-bezier(.18,.74,.24,1)',fill:'none'});
        animations.push(animation);
        animation.onfinish = () => { animations = animations.filter(an => an !== animation); };
      });
    }
    controls.forEach((el,idx) => {
      el.addEventListener('click',() => { clearTimeout(hoverTimer); select(el.dataset.kbSelect); });
      el.addEventListener('pointerenter',() => {
        if (!fine.matches) return;
        clearTimeout(hoverTimer); hoverTimer = setTimeout(() => select(el.dataset.kbSelect),105);
      });
      el.addEventListener('pointerleave',() => clearTimeout(hoverTimer));
      el.addEventListener('keydown',e => {
        const offsets = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};
        if (!(e.key in offsets) && e.key !== 'Home' && e.key !== 'End') return;
        e.preventDefault();
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? keys.length-1 : (idx+offsets[e.key]+keys.length)%keys.length;
        controls[next].focus(); select(keys[next]);
      });
    });
    cards.forEach(el => el.addEventListener('click',() => select(el.dataset.kbPhoto)));
    select(keys[0],false);
    reduce.addEventListener?.('change',() => { if (reduce.matches) stopAnimations(); });
    document.addEventListener('visibilitychange',() => { if(document.hidden){clearTimeout(hoverTimer);stopAnimations();} });
  }
  // Complement the original guide's scroll gating without adding another render loop.
  const reveals = Array.from(root.querySelectorAll('.kb-reveal'));
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('kb-pending');entry.target.classList.add('kb-in');
        observer.unobserve(entry.target);
      });
    },{threshold:.07,rootMargin:'0px 0px -14px 0px'});
    root.classList.add('kb-motion');
    reveals.forEach(el => {
      // Never flicker or hide initial viewport content.
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) { el.classList.add('kb-in'); return; }
      el.classList.add('kb-pending'); observer.observe(el);
    });
    const clearReveals = () => {
      observer.disconnect();
      reveals.forEach(el => {el.classList.remove('kb-pending');el.classList.add('kb-in');});
    };
    root.addEventListener('focusin',e => {
      const box=e.target.closest('.kb-reveal');
      if(box){box.classList.remove('kb-pending');box.classList.add('kb-in');observer.unobserve(box);}
    });
    reduce.addEventListener?.('change',() => {if(reduce.matches) clearReveals();});
    // Direct anchor navigation must never leave the target unseen.
    function revealAnchor() {
      const target=document.getElementById(location.hash.slice(1));
      if(target) reveals.filter(el=>target.contains(el)||el.contains(target)).forEach(el=>{el.classList.remove('kb-pending');el.classList.add('kb-in');observer.unobserve(el);});
    }
    window.addEventListener('hashchange',revealAnchor);
    revealAnchor();
  }
  // Photo parallax is pointer-driven and only updates in response to a pointer event.
  root.querySelectorAll('[data-kb-parallax]').forEach(stage => {
    let frame=0, x=0, y=0;
    function reset(){if(frame) cancelAnimationFrame(frame);frame=0;stage.style.setProperty('--kb-x','0px');stage.style.setProperty('--kb-y','0px');}
    stage.addEventListener('pointermove',e=>{
      if(!fine.matches || reduce.matches) return;
      const r=stage.getBoundingClientRect();
      if(!r.width||!r.height)return;
      x=Math.max(-13,Math.min(13,(e.clientX-r.left-r.width/2)/r.width*26));
      y=Math.max(-10,Math.min(10,(e.clientY-r.top-r.height/2)/r.height*20));
      if(frame)return;
      frame=requestAnimationFrame(()=>{frame=0;stage.style.setProperty('--kb-x',x.toFixed(2)+'px');stage.style.setProperty('--kb-y',y.toFixed(2)+'px');});
    },{passive:true});
    stage.addEventListener('pointerleave',reset);
    stage.addEventListener('pointercancel',reset);
    reduce.addEventListener?.('change',reset);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();});
  });
  function updateAlt(){
    const lang=document.documentElement.lang.startsWith('zh')?'zh':'en';
    root.querySelectorAll('[data-alt-en][data-alt-zh]').forEach(img=>img.alt=lang==='zh'?img.dataset.altZh:img.dataset.altEn);
  }
  document.addEventListener('kiwifix:language',updateAlt);updateAlt();
})();
