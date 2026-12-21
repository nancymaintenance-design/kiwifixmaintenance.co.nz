/* Contact-only interaction. No third-party dependencies, request, form submit
   handler, stored customer data or shared mascot mutation. */
(() => {
  'use strict';
  const root=document.querySelector('.kf-contact-r3 .kc-main');
  if(!root)return;
  const stage=root.querySelector('[data-kc-stage]');
  const consoleFace=root.querySelector('[data-kc-console]');
  const form=root.querySelector('[data-kf-enquiry]');
  if(!stage||!consoleFace||!form)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pointer=matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1001px)');
  let paused=document.documentElement.dataset.kiwiMotion==='paused'||document.documentElement.classList.contains('fx-motion-paused');
  const motionAllowed=()=>!paused&&!reduced.matches&&!document.hidden;
  let observer=null, pendingFrame=0,pendingPoint=null,editing=false;
  const revealTargets=[...root.querySelectorAll('[data-kc-reveal]')];
  const seen=new Set();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const editableSelector='input,select,textarea,button,label,[role="status"]';
  function settle(){
    if(pendingFrame)cancelAnimationFrame(pendingFrame);
    pendingFrame=0;pendingPoint=null;
    for(const [key,value] of Object.entries({'--kc-rx':'0deg','--kc-ry':'0deg','--kc-x':'0px','--kc-y':'0px','--kc-layer-x':'0px','--kc-layer-y':'0px'})){
      consoleFace.style.setProperty(key,value);
    }
  }
  function finishStage(){
    stage.querySelectorAll('.kc-arriving').forEach(el=>{el.classList.remove('kc-arriving');seen.add(el);observer?.unobserve(el);});
  }
  function focusLock(){
    editing=true;stage.classList.add('kc-editing');settle();finishStage();
  }
  function focusState(){
    editing=stage.contains(document.activeElement);
    stage.classList.toggle('kc-editing',editing);
    if(editing){settle();finishStage();}
  }
  const isBusy=()=>form.getAttribute('aria-busy')==='true';
  function permitted(){
    return motionAllowed()&&pointer.matches&&!editing&&!isBusy()&&!consoleFace.classList.contains('kc-arriving');
  }
  function drawPoint(){
    pendingFrame=0;
    if(!pendingPoint||!permitted())return settle();
    // Read untransformed stage geometry once; max <3 degrees, <4px travel.
    const rect=stage.getBoundingClientRect();
    if(rect.width<=0||rect.height<=0)return settle();
    const x=clamp((pendingPoint.x-rect.left)/rect.width*2-1,-1,1);
    const y=clamp((pendingPoint.y-rect.top)/rect.height*2-1,-1,1);
    consoleFace.style.setProperty('--kc-rx',(-y*1.6).toFixed(2)+'deg');
    consoleFace.style.setProperty('--kc-ry',(x*2.1).toFixed(2)+'deg');
    consoleFace.style.setProperty('--kc-x',(x*3.3).toFixed(2)+'px');
    consoleFace.style.setProperty('--kc-y',(y*2.4).toFixed(2)+'px');
    consoleFace.style.setProperty('--kc-layer-x',(x*-4.2).toFixed(2)+'px');
    consoleFace.style.setProperty('--kc-layer-y',(y*-3.5).toFixed(2)+'px');
  }
  stage.addEventListener('pointermove',event=>{
    // Pointer entry into native controls returns the entire chassis to neutral.
    // A focused field fixes every layer until the person leaves the form.
    if(event.pointerType!=='mouse'||!permitted()||event.target.closest?.(editableSelector)){settle();return;}
    pendingPoint={x:event.clientX,y:event.clientY};
    if(!pendingFrame)pendingFrame=requestAnimationFrame(drawPoint);
  });
  stage.addEventListener('pointerleave',settle);
  stage.addEventListener('pointercancel',settle);
  stage.addEventListener('focusin',focusLock);
  stage.addEventListener('focusout',()=>requestAnimationFrame(focusState));
  stage.addEventListener('pointerdown',event=>{
    if(event.target.closest?.(editableSelector)){settle();finishStage();}
  },true);
  form.addEventListener('submit',()=>{settle();finishStage();});
  function release(){
    settle();revealTargets.forEach(el=>{el.classList.remove('kc-arriving');seen.add(el);});observer?.disconnect();
  }
  function delayFor(node){
    if(node===consoleFace)return 65;
    if(node.matches('.kc-channel'))return 115+Math.max(0,[...root.querySelectorAll('.kc-channel')].indexOf(node))*65;
    if(node.closest('.kc-form-body'))return 170+Math.min(6,[...form.querySelectorAll('[data-kc-reveal]')].indexOf(node))*40;
    return 35+Math.max(0,revealTargets.indexOf(node)%3)*45;
  }
  function arrive(node){
    if(seen.has(node))return;
    seen.add(node);observer?.unobserve(node);
    if(!motionAllowed()||editing&&stage.contains(node))return;
    node.style.setProperty('--kc-delay',delayFor(node)+'ms');
    node.classList.add('kc-arriving');
    node.addEventListener('animationend',event=>{if(event.target===node)node.classList.remove('kc-arriving');});
  }
  if(motionAllowed()&&'IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{if(entry.isIntersecting)arrive(entry.target);});
    },{rootMargin:'0px 0px 60px 0px',threshold:.015});
    // Start above-the-fold entrance immediately, before the first pointer event.
    revealTargets.forEach(node=>{
      const bounds=node.getBoundingClientRect();
      if(bounds.bottom>0&&bounds.top<innerHeight+50)arrive(node);
      else observer.observe(node);
    });
  }
  reduced.addEventListener?.('change',()=>{if(reduced.matches)release();else settle();});
  pointer.addEventListener?.('change',settle);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  document.addEventListener('kiwifix:motion',event=>{paused=!!(event.detail?.paused||event.detail?.reduced);if(paused)release();else settle();});
  // Preserve the existing guide's H2 gate and final logo arrival, even on a tall
  // screen where the deleted duplicate map previously provided the scroll room.
  // The added room belongs to the reserved guide dock, not an empty extra panel.
  const more=root.querySelector('.kc-more');
  const footer=document.querySelector('[data-kf-footer]');
  function guideRoom(){
    if(!more||!footer)return;
    const h=footer.getBoundingClientRect().height;
    const room=innerWidth>1000&&h>100?Math.max(0,Math.ceil(innerHeight-h+26)):0;
    more.style.setProperty('--kc-guide-room',room+'px');
  }
  guideRoom();
  if('ResizeObserver' in window&&footer){const ro=new ResizeObserver(guideRoom);ro.observe(footer);}
  window.addEventListener('resize',guideRoom,{passive:true});
  document.addEventListener('kiwifix:language',guideRoom);
  window.addEventListener('blur',settle);
  window.addEventListener('resize',settle,{passive:true});
})();
