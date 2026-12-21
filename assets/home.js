/* V10 interface behaviour. The original architectural H1 controller remains unchanged. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const language = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const words = (en, zh) => language() === 'zh' ? zh : en;
  const business = {
    repairs:{label:['REPAIR THE DETAILS','照顾日常使用细节'],title:['Keep everyday spaces working.','让日常使用的空间顺畅运转。'],description:['We organise door, wall, floor and fixture repairs around the areas involved and the access available.','我们结合涉及的空间与进场条件，安排门、墙面、地面与设施维修。'],href:'commercial/index.html#workspaces',link:['View the repair scope','查看维修范围']},
    planned:{label:['CONNECT THE UPKEEP','把维护安排衔接起来'],title:['Give maintenance a clearer plan.','让日常维护更有条理。'],description:['We discuss building areas, related tasks and visit arrangements so connected maintenance can be considered together.','我们把建筑部位、关联事项与进场安排放在一起沟通，协调相关维护。'],href:'commercial/index.html#maintenance-plan',link:['Explore maintenance planning','了解维护安排']},
    tenancy:{label:['PREPARE FOR WHAT’S NEXT','为下一阶段使用做好准备'],title:['Bring handover repairs together.','统筹交接前后的维修工作。'],description:['We connect the agreed repair list with the spaces involved, from paintwork and floors to cupboards, doors and fittings.','我们将约定的维修清单落实到涉及的空间，从漆面和地板，到柜体、门及五金配件。'],href:'commercial/index.html#between-tenancies',link:['Plan between-tenancy repairs','了解租户交接维修']}
  };
  const scope = {
    renovations:['Renovations','翻新'],
    appliances:['Household appliances','大型家用电气设备'],
    interiors:['Interior maintenance','室内维护'],
    exterior:['Roof and exterior','屋面与外墙'],
    outdoors:['Outdoor spaces','户外空间'],
    systems:['Plumbing and electrical','水电与设施']
  };
  let coreScene='property',businessMode='repairs';
  function setPair(node,pair){if(node)node.textContent=pair[language()==='zh'?1:0];}
  function updateBusiness(id){
    if(!business[id]||!$('#business-details'))return;
    businessMode=id;const item=business[id];
    $$('[data-business-mode]').forEach(button=>{
      const active=button.dataset.businessMode===id;
      button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
    });
    $('#business-details').setAttribute('aria-labelledby','business-'+id);
    setPair($('#business-label'),item.label);setPair($('#business-title'),item.title);
    setPair($('#business-description'),item.description);
    $('#business-link').textContent=item.link[language()==='zh'?1:0]+' ↗';$('#business-link').href=item.href;
  }
  // V17: decode the next photograph before changing the selected scene.
  // This does not touch the approved H1 scene controller or its scroll progress.
  const core=$('#services.v18-services'), bridge=$('.core-threshold');
  const corePhotos=$$('[data-core-photo]'), coverImages=$$('.kf-service-photo');
  const warmPromises=new WeakMap(), decoded=new Set();
  let sceneRequest=0, leavingTimer=0, warmPhase='waiting', warmStart=0, bridgeProgress=1, atlasProgress=1, transitionFrame=0;
  const clamp01=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{const t=clamp01(x);return t*t*(3-2*t);};
  function prepareImage(img,priority='auto'){
    if(!img)return Promise.resolve(false);
    if(decoded.has(img))return Promise.resolve(true);
    if(warmPromises.has(img))return warmPromises.get(img);
    img.loading='eager';if('fetchPriority' in img)img.fetchPriority=priority;
    const promise=(typeof img.decode==='function'?img.decode():new Promise((resolve,reject)=>{
      if(img.complete){img.naturalWidth?resolve():reject(new Error('image not loaded'));return;}
      img.addEventListener('load',resolve,{once:true});img.addEventListener('error',reject,{once:true});
    })).then(()=>{if(img.naturalWidth>0){decoded.add(img);return true;}return false;}).catch(()=>Boolean(img.complete&&img.naturalWidth>0)).then(ok=>{if(ok)decoded.add(img);else warmPromises.delete(img);return ok;});
    warmPromises.set(img,promise);return promise;
  }
  function warmCore(){
    if(!core||warmPhase!=='waiting')return;
    warmPhase='primary';warmStart=performance.now();core.dataset.coreWarm='primary';
    const first=corePhotos.find(img=>img.dataset.corePhoto==='property');
    const immediate=[first,...coverImages].filter(Boolean);
    Promise.all(immediate.map((img,i)=>prepareImage(img,i===0?'high':'auto'))).then(results=>{
      warmPhase=results.every(Boolean)?'primary-ready':'partial';core.dataset.coreWarm=warmPhase;
      const startOthers=()=>{
        Promise.all(corePhotos.map(img=>prepareImage(img,'low'))).then(all=>{
          warmPhase=all.every(Boolean)&&coverImages.every(img=>decoded.has(img))?'all-ready':'partial';
          core.dataset.coreWarm=warmPhase;
        });
      };
      if('requestIdleCallback' in window)requestIdleCallback(startOthers,{timeout:650});
      else setTimeout(startOthers,60);
    });
  }
  function syncCoreLabels(){
    if(!core)return;
    $$('[data-photo-alt-en]').forEach(img=>img.alt=language()==='zh'?img.dataset.photoAltZh:img.dataset.photoAltEn);
  }
  function commitCoreScene(scene,notify){
    if(!core)return;
    const changed=coreScene!==scene;
    if(changed){
      const previous=corePhotos.find(img=>img.dataset.corePhoto===coreScene);
      clearTimeout(leavingTimer);corePhotos.forEach(img=>img.removeAttribute('data-core-leaving'));
      if(previous&&!reduced.matches){
        previous.dataset.coreLeaving='true';
        leavingTimer=setTimeout(()=>previous.removeAttribute('data-core-leaving'),760);
      }
    }
    coreScene=scene;core.dataset.coreActive=scene;
    $$('[data-core-scene]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.coreScene===scene));
      button.removeAttribute('data-pending');
    });
    core.removeAttribute('aria-busy');
    corePhotos.forEach(img=>img.setAttribute('aria-hidden',String(img.dataset.corePhoto!==scene)));
    $$('[data-core-scene-group]').forEach(group=>group.classList.toggle('is-active',group.dataset.coreSceneGroup===scene));
    syncCoreLabels();
    if(changed && notify){
      const orientation={property:'right',commercial:'front',interior:'three-quarter',exterior:'left',systems:'three-quarter',carpentry:'front'}[scene];
      document.dispatchEvent(new CustomEvent('kiwifix:service-focus',{detail:{stageId:'core-guide-spot',id:'core-'+scene,orientation}}));
    }
  }
  async function updateCoreScene(scene,notify=true){
    const photo=corePhotos.find(img=>img.dataset.corePhoto===scene);
    if(!core||!photo)return false;
    const token=++sceneRequest;
    if(scene===coreScene){commitCoreScene(scene,false);return true;}
    $$('[data-core-scene]').forEach(button=>{
      if(button.dataset.coreScene===scene)button.dataset.pending='true';
      else button.removeAttribute('data-pending');
    });
    core.setAttribute('aria-busy','true');
    const ready=await prepareImage(photo,'auto');
    if(token!==sceneRequest)return false;
    if(!ready){
      core.removeAttribute('aria-busy');
      $$('[data-core-scene]').forEach(button=>button.removeAttribute('data-pending'));
      return false;
    }
    commitCoreScene(scene,notify);return true;
  }
  function measureTransition(){
    transitionFrame=0;if(!core||!bridge)return;
    const h=Math.max(1,window.innerHeight), r=bridge.getBoundingClientRect(), c=core.getBoundingClientRect();
    // Start after the hero is near completion, roughly 1.8 viewports BEFORE
    // the first visible service pixel. Never compete with the hero on load.
    if(r.top<h*2.8&&r.bottom>-h)warmCore();
    bridgeProgress=reduced.matches?1:ease((h-r.top)/(h*.84));
    atlasProgress=reduced.matches?1:ease((h-c.top)/(h*.78));
    bridge.style.setProperty('--bridge-progress',bridgeProgress.toFixed(4));
    core.style.setProperty('--atlas-enter',atlasProgress.toFixed(4));
  }
  function queueTransition(){if(!transitionFrame&&!document.hidden)transitionFrame=requestAnimationFrame(measureTransition);}
  window.addEventListener('scroll',queueTransition,{passive:true});
  window.addEventListener('resize',queueTransition,{passive:true});
  document.addEventListener('visibilitychange',queueTransition);
  reduced.addEventListener?.('change',queueTransition);
  // The framework may calculate the H1 scroll range after its first paint.
  if('ResizeObserver' in window&&$('#scene'))new ResizeObserver(queueTransition).observe($('#scene'));
  queueTransition();
  function syncLanguage(){
    const lang=language();
    $$('[data-en][data-zh]').forEach(node=>node.textContent=node.dataset[lang]);
    $$('[data-placeholder-en]').forEach(node=>node.placeholder=lang==='zh'?node.dataset.placeholderZh:node.dataset.placeholderEn);
    $$('[data-world-label-en]').forEach(node=>node.setAttribute('aria-label',lang==='zh'?node.dataset.worldLabelZh:node.dataset.worldLabelEn));
    $('.core-scene-nav')?.setAttribute('aria-label',words('Explore service scenes','探索服务场景'));
    $('.core-photo-annotations')?.setAttribute('aria-label',words('Explore building parts','探索建筑部位'));
    $('.business-modes')?.setAttribute('aria-label',words('Commercial maintenance needs','商业维护需求'));
    syncCoreLabels();updateBusiness(businessMode);
  }
  $$('[data-core-scene]').forEach(button=>button.addEventListener('click',()=>updateCoreScene(button.dataset.coreScene)));
  // A deliberate activation changes only the photo; all real links and readable content remain.
  // Preview on keyboard focus or intentional pointer dwell without creating scroll or navigation.
  let sceneHoverTimer=0;
  $$('[data-core-scene-group]').forEach(group=>{
    group.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='mouse')return;
      clearTimeout(sceneHoverTimer);
      sceneHoverTimer=setTimeout(()=>updateCoreScene(group.dataset.coreSceneGroup,false),350);
    });
    group.addEventListener('pointerleave',()=>clearTimeout(sceneHoverTimer));
    group.addEventListener('focusin',()=>updateCoreScene(group.dataset.coreSceneGroup,false));
  });
  const tabs=$$('[data-business-mode]');
  tabs.forEach((button,index)=>{
    button.addEventListener('click',()=>updateBusiness(button.dataset.businessMode));
    button.addEventListener('keydown',event=>{
      let next;
      if(['ArrowRight','ArrowDown'].includes(event.key))next=(index+1)%tabs.length;
      if(['ArrowLeft','ArrowUp'].includes(event.key))next=(index+tabs.length-1)%tabs.length;
      if(event.key==='Home')next=0;if(event.key==='End')next=tabs.length-1;
      if(next!==undefined){event.preventDefault();tabs[next].focus();updateBusiness(tabs[next].dataset.businessMode);}
    });
  });
  $$('[data-explode-target]').forEach(button=>{
    const host=document.getElementById(button.dataset.explodeTarget);
    if(!host)return;
    const ready=()=>button.disabled=host.dataset.ready!=='true'&&host.dataset.repairReady!=='true';
    ready();new MutationObserver(ready).observe(host,{attributes:true,attributeFilter:['data-ready','data-repair-ready']});
    button.addEventListener('click',()=>{
      const expanded=button.getAttribute('aria-pressed')!=='true';
      button.setAttribute('aria-pressed',String(expanded));host.dataset.repairExplode=String(expanded);
      window.KiwiRepairWorld?.setExploded(host.id,expanded);
    });
  });
  new MutationObserver(records=>{if(records.some(r=>r.attributeName==='lang'))syncLanguage();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if('IntersectionObserver' in window){const warm=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.querySelectorAll('img').forEach(img=>prepareImage(img,'low'));warm.unobserve(e.target);}}),{rootMargin:'140% 0px'});$$('.v18-chapter').forEach(ch=>warm.observe(ch));}
  syncLanguage();
  window.KiwiFixHome=Object.freeze({setCoreScene:updateCoreScene,setBusinessMode:updateBusiness,getState:()=>({language:language(),coreScene,coreWarm:{phase:warmPhase,startedAt:warmStart,decoded:decoded.size,total:corePhotos.length+coverImages.length},transition:{bridge:bridgeProgress,atlas:atlasProgress},businessMode,briefReady:document.querySelector("[data-kf-enquiry]")!==null,reducedMotion:reduced.matches})});
})();
