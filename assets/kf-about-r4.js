
/* About R4: page-local, bounded interactions. No network calls or new permanent animation loop. */
(() => {
  'use strict';
  const root = document.querySelector('.kf-about-r2 .kb-about-body');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const fern = root.querySelector('.kb-fern-motion');
  if (fern && 'IntersectionObserver' in window) {
    let visible = false;
    const syncFern = () => fern.classList.toggle('kb-fern-breathing', visible && !document.hidden && !reduce.matches);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncFern();
    }).observe(fern);
    document.addEventListener('visibilitychange', syncFern);
    reduce.addEventListener?.('change', syncFern);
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
    const revealHash = () => {
      if(!location.hash) return;
      let id = location.hash.slice(1);
      try { id = decodeURIComponent(id); } catch (_) { return; }
      const target=document.getElementById(id);
      if(target) reveals.filter(el=>target.contains(el)||el.contains(target)).forEach(el=>{el.classList.remove('kb-pending');el.classList.add('kb-in');observer.unobserve(el);});
    };
    window.addEventListener('hashchange',revealHash);
    revealHash();
  }
  // Bring the story into place with the scroll, including when the photos and
  // copy enter at different times in the single-column layout.
  const story = root.querySelector('#our-story');
  if (story && !reduce.matches) {
    const offsets = {heading: 12, photos: 22, copy: 22};
    const pieces = [...story.querySelectorAll('[data-kb-story-enter]')].map(node => ({node, rise: 0}));
    const events = new AbortController();
    const options = {passive: true, signal: events.signal};
    let frame = 0;

    function settleStory() {
      events.abort();
      cancelAnimationFrame(frame);
      story.classList.remove('kb-story-flow');
      for (const {node} of pieces) {
        node.style.removeProperty('--kb-story-rise');
        node.style.removeProperty('--kb-story-opacity');
      }
    }

    function renderStory() {
      frame = 0;
      const viewport = innerHeight;
      const positions = pieces.map(piece => {
        const {node, rise} = piece;
        const distance = offsets[node.dataset.kbStoryEnter];
        const top = node.getBoundingClientRect().top - rise;
        const start = viewport + 32;
        const travel = Math.min(220, viewport * .26) + (node.dataset.kbStoryEnter === 'copy' ? 24 : 0);
        const progress = Math.max(0, Math.min(1, (start - top) / travel));
        const ease = progress * progress * (3 - 2 * progress);
        return {rise: distance * (1 - ease), opacity: .74 + .26 * ease};
      });

      if (positions.every(position => position.rise === 0)) {
        settleStory();
        return;
      }

      pieces.forEach((piece, index) => {
        const {rise, opacity} = positions[index];
        piece.rise = rise;
        piece.node.style.setProperty('--kb-story-rise', `${rise}px`);
        piece.node.style.setProperty('--kb-story-opacity', opacity);
      });
    }

    function scheduleStory() {
      if (!frame) frame = requestAnimationFrame(renderStory);
    }

    function skipStoryMotionForAnchor() {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { return false; }
      if (!story.contains(document.getElementById(id))) return false;
      settleStory();
      return true;
    }

    if (pieces.length && !skipStoryMotionForAnchor()) {
      story.classList.add('kb-story-flow');
      window.addEventListener('scroll', scheduleStory, options);
      window.addEventListener('resize', scheduleStory, options);
      window.addEventListener('hashchange', skipStoryMotionForAnchor, options);
      story.addEventListener('focusin', settleStory, options);
      reduce.addEventListener('change', settleStory, options);
      renderStory();
    }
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
