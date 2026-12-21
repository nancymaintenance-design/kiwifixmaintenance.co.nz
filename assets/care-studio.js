/* V14 service explorer: native content/links, shared image and guide movement. */
(() => {
  'use strict';
  const root=document.querySelector('.care-continuum');
  if(!root)return;
  const tabs=[...root.querySelectorAll('[data-care-service]')];
  const panels=[...root.querySelectorAll('.care-service-panel')];
  const photos=[...root.querySelectorAll('.care-service-photo')];
  const depths=[...root.querySelectorAll('[data-care-depth]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let selected=tabs[0]?.dataset.careService||'renovations', frame=0, paused=false, previewHidden=false;
  let drawCount=0, changeCount=0;
  const language=()=>document.documentElement.lang.startsWith('zh')?'zh':'en';
  function syncLabels(){
    const zh=language()==='zh';
    root.querySelectorAll('[data-label-en]').forEach(node=>node.setAttribute('aria-label',zh?node.dataset.labelZh:node.dataset.labelEn));
    root.querySelectorAll('img[data-alt-en]').forEach(node=>node.alt=node.closest('[aria-hidden=true]')?'':(zh?node.dataset.altZh:node.dataset.altEn));
  }
  function select(id, notify=true){
    const chosen=panels.find(panel=>panel.id==='care-panel-'+id);
    if(!chosen)return;
    selected=id;
    tabs.forEach(tab=>{const active=tab.dataset.careService===id;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;});
    panels.forEach(panel=>panel.hidden=panel!==chosen);
    photos.forEach(photo=>photo.classList.toggle('is-active',photo.dataset.carePhoto===chosen.dataset.careImage));
    root.dataset.service=id;
    changeCount++;
    if(notify){
      if(innerWidth<=580){const tab=tabs.find(node=>node.dataset.careService===id);tab?.scrollIntoView({behavior:reduced.matches?'auto':'smooth',block:'nearest',inline:'nearest'});}
      document.dispatchEvent(new CustomEvent('kiwifix:service-focus',{detail:{id,stageId:'care-guide-services',orientation:id==='commercial'?'left':id==='electrical'?'front':'three-quarter'}}));
      if(!reduced.matches){
        chosen.animate?.([{opacity:.2,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:350,easing:'cubic-bezier(.2,.6,.2,1)'});
      }
    }
    request();
  }
  tabs.forEach((tab,index)=>{
    tab.addEventListener('click',()=>select(tab.dataset.careService));
    tab.addEventListener('keydown',event=>{
      let next;
      if(['ArrowRight','ArrowDown'].includes(event.key))next=(index+1)%tabs.length;
      if(['ArrowLeft','ArrowUp'].includes(event.key))next=(index+tabs.length-1)%tabs.length;
      if(event.key==='Home')next=0;
      if(event.key==='End')next=tabs.length-1;
      if(next!==undefined){event.preventDefault();tabs[next].focus({preventScroll:true});select(tabs[next].dataset.careService);}
    });
  });
  // Disclosure groups remain usable with scripts disabled; only one is open
  // after a customer opens a new scene, keeping the composition readable.
  const scenes=[...root.querySelectorAll('.care-commercial-scene')];
  scenes.forEach(scene=>scene.addEventListener('toggle',()=>{
    if(scene.open)scenes.forEach(other=>{if(other!==scene)other.open=false;});
    request();
  }));
  function draw(){
    frame=0;
    if(document.hidden||previewHidden)return;
    const disabled=reduced.matches||paused;
    depths.forEach(node=>{
      const rect=node.getBoundingClientRect();
      if(rect.bottom < -120 || rect.top > innerHeight+120)return;
      const amount=disabled?0:Math.max(-32,Math.min(32,(innerHeight*.52-rect.top-rect.height*.5)*Number(node.dataset.careDepth)));
      node.style.setProperty('--care-depth',amount.toFixed(2)+'px');
    });
    drawCount++;
  }
  function request(){if(!frame&&!document.hidden&&!previewHidden)frame=requestAnimationFrame(draw);}
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;}
  addEventListener('scroll',request,{passive:true});
  addEventListener('resize',request,{passive:true});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():request());
  document.addEventListener('kiwifix:motion',event=>{paused=Boolean(event.detail?.paused);request();});
  document.addEventListener('kiwifix:preview-visibility',event=>{previewHidden=Boolean(event.detail?.hidden);if(previewHidden)stop();else request();});
  reduced.addEventListener?.('change',request);
  new MutationObserver(syncLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if('ResizeObserver'in window)new ResizeObserver(request).observe(root);
  // A single local water-ring response, away from links and controls.
  root.querySelectorAll('.care-panorama,.care-bathroom-image,.care-commercial-image').forEach(surface=>{
    surface.addEventListener('pointerdown',event=>{
      if(reduced.matches||paused||event.target.closest('a,button')||surface.querySelector('.care-water-ring'))return;
      const rect=surface.getBoundingClientRect(),ring=document.createElement('span');
      ring.className='care-water-ring';ring.setAttribute('aria-hidden','true');
      ring.style.left=(event.clientX-rect.left)+'px';ring.style.top=(event.clientY-rect.top)+'px';
      surface.append(ring);ring.addEventListener('animationend',()=>ring.remove(),{once:true});
      setTimeout(()=>ring.remove(),1300);
    },{passive:true});
  });
  select(selected,false);syncLabels();root.classList.add('care-ready');request();
  window.KiwiFixCareStudio=Object.freeze({select,stats:()=>({version:'V14',selected,groups:tabs.length,visiblePanels:panels.filter(p=>!p.hidden).length,drawCount,changeCount,paused:paused||reduced.matches||previewHidden,illustrations:'Original Blender architectural illustrations'})});
})();
