/* V23: independent, finite entrance choreography. No scroll listener or RAF.
   Trigger inside the visible viewport; re-arm only after leaving a 180px buffer. */
(() => {
 'use strict';
 const journey=document.querySelector('.v22-journey');
 if(!journey||!('IntersectionObserver'in window))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const disabled=()=>reduced.matches||document.documentElement.classList.contains('fx-motion-paused');
 const specs=[
 ['.v18-intro','title',0,850],
 ['.kf-freeform[data-freeform] .kf-service-frame','card',65,660],
 ['.v18-process-header','sweep',0,800],
 ['.v18-step','step',100,860],
 ['.v18-process-foot','sweep',0,760],
 ['.kf-nz-terrain-stage:not([data-kf-impact])','terrain',0,1060],
 ['.v18-area-copy','side',0,920],
 ['.v18-about-story','side',0,830],
 ['.v18-credentials','sheet',0,970],
 ['.v18-project-head','project',0,920],
 ['.v18-projects>.v18-note','sweep',0,740],
 ['.kf-location-copy','mapcopy',0,860],
 // Animate only the framing accents: neither iframe nor ancestors are transformed or faded.
 ['.kf-location-map-heading','mapedge',0,820],
 ['.kf-location-map-foot','mapedge',0,820],
 ['.v18-contact-copy','side',0,870],
 ['.v18-contact .care-brief-paper','form',0,950],
 ['.space-footer .footer-title','footer',0,850],
 ['.space-footer .footer-grid>div','footer',86,820],
 ['.space-footer .footer-bottom','footer',0,760]
 ];
 const nodes=new Map(); let count=0,active=0;
 function state(n,s){n.dataset.v22Motion=s;}
 function finish(n) {
   const d=nodes.get(n);if(!d)return;
   if(d.timer){clearTimeout(d.timer);d.timer=0;}
   if(n.dataset.v22Motion==='entering')active=Math.max(0,active-1);
   state(n,'shown');
 }
 function start(n) {
   const d=nodes.get(n);if(!d||n.dataset.v22Motion!=='waiting')return;
   if(disabled()){finish(n);return;}
   state(n,'entering');active++;count++;d.plays++;
   d.timer=setTimeout(()=>finish(n),d.duration+d.delay+160);
 }
 function reset(n) {
   if(disabled()||n.contains(document.activeElement))return;
   const d=nodes.get(n);if(!d)return;
   if(!d.seen)return;
   finish(n);state(n,'waiting');
 }
 // Initial geometry reads grouped before styles are written.
 for(const [selector,fx,stagger,duration] of specs) {
  [...document.querySelectorAll(selector)].filter(n=>journey.contains(n)||n.closest('.kiwifix-home .space-footer')).forEach((n,i)=>{
   if(!nodes.has(n))nodes.set(n,{fx,delay:Math.min(i*stagger,285),direction:i%2===0?-1:1,duration,seen:false,plays:0,timer:0});
  });
 }
 const trigger=new IntersectionObserver(entries=>{
   for(const e of entries) {
    const d=nodes.get(e.target);if(!d)continue;
    if(e.isIntersecting){d.seen=true;start(e.target);}
   }
 },{rootMargin:'0px 0px -7% 0px',threshold:0.035});
 const buffer=new IntersectionObserver(entries=>{
   for(const e of entries)if(!e.isIntersecting)reset(e.target);
 },{rootMargin:'180px 0px 180px 0px',threshold:0});
 for(const [n,d] of nodes) {
   n.dataset.v22Fx=d.fx;
   n.style.setProperty('--v22-delay',d.delay+'ms');
   n.style.setProperty('--v22-time',d.duration+'ms');
   n.style.setProperty('--v22-dir',String(d.direction));
   state(n,disabled()?'shown':'waiting');
   n.addEventListener('animationend',e=>{if(e.target===n&&!e.pseudoElement&&e.animationName.startsWith('kf22-'))finish(n);});
   trigger.observe(n);buffer.observe(n);
 }
 // Deep links and keyboard access should not conceal the actual focused content.
 document.addEventListener('focusin',e=>{const n=e.target.closest('[data-v22-motion]');if(n)finish(n);});
 function revealAnchor(){
  let n;try{n=document.getElementById(decodeURIComponent(location.hash.slice(1)))}catch{}
  if(!n)return;for(const el of nodes.keys())if(el===n||el.contains(n))finish(el);
 }
 addEventListener('hashchange',revealAnchor);revealAnchor();
 const sync=()=>{if(disabled())for(const n of nodes.keys())finish(n);};
 reduced.addEventListener?.('change',sync);
 document.addEventListener('kiwifix:motion',sync);
 window.KiwiFixHomepageMotion=Object.freeze({stats:()=>({version:23,mode:'viewport-choreography',groups:nodes.size,plays:count,active,scrollListeners:0,continuousFrames:0,styles:[...new Set([...nodes.values()].map(d=>d.fx))]})});
})();
