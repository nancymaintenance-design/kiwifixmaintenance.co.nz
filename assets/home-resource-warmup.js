/* Cache selected bytes near the viewport. Motion and readiness still belong to
   the original homepage, mascot and gallery controllers. */
(() => {
  'use strict';
  if(!('IntersectionObserver' in window)||!/^https?:$/.test(location.protocol)||
     window.KiwiFixOfflineAssets||navigator.connection?.saveData)return;

  // The first texture requests made by the original gallery on approach.
  const firstGalleryThumbnails=[
    'kf-0393','kf-1170','kf-1551','kf-1650','kf-1761','kf-0607',
    'kf-1649','kf-0995','kf-1990','kf-0563','kf-0599','kf-1558',
    'kf-1752','kf-0529','kf-1770','kf-0452'
  ];
  const groups=new Map();
  const queued=new Set(),pending=[];
  let active=0,scheduled=false;
  const concurrency=3;

  function schedule(){
    if(scheduled||document.hidden||active>=concurrency||!pending.length)return;
    scheduled=true;
    if('requestIdleCallback' in window)requestIdleCallback(drain);
    else setTimeout(drain,0);
  }

  function complete(){
    active--;
    schedule();
  }

  function drain(){
    scheduled=false;
    if(document.hidden)return;
    while(active<concurrency&&pending.length){
      const {url,type}=pending.shift();
      active++;
      if(type==='image'){
        const image=new Image();
        image.fetchPriority='low';
        image.onload=image.onerror=()=>{
          image.onload=image.onerror=null;
          complete();
        };
        image.src=url;
      }else{
        fetch(url,{cache:'force-cache',priority:'low'})
          .then(response=>{if(response.ok)return response.blob();})
          .catch(()=>{})
          .finally(complete);
      }
    }
  }

  function watch(selector, assets, type='image'){
    const section=document.querySelector(selector);
    if(section&&assets.length)groups.set(section,{assets,type});
  }

  const terrain=document.querySelector('.kf-nz-relief');
  if(terrain?.getAttribute('src'))watch('#areas',[terrain.getAttribute('src')]);
  watch('#projects-gallery',firstGalleryThumbnails.map(id=>`assets/gallery/thumbs/${id}.webp`));
  if(window.WebGL2RenderingContext){
    watch('#services',['assets/kiwifix/engine.js','assets/kiwifix/kiwi-v41.glb'],'fetch');
  }

  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting||!groups.has(target))continue;
      observer.unobserve(target);
      const {assets,type}=groups.get(target);
      groups.delete(target);
      for(const asset of assets){
        const url=new URL(asset,document.baseURI).href;
        if(queued.has(url))continue;
        queued.add(url);
        pending.push({url,type});
      }
    }
    schedule();
  },{rootMargin:'170% 0px'});

  for(const section of groups.keys())observer.observe(section);
  document.addEventListener('visibilitychange',schedule);
})();
