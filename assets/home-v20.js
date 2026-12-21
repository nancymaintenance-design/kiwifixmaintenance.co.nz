/* V20 local, reversible scroll choreography. The semantic DOM and layout are fixed.
   A single passive-scroll rAF reconciles progress, no scroll hijacking, no added pin. */
(() => {
  'use strict';
  const journey=document.querySelector('.v20-journey');
  if(!journey)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const grid=journey.querySelector('.v18-service-atlas');
  const services=journey.querySelector('.v18-services');
  if(!grid||!services)return;
  const cards=[...grid.querySelectorAll('.v18-service-tile')];
  const process=journey.querySelector('.v18-process');
  const processChapter=journey.querySelector('.v18-process-chapter');
  const areas=journey.querySelector('.v18-areas');
  const projects=journey.querySelector('.v18-projects');
  const specs=[
    ['headline','.v18-intro h2',0],['section-title','.v18-intro .v18-kicker',0],
    ['copy','.v18-intro>div:last-child',.055],
    ['copy','.v18-atlas-end',0],
    ['section-title','.v18-process-header',0],
    ['flow-step','.v18-step',.105],
    ['copy','.v18-process-foot',0],
    ['area-copy','.v18-area-copy',0],
    ['credential','.v18-about-panel',0],
    ['section-title','.v18-project-head',0],
    ['gallery-stage','.v18-gallery-stage',0],
    ['map-left','.kf-location-copy',0],
    ['map-right','.kf-location-map-wrap',.09],
    ['section-title','.v18-contact-copy',0],
    ['contact-form','.v18-contact .care-brief-paper',.06],
    ['footer','.kiwifix-home .space-footer .footer-title,.kiwifix-home .space-footer .footer-grid,.kiwifix-home .space-footer .footer-bottom',.065]
  ];
  const nodes=[];
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const px=x=>`${x.toFixed(2)}px`, deg=x=>`${x.toFixed(2)}deg`, pct=x=>`${x.toFixed(2)}%`;
  let frame=0,dirty=true,lastTime=0,paused=false,geometry,initial=true,focusLock=null,groupFocus=false;
  let cardState=cards.map(()=>({p:null,previous:null,locked:false}));
  const vars=(el,m)=>{for(const [k,v] of Object.entries(m))el.style.setProperty(k,String(v));};
  function docTop(el){let y=0;for(let n=el;n;n=n.offsetParent)y+=n.offsetTop;return y}
  function active(){return !motion.matches&&!paused&&!document.documentElement.classList.contains('fx-motion-paused')&&!document.documentElement.classList.contains('fx-reduced-motion')}
  function updateLayout(){
    const h=Math.max(360,innerHeight),w=innerWidth,gridTop=docTop(grid),g=grid.getBoundingClientRect();
    const raw=cards.map((el,i)=>({el,i,x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight}));
    const rows=[];
    for(const item of raw){
      let row=rows.find(r=>Math.abs(r.top-item.y)<Math.max(100,h*.115));
      if(!row){row={top:item.y,items:[]};rows.push(row)}
      row.items.push(item);row.top=Math.min(row.top,item.y);
    }
    for(const row of rows){
      row.items.sort((a,b)=>a.x-b.x);
      const first=row.items[0],count=row.items.length,single=count===1;
      const hub=first.x+first.w*.56;
      for(let j=0;j<count;j++){
        const item=row.items[j]; item.row=row;item.j=j;item.count=count;
        if(single){
          item.dx=(item.i%2?1:-1)*Math.min(72,first.w*.18);item.dy=42;item.roll=item.i%2?4.5:-4.5;item.yaw=0;item.scale=.925;
        }else{
          // All tiles share one plausible deck-of-cards origin before unfolding.
          // The original CSS grid, intrinsic widths and reading order never move.
          const shift=hub + j*Math.min(55,first.w*.105) - (item.x+item.w*.5);
          item.dx=j===0?Math.min(18,first.w*.04):shift;
          item.dy=20+j*34-(item.y-row.top);
          item.roll=[-7,6,-4,5,-5][j%5];item.yaw=[-6,9,-9,5,-5][j%5];
          item.scale=[.86,.89,.94,.9,.92][j%5];
        }
      }
    }
    nodes.forEach(n=>n.top=docTop(n.el));
    geometry={h,w,gridTop,raw,rows,areasTop:areas?docTop(areas):0,areasHeight:areas?.offsetHeight||0,processTop:process?docTop(process):0,processHeight:process?.offsetHeight||0,projectsTop:projects?docTop(projects):0,projectsHeight:projects?.offsetHeight||0,gridWidth:g.width};
    dirty=false;
  }
  function scrollProgress(top,y,h,start=.98,end=.16){return clamp((h*start-(top-y))/(h*(start-end)))}
  function follow(value,target,dt,instant=false){
    if(value==null||instant)return target;
    const next=value+(target-value)*(1-Math.exp(-dt/105));
    return Math.abs(next-target)<.003?target:next;
  }
  function renderCard(item,p){
    const el=item.el,q=ease(p),rest=1-q;
    if(p>=.998){el.dataset.v20Card='settled';vars(el,{'--v20-card-x':'0px','--v20-card-y':'0px','--v20-card-r':'0deg','--v20-card-yaw':'0deg','--v20-card-s':1,'--v20-card-alpha':1,'--v20-image-s':1});}
    else {
      el.dataset.v20Card=p<.015?'stacked':'unfolding';
      // Each card peels from the fan on a separate arc (not just translation).
      const arc=Math.sin(Math.PI*q)*Math.min(58,item.w*.135);
      const direction=item.j%2?1:-1;
      vars(el,{'--v20-card-x':px(item.dx*rest+direction*arc*.36),
        '--v20-card-y':px(item.dy*rest-arc), '--v20-card-r':deg(item.roll*rest+direction*Math.sin(Math.PI*q)*1.8),
        '--v20-card-yaw':deg(item.yaw*rest), '--v20-card-s':(1-(1-item.scale)*rest).toFixed(4),
        '--v20-card-alpha':(.77+.23*q).toFixed(3),'--v20-card-z':String(9-item.j),
        '--v20-image-s':(1+.075*rest).toFixed(4)});
    }
    el.dataset.v20Progress=p.toFixed(3);
  }
  function renderNode(node,p){
    const q=ease(p),r=1-q,role=node.role;
    let x=0,y=0,rot=0,scale=1,opacity=.35+.65*q,clip=0,side=0,pitch=0,ring=0,ns=1;
    switch(role){
      case 'headline':y=45*r;rot=-1.4*r;clip=33*r;opacity=.32+.68*q;break;
      case 'section-title':y=52*r;rot=-.8*r;clip=23*r;break;
      case 'copy':y=30*r;x=12*r;break;
      case 'flow-step':y=48*r;x=18*r;scale=1-.06*r;ns=.77+.23*q;ring=9*Math.sin(Math.PI*q);break;
      case 'area-copy':x=-56*r;y=16*r;side=20*r;opacity=.47+.53*q;break;
      case 'credential':y=72*r;rot=-1.2*r;pitch=9*r;scale=1-.045*r;opacity=.64+.36*q;break;
      case 'gallery-stage':side=7*r;opacity=.63+.37*q;break;
      case 'map-left':x=-38*r;y=16*r;opacity=.43+.57*q;break;
      case 'map-right':x=45*r;y=31*r;rot=1.5*r;scale=1-.035*r;opacity=.56+.44*q;break;
      case 'contact-form':x=20*r;y=79*r;pitch=-7*r;scale=1-.045*r;opacity=.62+.38*q;break;
      case 'footer':y=32*r;opacity=.42+.58*q;break;
    }
    // The scroll effect must not create lateral page overflow on narrow phones.
    if(geometry.w<=760){x*=.32;y*=.65;rot*=.6;pitch*=.58;clip*=.65;side*=.63;}
    const el=node.el;
    el.dataset.v20Phase=p>=.998?'settled':p<=.012?'waiting':'revealing';
    el.dataset.v20Progress=p.toFixed(3);
    vars(el,{'--v20-x':px(x),'--v20-y':px(y),'--v20-r':deg(rot),'--v20-pitch':deg(pitch),'--v20-scale':scale.toFixed(4),'--v20-opacity':opacity.toFixed(3),'--v20-clip':pct(clip),'--v20-side-clip':pct(side),'--v20-node-ring':px(ring),'--v20-node-s':ns.toFixed(3)});
  }
  for(const [role,selector,step] of specs){
    let list=[...document.querySelectorAll(selector)].filter(el=>journey.contains(el)||el.closest('.kiwifix-home .space-footer'));
    // No nested reveal on the H2: the header copy and heading have their own layers.
    for(let i=0;i<list.length;i++){let el=list[i];if(nodes.some(n=>n.el===el))continue;el.dataset.v20Role=role;nodes.push({el,role,step:Math.min(.30,i*step),p:null,top:0});}
  }
  function targetAnchor(){
    let hash;try{hash=decodeURIComponent(location.hash.slice(1))}catch{return null}
    return hash?document.getElementById(hash):null;
  }
  function render(time){
    frame=0;if(dirty||!geometry)updateLayout();
    const {h,w,raw,gridTop}=geometry,y=scrollY,dt=lastTime?Math.min(50,Math.max(1,time-lastTime)):16;
    lastTime=time;
    const enabled=active();
    let pending=false;
    const anchor=targetAnchor(),directCard=anchor&&grid.contains(anchor);
    grid.dataset.v20Assembly=enabled?'active':'off';
    // Use the untransformed row position for progress; interpolate on wheel, trackpad
    // or scrollbar. Reverse scroll reconstructs the fan, instead of replaying a timer.
    for(const item of raw){
      const row=item.row,top=gridTop+row.top;
      const base=scrollProgress(top,y,h,.98,.13);
      const stagger=item.count===1?0:item.j*.105;
      const target=(enabled&&!(groupFocus||directCard||cardState[item.i].locked))?clamp((base-stagger)/(1-stagger)):1;
      const near=top-y<h*1.4&&top-y>-Math.max(h,item.h)*1.45;
      const state=cardState[item.i],previous=state.p;
      state.p=follow(previous,target,dt,!enabled||!near||groupFocus||!!directCard||state.locked);
      if(previous===null||Math.abs(previous-state.p)>.0009)renderCard(item,state.p);
      if(Math.abs(state.p-target)>.003)pending=true;
    }
    let first=geometry.rows[0];
    const atlas=first?scrollProgress(gridTop+first.top,y,h,.98,.13):1;
    const field=enabled?ease(atlas):1;
    // The entire field slowly changes from green-black to the luminous silver approach.
    vars(services,{'--v20-field':(.40+.60*Math.sin(Math.PI*field*.86)).toFixed(4),'--v20-beam':pct(17+field*66),'--v20-atlas-progress':field.toFixed(4)});
    services.dataset.v20AtlasProgress=(enabled?atlas:1).toFixed(3);
    for(const n of nodes){
      const viewportTop=n.top-y;
      const isFocused=n.el===focusLock||n.el.contains(document.activeElement);
      const jump=anchor && (n.el.contains(anchor)||anchor===n.el) && anchor!==services;
      // Prioritize readability and the actual fold rather than hiding until a late threshold.
      const bp=scrollProgress(n.top,y,h,1.06,.40), target=(!enabled||isFocused||jump)?1:clamp((bp-n.step)/(1-n.step));
      const near=viewportTop<h*1.5&&viewportTop> -Math.max(h,n.el.offsetHeight)*1.3;
      const prev=n.p;n.p=follow(prev,target,dt,!enabled||!near||isFocused||!!jump);
      if(prev===null||Math.abs(n.p-prev)>.0009)renderNode(n,n.p);
      if(Math.abs(n.p-target)>.003)pending=true;
    }
    if(process){
      const progress=enabled?ease(scrollProgress(geometry.processTop,y,h,.95,.22)):1;
      process.style.setProperty('--v19-line',progress.toFixed(4));
      processChapter?.style.setProperty('--v20-silver-sheen',progress.toFixed(4));
    }
    if(areas){
      const a=clamp((h-(geometry.areasTop-y))/(h+geometry.areasHeight));
      vars(areas,{'--v19-photo-y':px(enabled?(a-.5)*56:0),'--v20-area-scale':(enabled?1.14-.06*ease(a):1.05).toFixed(4)});
    }
    if(projects){const g=enabled?ease(scrollProgress(geometry.projectsTop,y,h,.92,.21)):1;projects.style.setProperty('--v20-gallery-glow',g.toFixed(4));}
    initial=false;
    if(pending)queue();
  }
  function queue(){if(!frame)frame=requestAnimationFrame(render)}
  function layout(){dirty=true;queue()}
  // Keyboard navigation and pointer-initiated focus always see a settled card.
  document.addEventListener('focusin',e=>{
    focusLock=e.target.closest('[data-v20-role]');
    if(grid.contains(e.target)){groupFocus=true;queue()}else queue();
  });
  document.addEventListener('focusout',()=>{setTimeout(()=>{if(!grid.contains(document.activeElement)){groupFocus=false;}focusLock=null;queue()},0)});
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',layout,{passive:true});
  window.addEventListener('pageshow',layout);
  window.addEventListener('hashchange',layout);
  motion.addEventListener?.('change',layout);
  document.addEventListener('kiwifix:motion',e=>{paused=!!e.detail?.paused;queue()});
  if('ResizeObserver'in window){const ro=new ResizeObserver(layout);ro.observe(journey);ro.observe(grid);for(const el of journey.querySelectorAll('section'))ro.observe(el);}
  new MutationObserver(layout).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.fonts?.ready.then(layout).catch(()=>{});
  window.KiwiFixHomepageMotion=Object.freeze({stats:()=>({version:20,mode:'reversible-scroll-progress',cards:cards.map((el,i)=>({id:el.id,progress:cardState[i].p,phase:el.dataset.v20Card})),roles:[...new Set(nodes.map(n=>n.role))],sections:[...journey.querySelectorAll(':scope > section')].map(n=>n.id),reduced:motion.matches,atlas:Number(services.dataset.v20AtlasProgress)})});
  queue();
})();
