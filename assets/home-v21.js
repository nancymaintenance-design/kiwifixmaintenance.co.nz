/* V21: a single IntersectionObserver triggers finite compositor-friendly
   animations once. No scroll listener, repeated geometry loop or animation frame. */
(() => {
  'use strict';
  const journey=document.querySelector('.v21-journey');
  if(!journey)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const nodes=new Map();
  const configs=[
    ['.v18-intro',0,16,540],
    ['.v18-service-tile',52,14,520],
    ['.v18-atlas-end',0,10,460],
    ['.v18-process-header',0,12,500],
    ['.v18-step',45,12,480],
    ['.v18-process-foot',0,8,450],
    ['.v18-area-copy',0,12,520],
    ['.v18-about-panel',0,12,520],
    ['.v18-project-head',0,10,480],
    // Intentionally no animation or clipping on the live user-supplied WebGL gallery.
    ['.kf-location-copy,.kf-location-map-wrap',65,9,480],
    ['.v18-contact-copy,.v18-contact .care-brief-paper',65,10,520],
    ['.space-footer .footer-title,.space-footer .footer-grid,.space-footer .footer-bottom',45,8,450]
  ];
  let observer=null,entered=0;
  const disabled=()=>reduced.matches||document.documentElement.classList.contains('fx-motion-paused');
  const finish=node=>{
    if(node.dataset.v21Entry==='entered')return;
    observer?.unobserve(node);
    const state=nodes.get(node);
    if(state?.timer)clearTimeout(state.timer);
    node.dataset.v21Entry='entered';
    entered++;
  };
  const reveal=(node,animate=true)=>{
    if(node.dataset.v21Entry==='entered'||node.dataset.v21Entry==='entering'){
      if(!animate)finish(node);
      return;
    }
    observer?.unobserve(node);
    if(!animate||disabled()){finish(node);return;}
    node.dataset.v21Entry='entering';
    const state=nodes.get(node);
    state.timer=setTimeout(()=>finish(node),state.duration+state.delay+120);
  };
  const settleAll=()=>nodes.forEach((_,n)=>finish(n));
  if(!('IntersectionObserver' in window)||disabled())return;
  // Prepare only a small fixed number of real content groups. Geometry is read
  // together once, before writes, to avoid synchronous layout churn.
  for(const [selector,stagger,lift,duration] of configs){
    const group=[...document.querySelectorAll(selector)].filter(n=>journey.contains(n)||n.closest('.kiwifix-home .space-footer'));
    group.forEach((node,i)=>{
      if(!nodes.has(node))nodes.set(node,{delay:Math.min(i*stagger,120),lift,duration,above:node.getBoundingClientRect().bottom<=0,timer:0});
    });
  }
  // Start just before the fold; at high wheel speeds no waiting on a timeline.
  observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(entry.isIntersecting)reveal(entry.target);
      else if(entry.boundingClientRect.bottom<=0)finish(entry.target);
    }
  },{rootMargin:'0px 0px 12% 0px',threshold:0});
  for(const [node,state] of nodes){
    if(state.above){finish(node);continue;}
    node.style.setProperty('--v21-delay',state.delay+'ms');
    node.style.setProperty('--v21-lift',state.lift+'px');
    node.style.setProperty('--v21-duration',state.duration+'ms');
    node.dataset.v21Entry='pending';
    node.addEventListener('animationend',e=>{if(e.target===node&&e.animationName==='v21-arrive')finish(node);});
    observer.observe(node);
  }
  function settleAnchor(){
    let anchor;try{anchor=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}
    if(!anchor)return;
    nodes.forEach((_,node)=>{if(node===anchor||node.contains(anchor))finish(node);});
  }
  document.addEventListener('focusin',e=>{const node=e.target.closest('[data-v21-entry]');if(node)finish(node);});
  window.addEventListener('hashchange',settleAnchor);
  reduced.addEventListener?.('change',()=>{if(reduced.matches)settleAll();});
  document.addEventListener('kiwifix:motion',e=>{if(e.detail?.paused)settleAll();});
  settleAnchor();
  window.KiwiFixHomepageMotion=Object.freeze({stats:()=>({version:21,mode:'intersection-once',total:nodes.size,entered,pending:[...nodes.keys()].filter(n=>n.dataset.v21Entry==='pending').length,entering:[...nodes.keys()].filter(n=>n.dataset.v21Entry==='entering').length,scrollListeners:0,continuousFrames:0})});
})();
