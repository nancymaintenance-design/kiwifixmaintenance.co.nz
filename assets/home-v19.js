/* Motion is a progressive enhancement of the original, static bilingual HTML. */
(() => {
  'use strict';
  const journey=document.querySelector('.v19-journey');
  if(!journey)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const q=(selector)=>[...document.querySelectorAll(selector)];
  const scenes=[
    ['title','.v19-journey .v18-intro',0],
    ['card','.v19-journey .v18-service-tile',95],
    ['title','.v19-journey .v18-atlas-end',0],
    ['process','.v19-journey .v18-process-header',0],
    ['step','.v19-journey .v18-step',120],
    ['title','.v19-journey .v18-process-foot',0],
    ['area','.v19-journey .v18-area-copy',0],
    ['credential','.v19-journey .v18-about-panel',0],
    ['title','.v19-journey .v18-project-head',0],
    ['gallery','.v19-journey .v18-gallery-stage',0],
    ['map','.v19-journey .kf-location-copy,.v19-journey .kf-location-map-wrap',115],
    ['title','.v19-journey .v18-contact-copy',0],
    ['contact','.v19-journey .v18-contact .care-brief-paper',0],
    ['footer','.kiwifix-home .space-footer .footer-title,.kiwifix-home .space-footer .footer-grid,.kiwifix-home .space-footer .footer-bottom',60]
  ];
  const nodes=new Map(), sections=q('.v19-journey > section');
  const areas=journey.querySelector('.v18-areas'),line=journey.querySelector('.v18-process');
  let frame=0,observer=null,entered=0;
  const bounded=v=>Math.max(0,Math.min(1,v));
  function reveal(node,animate=true){
    if(node.dataset.v19Motion==='entered'||node.dataset.v19Motion==='entering')return;
    observer?.unobserve(node);
    if(!animate||motion.matches||document.documentElement.classList.contains('fx-motion-paused')){
      node.dataset.v19Motion='entered';entered++;return;
    }
    const config=nodes.get(node),delay=config?.delay||0;
    node.style.setProperty('--v19-delay',delay+'ms');
    node.dataset.v19Motion='entering';
    let done=false;
    const settle=()=>{if(done)return;done=true;node.dataset.v19Motion='entered';entered++;node.removeEventListener('animationend',onEnd);};
    const onEnd=e=>{if(e.target===node)settle();};
    node.addEventListener('animationend',onEnd);
    setTimeout(settle,1600+delay); // Never leave content invisible after interruption.
  }
  function measure(){
    frame=0;const h=window.innerHeight;
    if(line){const r=line.getBoundingClientRect();line.style.setProperty('--v19-line',motion.matches?'1':bounded((h*.92-r.top)/Math.max(160,r.height*.94)).toFixed(4));}
    if(areas){const r=areas.getBoundingClientRect();if(r.bottom>0&&r.top<h){areas.style.setProperty('--v19-photo-y',motion.matches?'0px':((bounded((h-r.top)/(h+r.height))-.5)*44).toFixed(2)+'px');}}
    // Fail-open during anchor jumps, rapid scrolling, orientation changes.
    for(const node of nodes.keys())if(node.dataset.v19Motion==='pending'){
      const rect=node.getBoundingClientRect();
      if(rect.bottom<0)reveal(node,false);
      else if(rect.top<h*1.32 && rect.bottom>0)reveal(node,true);
    }
  }
  function queue(){if(!frame)frame=requestAnimationFrame(measure);}
  if(!motion.matches&&'IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting)reveal(entry.target);});},{rootMargin:'0px 0px 32% 0px',threshold:.035});
    for(const [fx,selector,stagger] of scenes){
      q(selector).forEach((node,i)=>{
        if(nodes.has(node))return;
        nodes.set(node,{fx,delay:Math.min(170,i*stagger)});
        node.dataset.v19Fx=fx;
        node.style.setProperty('--v19-angle',i%2?'5deg':'-5deg');
        node.style.setProperty('--v19-direction',i%2?'27px':'-24px');
        if(node.getBoundingClientRect().bottom<0)reveal(node,false);
        else{node.dataset.v19Motion='pending';observer.observe(node);}
      });
    }
  }
  function showAll(){if(motion.matches){for(const node of nodes.keys()){if(node.dataset.v19Motion==='entering'){node.dataset.v19Motion='entered';}else reveal(node,false);}}queue();}
  document.addEventListener('focusin',event=>{const node=event.target.closest('[data-v19-motion]');if(node)reveal(node,false);});
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  window.addEventListener('pageshow',queue);
  motion.addEventListener?.('change',showAll);
  document.addEventListener('kiwifix:motion',event=>{if(event.detail?.paused){for(const node of nodes.keys())if(node.dataset.v19Motion==='pending')reveal(node,false);}});
  window.KiwiFixHomepageMotion=Object.freeze({stats:()=>({version:19,total:nodes.size,entered,pending:[...nodes.keys()].filter(n=>n.dataset.v19Motion==='pending').length,sections:sections.map(n=>n.id),effects:[...new Set([...nodes.values()].map(v=>v.fx))],reduced:motion.matches})});
  queue();
})();
